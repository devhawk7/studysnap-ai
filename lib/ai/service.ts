import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { z } from "zod";
import { getEncoding } from "js-tiktoken";
import { tutor } from "../prompts/tutor";
import {
  sectionSchemas,
  validateResult,
  type Input,
  type Segment,
} from "../schema";
let encoder: ReturnType<typeof getEncoding> | undefined;
export const tokens = (s: string) =>
  (encoder ??= getEncoding("o200k_base")).encode(s, "all").length;
export function chunks(segments: Segment[], limit = 5000) {
  const groups: Segment[][] = [];
  let group: Segment[] = [],
    size = 0;
  for (const s of segments) {
    const parts = [s.text];
    while (parts.length) {
      const t = parts.shift()!;
      const n = tokens(t) + tokens(s.ref) + 10;
      if (n > limit) {
        const mid = Math.floor(t.length / 2);
        parts.unshift(t.slice(0, mid), t.slice(mid));
        continue;
      }
      if (size + n > limit) {
        groups.push(group);
        group = [];
        size = 0;
      }
      group.push({ ref: s.ref, text: t });
      size += n;
    }
  }
  if (group.length) groups.push(group);
  return groups;
}
export interface Provider {
  run(input: Input, signal: AbortSignal): Promise<unknown>;
}
export const openAIProvider: Provider = {
  async run(input, signal) {
    const client = new OpenAI({ maxRetries: 0, timeout: 85000 });
    const model = process.env.OPENAI_MODEL || "gpt-5.4-mini";
    const groups = chunks(input.segments);
    let material = input.segments;
    const call = async (
      schema: z.ZodType,
      instruction: string,
      data: unknown,
      cap: number,
    ) => {
      const reply = await client.chat.completions.create(
        {
          model,
          messages: [
            { role: "system", content: tutor + " " + instruction },
            { role: "user", content: JSON.stringify(data) },
          ],
          response_format: zodResponseFormat(schema, "study_output"),
          max_completion_tokens: cap,
        },
        { signal },
      );
      const c = reply.choices[0];
      if (
        !c ||
        c.finish_reason !== "stop" ||
        c.message.refusal ||
        !c.message.content
      )
        throw Error("Incomplete provider response");
      return schema.parse(JSON.parse(c.message.content));
    };
    const cap = Number(process.env.MAX_OUTPUT_TOKENS || 16000);
    if (groups.length > 1) {
      material = [];
      const digest = z.object({
        passages: z.array(z.object({ ref: z.string(), text: z.string() })),
      });
      for (const group of groups) {
        const d = (await call(
          digest,
          "Extract the important facts, examples and formulas for each supplied label. Preserve original order and return verbatim excerpts with original labels.",
          group,
          Math.min(3200, cap),
        )) as { passages: Segment[] };
        for (const s of group)
          if (!d.passages.some((p) => p.ref === s.ref && p.text.trim()))
            throw Error("Incomplete chapter coverage");
        for (const p of d.passages) {
          if (!group.some((s) => s.ref === p.ref && s.text.includes(p.text)))
            throw Error("Unverified extract");
          material.push(p);
        }
      }
    }
    return call(
      sectionSchemas[input.section],
      "Trusted generation configuration " +
        JSON.stringify({ ...input.preferences, section: input.section }) +
        ". Use empty nullable excerpts or verbatim text.",
      material,
      cap,
    );
  },
};
export async function generate(
  input: Input,
  signal: AbortSignal,
  provider: Provider = openAIProvider,
) {
  const result = await provider.run(input, signal);
  return validateResult(result, input);
}
