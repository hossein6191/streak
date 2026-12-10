// POST /api/demo/open {cause}: the demo writer opens a demo streak whose missed days go to the asking visitor.
// The only thing a visitor sends that is signed is their own address, as the cause.
import { openFor } from "@/lib/demo-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const answer = await openFor((body as Record<string, unknown>).cause);
  return Response.json(answer.body, { status: answer.status, headers: { "cache-control": "no-store" } });
}
