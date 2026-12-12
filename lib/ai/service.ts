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
    // Send original passages directly. A model-written digest can omit sparse
    // slides, alter quotes and exhaust a second output budget.
    const material = input.segments;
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
      const c = reply.choices?.[0];
      if (c?.message?.refusal || c?.finish_reason === "content_filter")
        throw Error("Provider declined this material");
      if (!c || c.finish_reason !== "stop" || !c.message.content)
        throw Error("Incomplete provider response");
      return schema.parse(JSON.parse(c.message.content));
    };
    const cap = Number(process.env.MAX_OUTPUT_TOKENS || 16000);
    const settings = JSON.stringify({
      ...input.preferences,
      section: input.section,
    });
    for (let attempt = 0; ; attempt++) {
      signal.throwIfAborted();
      try {
        const data = await call(
          sectionSchemas[input.section],
          "Trusted generation configuration " +
            settings +
            ". Use the original page labels. Set excerpt to null for every reference. Use readable statements even on pages with diagram labels or OCR noise. Consider code examples and prose separately. Skip decorative slides and repeated headers. Warn briefly about specific ambiguities that affect a study claim. Do not guess which pages are unreadable or excluded, or group pages into ranges. Do not infer missing formulas. Cover the main themes across the lecture. Keep explanations concise." +
            (attempt
              ? " Return a compact result. Check counts, unique IDs and labels carefully. Limit each explanation to one short sentence."
              : ""),
          material,
          cap,
        );
        return validateResult(data, input);
      } catch (e) {
        if (
          attempt ||
          signal.aborted ||
          !(e instanceof Error) ||
          !(
            e instanceof z.ZodError ||
            e instanceof SyntaxError ||
            /^(Incomplete provider response|Invalid source reference|Invalid study item|Invalid answer options|Duplicate study IDs|Empty summary|Empty educational)/.test(
              e.message,
            )
          )
        )
          throw e;
      }
    }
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
