// The demo writer, server side only (imported by app/api/demo/*). It holds one throwaway Studio secret, DEMO_KEY,
// and derives the writer's account from it (lib/demo-key.ts). It signs exactly three kinds of call:
//
//   deposit()            10 GEN of its own, when its credit cannot hold the next demo streak;
//   open_streak(...)     the demo streak of lib/demo-script.ts, word for word, with the asking visitor as its cause;
//   check_in(K, url)     one of the fixed demo posts of lib/demo-script.ts for the current day.
//
// It keeps itself funded from Studio's faucet. It never appeals, settles, misses or withdraws, and nothing a
// visitor types is signed except the visitor's own address as the cause. The key is never logged or returned.

import { createAccount, createClient } from "genlayer-js";
import { getAddress, type Address } from "viem";

import { balanceOf, contractAddress, newest, readCredit, readDays, readReadings, readStreak, readStreaksFor, studio, txStatus } from "./chain.ts";
import { deriveLab, keyProblem } from "./demo-key.ts";
import { DEMO_LIMITS, createLimiter } from "./demo-limit.ts";
import { DEMO_HOLD, isDemoStreak, openArgs, postUrl, type Choice } from "./demo-script.ts";
import { quoteFees } from "./fees.ts";
import { decodeTx, isDone, rpc, sleep, type RawTx } from "./rpc.ts";

const GEN = 10n ** 18n;
export const RPC_DOWN = "Studio's RPC did not answer; try again in a minute";
export const NO_BALANCE = "the demo writer's account holds too little GEN and Studio's faucet did not top it up";

export type DemoStatus = { online: boolean; reason: string; writer: string; credit: string };
const off = (reason: string, writer = ""): DemoStatus => ({ online: false, reason, writer, credit: "0" });

let derived: { raw: string; value: ReturnType<typeof deriveLab> } | null = null;
function lab() {
  const raw = process.env.DEMO_KEY ?? "";
  if (!derived || derived.raw !== raw) derived = { raw, value: deriveLab(raw) };
  return derived.value;
}

/** The writer signs from its own balance; Studio's faucet refills it when it holds less than it needs. */
async function ensureBalance(address: string, need: bigint): Promise<boolean> {
  const have = await balanceOf(address);
  if (have >= need) return true;
  try {
    await rpc("sim_fundAccount", { account_address: getAddress(address), amount: 30e18 });
  } catch {
    return false;
  }
  for (let i = 0; i < 8; i++) {
    await sleep(2000);
    try {
      if ((await balanceOf(address)) >= need) return true;
    } catch {
      /* one dropped read; ask again */
    }
  }
  return false;
}

let cached: { at: number; value: DemoStatus } | null = null;

/** Whether the demo writer can act now and its public address. */
export async function demoStatusNow(opts: { fresh?: boolean } = {}): Promise<DemoStatus> {
  const problem = keyProblem(process.env.DEMO_KEY);
  if (problem) return off(problem);
  const l = lab();
  if (!l) return off("the key set does not derive a usable account; set another DEMO_KEY");
  if (!opts.fresh && cached && Date.now() - cached.at < 15_000) return cached.value;
  try {
    if (!(await ensureBalance(l.address, 3n * GEN))) return off(NO_BALANCE, l.address);
    const credit = await readCredit(l.address, { fresh: true });
    const value: DemoStatus = { online: true, reason: "", writer: l.address, credit: credit.toString() };
    cached = { at: Date.now(), value };
    return value;
  } catch {
    return off(RPC_DOWN, l.address);
  }
}

// ---- signing -------------------------------------------------------------------------------------

const limiter = createLimiter({ ...DEMO_LIMITS, perKeyMs: 8_000 });
let lastSent: { hash: string; at: number } | null = null;

async function stillMoving(): Promise<boolean> {
  if (!lastSent) return false;
  if (Date.now() - lastSent.at > DEMO_LIMITS.sentHoldMs) return !!(lastSent = null);
  try {
    const tx = await rpc<RawTx | null>("eth_getTransactionByHash", [lastSent.hash]);
    if (tx && isDone(decodeTx(tx))) {
      lastSent = null;
      return false;
    }
  } catch {
    /* unreadable now: still moving, as far as anyone can tell */
  }
  return true;
}

// One signature at a time: two calls signed at once would ask for the same nonce.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

async function sign(functionName: string, args: (string | number | bigint)[], value = 0n): Promise<string> {
  const l = lab()!;
  const hash = await serial(async () => {
    const client = createClient({ chain: studio, account: createAccount(l.key) });
    // Studio v0.123: every write carries the fees quoted for it (lib/fees.ts), paid from the writer's balance.
    const fees = await quoteFees(client);
    return client.writeContract({ address: contractAddress() as Address, functionName, args, value, fees } as never);
  });
  if (typeof hash !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(hash)) throw new Error("no hash");
  lastSent = { hash, at: Date.now() };
  return hash;
}

async function follow(hash: string, ms: number) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    await sleep(3000);
    try {
      const s = await txStatus(hash);
      if (isDone(s)) return s;
    } catch {
      /* a dropped poll; ask again */
    }
  }
  return null;
}

export type DemoAnswer = { ok: true; hash: string; streak?: string; note: string } | { ok: false; reason: string; retryAfter?: number };
export type ServerAnswer = { status: number; body: DemoAnswer };
const no = (status: number, reason: string, retryAfter?: number): ServerAnswer => ({ status, body: retryAfter ? { ok: false, reason, retryAfter } : { ok: false, reason } });
const ADDRESS = /^0x[0-9a-f]{40}$/;

/** POST /api/demo/open {cause}: a demo streak whose missed days go to the asking visitor. */
export async function openFor(rawCause: unknown): Promise<ServerAnswer> {
  const cause = String(rawCause ?? "").trim().toLowerCase();
  if (!ADDRESS.test(cause)) return no(400, "connect a wallet first: the demo streak's cause is your address");
  const s = await demoStatusNow({ fresh: true });
  if (!s.online) return no(503, "the demo writer is offline: " + s.reason);
  if (cause === s.writer) return no(400, "the cause is someone other than the writer");
  const mine = (await newest((o, l) => readStreaksFor(cause, o, l, { fresh: true }), 10)).rows.find((k) => isDemoStreak(k, s.writer) && k.status === "running");
  if (mine) return no(409, `you already have a running demo streak, ${mine.id}; it ends before you can ask for another`);
  const lim = limiter.attempt("open:" + cause, Date.now());
  if (!lim.ok) return no(429, `the demo writer was asked a moment ago; try again in ${lim.retryAfter} s`, lim.retryAfter);
  if (await stillMoving()) return no(409, "the demo writer is still waiting for its last transaction to be final; try again in a few seconds", 10);
  const l = lab()!;
  try {
    if (BigInt(s.credit) < DEMO_HOLD) {
      if (!(await ensureBalance(l.address, 11n * GEN))) return no(503, NO_BALANCE);
      const dep = await sign("deposit", [], 10n * GEN);
      if (!(await follow(dep, 60_000))) return no(503, "the demo writer is still adding credit; ask again in a minute", 30);
    }
    const hash = await sign("open_streak", openArgs(cause));
    cached = null;
    return { status: 200, body: { ok: true, hash, note: "the demo writer is opening your streak" } };
  } catch {
    return no(502, "Studio did not take the demo writer's transaction; try again in a minute");
  }
}

/** POST /api/demo/post {streak, choice}: the demo writer hands in one of the fixed posts for today. */
export async function postFor(rawStreak: unknown, rawChoice: unknown): Promise<ServerAnswer> {
  const id = String(rawStreak ?? "").trim().toUpperCase();
  const choice = String(rawChoice ?? "") as Choice;
  if (!/^K[1-9]\d{0,8}$/.test(id)) return no(400, "that is not a streak id");
  if (!["garden", "off", "again"].includes(choice)) return no(400, "choose one of the three posts");
  const s = await demoStatusNow({ fresh: true });
  if (!s.online) return no(503, "the demo writer is offline: " + s.reason);
  const k = await readStreak(id, { fresh: true });
  if (!k || !isDemoStreak(k, s.writer)) return no(404, `${id} is not one of the demo writer's streaks`);
  if (k.status !== "running" || k.today < 0) return no(409, `${id} has ended; its open days can be marked missed`);
  const day = (await readDays(id, { fresh: true })).rows.find((d) => d.day === k.today);
  if (!day || day.status !== "open") return no(409, `day ${k.today} of ${id} is ${day?.status ?? "unknown"}; only an open day takes a post`);
  if (day.tries >= 3) return no(409, `day ${k.today} has had its three readings`);
  const url = postUrl(choice, k.today);
  if (!url) return no(409, "there is no yesterday on day 0; choose another post");
  const read = (await readReadings(id, { fresh: true })).map((r) => r.url);
  if (read.includes(url)) return no(409, "that post was already handed in for this streak; a page counts once");
  if (choice === "again" && !read.includes(postUrl("garden", k.today - 1))) return no(409, "yesterday's garden entry was never read, so there is nothing to repeat; choose another post");
  const lim = limiter.attempt("post:" + id, Date.now());
  if (!lim.ok) return no(429, `the demo writer was asked a moment ago; try again in ${lim.retryAfter} s`, lim.retryAfter);
  if (await stillMoving()) return no(409, "the demo writer is still waiting for its last transaction to be final; try again in a few seconds", 10);
  try {
    const hash = await sign("check_in", [id, url]);
    return { status: 200, body: { ok: true, hash, streak: id, note: `the demo writer handed in ${url.slice(url.lastIndexOf("/") + 1)} for day ${k.today + 1}` } };
  } catch {
    return no(502, "Studio did not take the demo writer's transaction; try again in a minute");
  }
}
