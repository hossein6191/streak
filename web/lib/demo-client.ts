// The browser's side of the demo writer: its status, asking it for a demo streak, and asking it to hand in a
// post. Every answer is checked before it is believed.

import { sentence } from "./format.ts";
import { asRow, str } from "./parse.ts";

export type DemoStatus = { online: boolean; reason: string; writer: string };
const HASH = /^0x[0-9a-fA-F]{64}$/;

export function mapDemoStatus(raw: unknown): DemoStatus {
  const b = asRow(raw);
  return { online: b.online === true, reason: str(b.reason), writer: /^0x[0-9a-f]{40}$/.test(str(b.writer).toLowerCase()) ? str(b.writer).toLowerCase() : "" };
}

export async function readDemoStatus(): Promise<DemoStatus> {
  try {
    return mapDemoStatus(await (await fetch("/api/demo/status", { cache: "no-store" })).json());
  } catch {
    return { online: false, reason: "the site's server did not answer", writer: "" };
  }
}

export type DemoAnswer = { ok: true; hash: string; note: string } | { ok: false; reason: string; retryAfter: number };

async function ask(path: string, body: Record<string, string>): Promise<DemoAnswer> {
  try {
    const res = await fetch(path, { method: "POST", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const a = asRow(await res.json());
    if (a.ok === true && HASH.test(str(a.hash))) return { ok: true, hash: str(a.hash), note: str(a.note) };
    return { ok: false, reason: sentence(str(a.reason, "the demo writer did not answer")), retryAfter: Number(a.retryAfter) || 0 };
  } catch {
    return { ok: false, reason: "The site's server did not answer. Try again in a minute.", retryAfter: 0 };
  }
}

export const askOpen = (cause: string) => ask("/api/demo/open", { cause });
export const askPost = (streak: string, choice: string) => ask("/api/demo/post", { streak, choice });
