import { handle } from "@/lib/ai/controller";
export const runtime = "nodejs";
export const maxDuration = 180;
export function POST(req: Request) {
  return handle(req, true);
}
