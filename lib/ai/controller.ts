import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { createHash } from "node:crypto";
import { request } from "../schema";
import { generate, tokens } from "./service";
const response = (error: string, status: number) =>
  Response.json(
    { error },
    { status, headers: { "Cache-Control": "no-store" } },
  );
let remote: Ratelimit | undefined;
const local = new Map<string, { n: number; end: number }>();
async function allowed(req: Request) {
  const max = Number(process.env.RATE_LIMIT_REQUESTS || 8);
  const redisUrl =
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.STUDYSNAP_RATE_LIMITER_KV_REST_API_URL ||
    process.env.KV_REST_API_URL;
  const redisToken =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.STUDYSNAP_RATE_LIMITER_KV_REST_API_TOKEN ||
    process.env.KV_REST_API_TOKEN;
  const k = createHash("sha256")
    .update(
      process.env.VERCEL
        ? req.headers.get("x-vercel-forwarded-for")?.split(",")[0] ||
            "anonymous"
        : "local",
    )
    .digest("hex");
  if (redisUrl && redisToken) {
    remote ??= new Ratelimit({
      redis: new Redis({ url: redisUrl, token: redisToken }),
      limiter: Ratelimit.fixedWindow(max, "10 m"),
      prefix: "studysnap",
    });
    return (await remote.limit(k)).success;
  }
  if (process.env.NODE_ENV === "production")
    throw Error("Rate limiter unavailable");
  let item = local.get(k);
  if (!item || item.end < Date.now()) {
    item = { n: 0, end: Date.now() + 600000 };
    local.set(k, item);
  }
  return ++item.n <= max;
}
export async function handle(req: Request, partial = false) {
  if (!req.headers.get("content-type")?.includes("application/json"))
    return response("Send a JSON request.", 415);
  if (
    req.headers.get("origin") &&
    req.headers.get("origin") !== new URL(req.url).origin
  )
    return response("Invalid request origin.", 403);
  const reader = req.body?.getReader();
  if (!reader) return response("Missing request.", 400);
  let size = 0;
  const buffers: Uint8Array[] = [];
  let raw;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 800000) {
        await reader.cancel();
        return response("Split this source into smaller chapters.", 413);
      }
      buffers.push(value);
    }
    raw = JSON.parse(Buffer.concat(buffers).toString());
  } catch {
    return response("Invalid JSON.", 400);
  }
  const parsed = request.safeParse(raw);
  if (!parsed.success)
    return response("Invalid source or generation settings.", 400);
  const input = parsed.data;
  if (partial === (input.section === "all"))
    return response("Invalid section for this endpoint.", 400);
  const content = input.segments.map((x) => x.text).join(" ");
  if (content.length < 100 || content.trim().split(/\s+/).length < 16)
    return response(
      "Add at least 100 characters and 16 words of educational material.",
      422,
    );
  if (
    content.length > 160000 ||
    tokens(JSON.stringify(input.segments)) >
      Number(process.env.MAX_INPUT_TOKENS || 24000)
  )
    return response(
      "Source exceeds the input budget. Select a smaller PDF page range or shorten the notes.",
      413,
    );
  if (new Set(input.segments.map((x) => x.ref)).size !== input.segments.length)
    return response("Duplicate source labels.", 400);
  if (!process.env.OPENAI_API_KEY)
    return response(
      "Live generation needs a server API key. Try the sample lecture.",
      503,
    );
  try {
    if (!(await allowed(req)))
      return response("Request limit reached. Try again in ten minutes.", 429);
  } catch {
    return response(
      "Generation temporarily unavailable. Check rate limiter settings.",
      503,
    );
  }
  const deadline = AbortSignal.timeout(165000);
  try {
    const data = await generate(input, AbortSignal.any([req.signal, deadline]));
    return Response.json(
      { data },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    if (deadline.aborted || (e instanceof Error && /timeout/i.test(e.name)))
      return response(
        "Generation timed out. Retry with a shorter chapter.",
        504,
      );
    if (req.signal.aborted) return response("Request cancelled.", 499);
    if (e instanceof Error && e.message.startsWith("Insufficient educational"))
      return response(e.message, 422);
    const providerError = e as {
      name?: string;
      message?: string;
      status?: number;
      code?: string;
      type?: string;
      request_id?: string;
    };
    console.error("Study generation failed", {
      name: providerError?.name,
      message: providerError?.message,
      status: providerError?.status,
      code: providerError?.code,
      type: providerError?.type,
      requestId: providerError?.request_id,
    });
    if (providerError.message === "Incomplete provider response")
      return response(
        "The model could not finish this set. Choose a short summary and 5 cards and questions, or select a page range.",
        502,
      );
    if (providerError.message === "Provider declined this material")
      return response(
        "The model declined this source. Choose different material.",
        422,
      );
    if (providerError.status === 429)
      return response(
        "The model provider is at its usage limit. Please try again later.",
        429,
      );
    if (providerError.status)
      return response(
        "The model provider is unavailable. Please try again later.",
        502,
      );
    return response(
      "The generated answers did not pass the source checks. Try fewer questions or a smaller page range.",
      502,
    );
  }
}
