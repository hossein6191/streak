// POST /api/demo/post {streak, choice}: the demo writer hands in one of its fixed posts for today.
import { postFor } from "@/lib/demo-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const answer = await postFor(body.streak, body.choice);
  return Response.json(answer.body, { status: answer.status, headers: { "cache-control": "no-store" } });
}
