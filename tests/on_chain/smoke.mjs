/* Streak against GenLayer Studio (chain 61999, Studio v0.123, GenVM v0.4), with throwaway accounts.
 *
 *   npm ci                                                  # genlayer-js 2.0.0 and viem 2.56.8, pinned
 *   node tests/on_chain/smoke.mjs <owner>/<repo> <commit>   # the whole run, a little over three hours
 *   RESUME=1 node tests/on_chain/smoke.mjs <owner>/<repo> <commit>
 *
 * The validators read the posts from raw.githubusercontent.com pinned to one commit, so every node fetches the
 * same bytes; the script checks every page is served exactly as it is in this checkout before it deploys.
 * Every deploy and write carries the fees quoted by estimateTransactionFees, and every transaction is checked for
 * FINALIZED and its execution result. Three generated accounts play the story; no key is printed:
 *   WRITER    opens a three-day streak of one-hour days, 0.1 GEN a day, and posts
 *   CAUSE     receives a missed day's stake; deposits so it could appeal
 *   STRANGER  has no part, tries what only the writer may do, and settles and misses what anyone may
 *
 *   day 0  STRANGER checks in: refused. A page outside the prefix: refused. WRITER posts soup.html (written to miss
 *          the goal): not kept; WRITER appeals it. WRITER posts day-1.html: kept; CAUSE settles at once, waiving.
 *   day 1  WRITER posts day-1-again.html, the same text in another layout: repeat, nothing asked of the model.
 *          WRITER posts day-2-fa.html, in Persian: kept; STRANGER settles it after the appeal window.
 *   day 2  nobody posts; once it has ended STRANGER marks it missed: 0.1 GEN to the cause.
 *   then   views, the deployed code byte for byte, every credit withdrawn, the contract left holding nothing, and
 *          each account's movement against the money the receipts decided, less only its own fees.
 */
import { createClient, createAccount } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { generatePrivateKey } from "viem/accounts";
import { getAddress } from "viem";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const RPC = "https://studio.genlayer.com/api";
const EXPLORER = "https://explorer-studio.genlayer.com";
const STATE = process.env.STATE || join(tmpdir(), "streak-smoke-state.json");
const RECORD = process.env.RECORD || STATE.replace(/\.json$/, "") + "-record.json";
const FILE = new URL("../../contracts/streak.py", import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stamp = () => new Date().toISOString().slice(11, 19);
const rpc = async (m, p) => {
  let last;
  for (let i = 0; i < 90; i++) {
    try {
      const r = await fetch(RPC, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) });
      const j = await r.json();
      if (j.error && (j.error.code === -32029 || j.error.code === -32429 || r.status === 429)) { await sleep(((j.error.data?.retry_after_seconds) || 20) * 1000); continue; }
      if (j.error) { last = new Error(m + ": " + JSON.stringify(j.error).slice(0, 200)); await sleep(6000); continue; }
      return j.result;
    } catch (e) { last = e; await sleep(4000); }
  }
  throw last;
};
let pass = 0, fail = 0;
const ok = (n, c, d = "") => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${n}${d ? "  - " + d : ""}`); return !!c; };
const GEN = 10n ** 18n;
const gen = (v) => (Number(v) / 1e18).toString();
const tally = (v) => `${v.agree} agree, ${v.disagree} disagree, ${v.idle} idle`;
const sha = (b) => createHash("sha256").update(b).digest("hex");
const big = (k, v) => (typeof v === "bigint" ? v.toString() : v);
// ---------- state ----------
const st = existsSync(STATE) && process.env.RESUME ? JSON.parse(readFileSync(STATE, "utf8")) : {};
st.keys = st.keys || {}; st.steps = st.steps || {}; st.views = st.views || {}; st.order = st.order || []; st.ids = st.ids || {};
const SOURCE_SHA = sha(readFileSync(FILE));
if (st.source_sha256 && st.source_sha256 !== SOURCE_SHA) { console.log(`the state file ${STATE} belongs to a run of another contract file; start without RESUME, or name another STATE`); process.exit(2); }
const save = () => {
  writeFileSync(STATE, JSON.stringify(st, big, 1));
  const { keys, ...shown } = st;       // the record carries no key
  writeFileSync(RECORD, JSON.stringify(shown, big, 1));
};
st.source_sha256 = SOURCE_SHA;
const REPO = String(process.argv[2] || process.env.REPO || "").trim();
const COMMIT = String(process.argv[3] || process.env.COMMIT || "").trim();
if (!/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(REPO) || !/^[0-9a-f]{40}$/.test(COMMIT)) { console.log("usage: node tests/on_chain/smoke.mjs <owner>/<repo> <commit>"); process.exit(2); }
if (st.commit && st.commit !== COMMIT) { console.log(`this saved run used commit ${st.commit}`); process.exit(2); }
st.commit = COMMIT; st.repo = REPO;
const PREFIX = `https://raw.githubusercontent.com/${REPO}/${COMMIT}/posts/`;
const FILES = ["soup.html", "day-1.html", "day-1-again.html", "day-2-fa.html"];
for (const f of FILES) {
  const local = readFileSync(new URL("../../posts/" + f, import.meta.url), "utf8");
  let there = ""; try { const r = await fetch(PREFIX + f); there = r.ok ? await r.text() : ""; } catch (e) {}
  if (there !== local) { console.log(`${PREFIX + f} does not serve posts/${f} as it is in this checkout; push and pass that commit`); process.exit(2); }
}
const ROLES = {
  writer: "WRITER, who opens the streak and posts",
  cause: "CAUSE, who receives a missed day's stake",
  stranger: "STRANGER, who has no part in the streak",
};
for (const k of Object.keys(ROLES)) st.keys[k] = st.keys[k] || generatePrivateKey();
const acct = {}, client = {};
for (const k of Object.keys(ROLES)) { acct[k] = createAccount(st.keys[k]); client[k] = createClient({ chain: studionet, account: acct[k] }); }
const rd = createClient({ chain: studionet });
st.accounts = Object.fromEntries(Object.keys(ROLES).map((k) => [k, getAddress(acct[k].address)]));
save();

const need = (value, what) => {
  if (value === undefined || value === null || value === "") {
    ok(`the receipt carries ${what}`, false, "stopping: nothing after this step can be sent without it");
    st.checks = { pass, fail }; save();
    process.exit(1);
  }
  return value;
};

const balance = async (a) => BigInt(await rpc("eth_getBalance", [a, "latest"]) || "0x0");
const nonceOf = async (a) => Number(BigInt(await rpc("eth_getTransactionCount", [a, "latest"]) || "0x0"));
const fundOnce = async (k, whole) => {
  st.funded = st.funded || {};
  if (st.funded[k]) return;
  await rpc("sim_fundAccount", { account_address: getAddress(acct[k].address), amount: whole * 1e18 });
  for (let i = 0; i < 20 && (await balance(acct[k].address)) === 0n; i++) await sleep(3000);
  st.funded[k] = String(await balance(acct[k].address)); save();
};

// ---------- fees: quoted by the network for every transaction ----------
const feesFor = async (who) => {
  const q = await client[who].estimateTransactionFees();
  if (!q?.distribution || q.feeValue === undefined) throw new Error("the network gave no fee quote");
  return { distribution: q.distribution, ...(q.messageAllocations ? { messageAllocations: q.messageAllocations } : {}), feeValue: q.feeValue };
};

// ---------- transactions ----------
const errText = (e) => String(e?.details || e?.shortMessage || e?.cause?.message || e?.message || e);
const sendRaw = async (who, what, make) => {
  const addr = acct[who].address;
  for (let i = 0; ; i++) {
    const n0 = await nonceOf(addr);
    try { return await make(); } catch (e) {
      const text = errText(e);
      if (i >= 8) throw e;
      console.log(`      ${what} was not taken (${text.slice(0, 90)}); looking again in 20s`);
      await sleep(20000);
      if ((await nonceOf(addr)) > n0) {
        const list = await rpc("sim_getTransactionsForAddress", [addr]);
        const hit = (list || []).find((t) => String(t.from_address).toLowerCase() === addr.toLowerCase() && Number(t.nonce) === n0);
        if (hit?.hash) return hit.hash;
        throw new Error(what + " landed but its hash could not be read back");
      }
    }
  }
};
const countVotes = (t) => { let a = 0, d = 0, idl = 0; for (const k in (t.consensus_data?.votes || {})) { const v = t.consensus_data.votes[k]; if (v === "agree") a++; else if (v === "disagree") d++; else idl++; } return { agree: a, disagree: d, idle: idl }; };
const wait = async (tx) => {
  let stuck = 0;
  for (let i = 0; i < 900; i++) {
    await sleep(4000);
    const t = await rpc("eth_getTransactionByHash", [tx]);
    if (t?.status === "FINALIZED") {
      const lr = t.consensus_data?.leader_receipt, one = Array.isArray(lr) ? lr[0] : lr;
      let msg = "";
      try { msg = Buffer.from(one.result, "base64").toString("utf8").replace(/[^\x20-\x7e]/g, " ").trim(); } catch (e) {}
      const v = countVotes(t);
      return { tx, status: t.status, result: t.result_name || "", exec: t.txExecutionResultName || "", msg, votes: v, applied: v.agree * 2 > v.agree + v.disagree + v.idle, address: t.data?.contract_address || t.to_address || "", fee_deposit: String(t.fees?.deposit || "0") };
    }
    if (t?.status === "UNDETERMINED" && (stuck = stuck + 1) > 150) return { tx, status: "UNDETERMINED", result: t.result_name || "", exec: "", msg: "UNDETERMINED", votes: countVotes(t), applied: false, address: "", fee_deposit: "0" };
    if (t?.status === "CANCELED") return { tx, status: "CANCELED", result: "", exec: "", msg: "CANCELED", votes: { agree: 0, disagree: 0, idle: 0 }, applied: false, address: "", fee_deposit: "0" };
    if (i > 0 && i % 75 === 0) console.log(`      [${stamp()}] still ${t?.status || "unknown"} after ${Math.round(i * 4 / 60)} minutes: ${tx}`);
  }
  return { tx, status: "TIMEOUT", result: "", exec: "", msg: "TIMEOUT", votes: { agree: 0, disagree: 0, idle: 0 }, applied: false, address: "", fee_deposit: "0" };
};
const jsonOf = (msg) => { const b = String(msg).indexOf("{"); if (b === -1) return null; try { return JSON.parse(String(msg).slice(b)); } catch (e) { return null; } };

// What a step moved for its sender, fees aside, read off its own receipt: value it kept, value it returned, value
// a withdrawal paid out. Every payout of this contract goes to credit, so nobody but the sender moves in a step.
const contractDelta = (fn, value, j, exec) => {
  if (exec !== "FINISHED_WITH_RETURN") return 0n;   // a raised call takes nothing
  if (fn === "withdraw") return BigInt(j?.withdrawn || 0);
  if (j && j.ok === false) return -value + BigInt(j.returned || 0);
  return -value;
};

// One step: a signed transaction with fees, its status and execution result, its tally, what it returned, and the
// sender's balance before and after. The fee is what the balance moved beyond the receipt's own movement; it must
// be at least zero and at most the deposit the transaction carried. A balance that does not fit is read once more
// a few seconds later before it is failed: an emitted transfer can land a moment after the receipt.
const call = async (id, who, fn, args = [], opt = {}) => {
  const value = opt.value || 0n;
  if (!st.steps[id]) { st.steps[id] = { id, who, fn, args: args.map(String), value: String(value), tries: [] }; st.order.push(id); }
  const rec = st.steps[id];
  if (!rec.done) {
    let r;
    for (;;) {
      if (!rec.pending) {
        rec.before = String(await balance(acct[who].address));
        const fees = await feesFor(who);
        rec.fee_quote = String(fees.feeValue);
        rec.pending = await sendRaw(who, fn, () => client[who].writeContract({ address: st.contract, functionName: fn, args, ...(value ? { value } : {}), fees }));
        save();
      }
      r = await wait(rec.pending);
      const j = jsonOf(r.msg);
      const want = contractDelta(fn, value, j, r.exec);
      let after = await balance(acct[who].address);
      let charged = want - (after - BigInt(rec.before));
      // an emitted transfer can land some seconds after the receipt: read again until the balance fits
      for (let k = 0; k < 8 && (charged < 0n || charged > BigInt(rec.fee_quote)); k++) { await sleep(8000); after = await balance(acct[who].address); charged = want - (after - BigInt(rec.before)); }
      rec.tries.push({ tx: r.tx, status: r.status, result: r.result, exec: r.exec, votes: r.votes, applied: r.applied, msg: r.msg, moved: String(want), fee: String(charged), fee_quote: rec.fee_quote, at: stamp() });
      rec.pending = null; save();
      console.log(`      [${stamp()}] ${who.toUpperCase()} ${fn}(${args.map((x) => String(x).slice(-32)).join(", ")})${value ? " +" + gen(value) + " GEN" : ""}  ${r.tx}  ${r.status} ${r.exec}  ${tally(r.votes)}  fee ${gen(charged)}`);
      if (r.msg === "TIMEOUT" || rec.tries.length >= 4) break;
      if (!r.applied && ["check_in", "appeal"].includes(fn)) { console.log("      the validators did not carry that round (" + tally(r.votes) + "), so nothing was stored; sending it again"); continue; }
      break;
    }
    rec.done = true; save();
  }
  const last = rec.tries[rec.tries.length - 1];
  return { ...last, j: jsonOf(last.msg), tries: rec.tries };
};
const done = (r) => r.status === "FINALIZED" && r.exec === "FINISHED_WITH_RETURN";
const feeOk = (r) => BigInt(r.fee) >= 0n && BigInt(r.fee) <= BigInt(r.fee_quote);
const refused = (r, words) => r.status === "FINALIZED" && r.exec === "FINISHED_WITH_ERROR" && r.msg.includes(words) && feeOk(r);
const votes = (r) => r.tries.map((t) => tally(t.votes)).join(", then ");

const deploy = async (id, who) => {
  if (!st.steps[id]) { st.steps[id] = { id, who, fn: "deploy streak.py", args: [], value: "0", tries: [] }; st.order.push(id); }
  const rec = st.steps[id];
  if (!rec.done) {
    const code = readFileSync(FILE, "utf8");
    for (;;) {
      if (!rec.pending) {
        rec.before = String(await balance(acct[who].address));
        const fees = await feesFor(who);
        rec.fee_quote = String(fees.feeValue);
        rec.pending = await sendRaw(who, "deploy", () => client[who].deployContract({ code, args: [], leaderOnly: false, fees }));
        save();
      }
      const r = await wait(rec.pending);
      const charged = BigInt(rec.before) - (await balance(acct[who].address));
      rec.tries.push({ tx: r.tx, status: r.status, result: r.result, exec: r.exec, votes: r.votes, applied: r.applied, msg: r.msg.slice(0, 300), moved: "0", fee: String(charged), fee_quote: rec.fee_quote, at: stamp() });
      rec.address = r.address; rec.pending = null; save();
      console.log(`      [${stamp()}] ${who.toUpperCase()} deploy streak.py  ${r.tx}  ${r.status} ${r.exec}  ${tally(r.votes)}  ${r.address}`);
      if (r.applied || r.msg === "TIMEOUT" || rec.tries.length >= 3) break;
    }
    rec.done = true; save();
  }
  return { address: rec.address, ...rec.tries[rec.tries.length - 1] };
};

// ---------- reads: paced, and made again on a 429 or on "Contract not found" ----------
let lastRead = 0;
const read = async (fn, args = []) => {
  for (let i = 0; i < 30; i++) {
    const gap = 3500 - (Date.now() - lastRead);
    if (gap > 0) await sleep(gap);
    lastRead = Date.now();
    try { return JSON.parse(String(await rd.readContract({ address: st.contract, functionName: fn, args }))); } catch (e) {
      if (i === 29) return { error: "VIEW ERROR " + fn + ": " + errText(e).slice(0, 100) };
      await sleep(/rate|429|limit/i.test(errText(e)) ? 25000 : 10000);
    }
  }
};
const seen = async (id, fn, args = []) => { if (!st.views[id]) { st.views[id] = { fn, args, at: stamp(), out: await read(fn, args) }; save(); } return st.views[id].out; };
const chainNow = async () => { const row = await read("streak", [st.ids.K || "K1"]); return Number(row.now > 0 ? row.now : Math.floor(Date.now() / 1000)); };
const untilAt = async (instant, what) => {
  for (;;) {
    const left = Number(instant) - (await chainNow());
    if (left <= -5) return;
    console.log(`      [${stamp()}] waiting ${left + 20} s, by the chain clock, for ${what}`);
    await sleep((left + 20) * 1000);
  }
};

const GOAL = "A short diary entry about what I did in my garden today, at least a paragraph";
const STAKE = GEN / 10n, DAY = 3600, DAYS = 3, MIN = 200, APPEAL_STAKE = STAKE / 4n;
const PUT = { writer: 4n * GEN / 10n, cause: GEN / 10n };
await fundOnce("writer", 2); await fundOnce("cause", 1); await fundOnce("stranger", 1);
if (!st.start) { st.start = {}; for (const k of Object.keys(ROLES)) st.start[k] = String(await balance(acct[k].address)); st.started = new Date().toISOString(); save(); }
console.log(`[${stamp()}] ${Object.keys(ROLES).map((k) => k.toUpperCase().padEnd(9) + st.accounts[k] + "  " + ROLES[k]).join("\n           ")}\n           posts ${PREFIX}`);
const policy = await client.writer.estimateTransactionFees();
ok("the network charges fees (Studio v0.123)", policy?.policy?.enabled === true && BigInt(policy.feeValue) > 0n, `fee deposit quoted ${gen(policy.feeValue)} GEN`);

const ids = st.ids;
const CREDIT = st.credit ? Object.fromEntries(Object.entries(st.credit).map(([k, v]) => [k, BigInt(v)])) : { writer: 0n, cause: 0n, stranger: 0n };
const count = (id, f) => { if (!st.steps[id].counted) { f(); st.steps[id].counted = true; st.credit = Object.fromEntries(Object.entries(CREDIT).map(([k, v]) => [k, String(v)])); save(); } };
const cause = st.accounts.cause.toLowerCase();

const d = await deploy("deploy", "writer");
st.contract = need(d.address, "the contract address"); save();
ok("WRITER deploys contracts/streak.py", d.status === "FINALIZED" && d.applied, `${tally(d.votes)}  ${st.contract}`);
for (const who of Object.keys(PUT)) {
  const r = await call("deposit_" + who, who, "deposit", [], { value: PUT[who] });
  if (done(r)) count("deposit_" + who, () => { CREDIT[who] += PUT[who]; });
  ok(`${who.toUpperCase()} deposits ${gen(PUT[who])} GEN of credit`, done(r) && r.j?.ok === true && feeOk(r), votes(r));
}
const self = await call("openSelf", "writer", "open_streak", [GOAL, PREFIX, DAYS, DAY, STAKE, MIN, st.accounts.writer]);
ok("WRITER names itself as the cause: refused", refused(self, "someone other than the writer"), self.msg.slice(0, 120));
const o = await call("open", "writer", "open_streak", [GOAL, PREFIX, DAYS, DAY, STAKE, MIN, st.accounts.cause]);
ids.K = need(o.j?.streak, "the streak id"); ids.start = o.j?.started_at; save();
if (done(o)) count("open", () => { CREDIT.writer -= STAKE * BigInt(DAYS); });
ok(`WRITER opens ${ids.K}: three one-hour days, 0.1 GEN a day, 0.3 GEN held`, done(o) && o.j?.held === String(STAKE * BigInt(DAYS)) && feeOk(o), votes(o));

// day 0
const st0 = await call("checkStranger", "stranger", "check_in", [ids.K, PREFIX + "day-1.html"]);
ok("STRANGER checks in for the writer: refused", refused(st0, "only the writer"), st0.msg.slice(0, 120));
const out = await call("checkOutside", "writer", "check_in", [ids.K, "https://example.com/garden/day-1.html"]);
ok("WRITER names a page outside the prefix: refused before any fetch", refused(out, "pages under"), out.msg.slice(0, 120));
const soup = await call("checkSoup", "writer", "check_in", [ids.K, PREFIX + "soup.html"]);
ids.R_soup = need(soup.j?.reading, "the soup reading");
ok(`soup.html is read: ${soup.j?.outcome} ${soup.j?.mask} (written to miss the goal: a dinner, not the garden)`, done(soup) && soup.j?.outcome === "not_kept" && soup.j?.mask?.[0] === "N", `${votes(soup)}  ${soup.msg.slice(0, 200)}`);
if (soup.j?.outcome === "not_kept") {
  const ap = await call("appealSoup", "writer", "appeal", [ids.R_soup, "The vegetables in the soup came from the garden, so it is a garden entry."]);
  if (done(ap)) count("appealSoup", () => { if (ap.j?.result === "upheld") { CREDIT.writer -= APPEAL_STAKE; CREDIT.cause += APPEAL_STAKE; } if (ap.j?.final === "kept") CREDIT.writer += STAKE; });
  ok(`WRITER appeals ${ids.R_soup}: ${ap.j?.result}, ${ap.j?.appeal_outcome} ${ap.j?.mask}; the 0.025 GEN stake ${ap.j?.result === "upheld" ? "to the cause" : "back"}`, done(ap) && ["upheld", "overturned"].includes(ap.j?.result) && feeOk(ap), `${votes(ap)}  ${ap.msg.slice(0, 200)}`);
  ids.day0kept = ap.j?.final === "kept"; save();
}
if (!ids.day0kept) {
  const k = await call("checkDay1", "writer", "check_in", [ids.K, PREFIX + "day-1.html"]);
  ids.R1 = need(k.j?.reading, "day-1's reading"); save();
  ok(`day-1.html is read: ${k.j?.outcome} ${k.j?.mask} (written to keep the day)`, done(k) && k.j?.outcome === "kept" && k.j?.mask === "MS", `${votes(k)}  ${k.msg.slice(0, 200)}`);
  if (k.j?.outcome === "kept") {
    const w = await call("settleDay1", "cause", "settle", [ids.R1]);
    if (done(w)) count("settleDay1", () => { CREDIT.writer += STAKE; });
    ok(`CAUSE settles ${ids.R1} at once, waiving its appeal: day 0 kept, 0.1 GEN back to the writer`, done(w) && w.j?.settled_by === "waived" && w.j?.day_status === "kept", votes(w));
  }
}

// day 1
if (!st.steps.checkAgain?.done) await untilAt(Number(ids.start) + DAY, "day 1");
const again = await call("checkAgain", "writer", "check_in", [ids.K, PREFIX + "day-1-again.html"]);
ok(`day-1-again.html, the same text in another layout: ${again.j?.outcome}, a copy of ${again.j?.copy_of}`, done(again) && again.j?.outcome === "repeat" && again.j?.day === 1, `${votes(again)}  ${again.msg.slice(0, 160)}`);
const fa = await call("checkFa", "writer", "check_in", [ids.K, PREFIX + "day-2-fa.html"]);
ids.R_fa = need(fa.j?.reading, "the Persian reading"); ids.R_fa_end = fa.j?.appeal_end; save();
ok(`day-2-fa.html, in Persian, is read: ${fa.j?.outcome} ${fa.j?.mask}`, done(fa) && fa.j?.outcome === "kept" && fa.j?.mask === "MS", `${votes(fa)}  ${fa.msg.slice(0, 200)}`);
if (fa.j?.outcome === "kept") {
  const early = await call("settleFaEarly", "stranger", "settle", [ids.R_fa]);
  ok("STRANGER may not settle a kept day inside its appeal window", refused(early, "may be appealed"), early.msg.slice(0, 140));
  if (!st.steps.settleFa?.done) await untilAt(Number(ids.R_fa_end), `${ids.R_fa}'s appeal window`);
  const w = await call("settleFa", "stranger", "settle", [ids.R_fa]);
  if (done(w)) count("settleFa", () => { CREDIT.writer += STAKE; });
  ok(`STRANGER settles ${ids.R_fa} after the window: day 1 kept`, done(w) && w.j?.settled_by === "window" && w.j?.day_status === "kept", votes(w));
}

// day 2: missed
const early2 = await call("missEarly", "stranger", "miss", [ids.K, 2]);
ok("STRANGER marks day 2 missed before it ends: refused", refused(early2, "runs until"), early2.msg.slice(0, 120));
if (!st.steps.miss2?.done) await untilAt(Number(ids.start) + 3 * DAY, "day 2 to end");
const m = await call("miss2", "stranger", "miss", [ids.K, 2]);
if (done(m)) count("miss2", () => { CREDIT.cause += STAKE; });
ok("STRANGER marks day 2 missed once it has ended: 0.1 GEN to the cause", done(m) && m.j?.to_cause === String(STAKE) && m.j?.streak_status === "done", votes(m));

// views, code, money
const row = await seen("streak", "streak", [ids.K]);
ok(`streak(${ids.K}): done, two kept, one missed, nothing held`, row.status === "done" && row.kept === 2 && row.missed === 1 && row.held === "0", JSON.stringify({ status: row.status, kept: row.kept, missed: row.missed, held: row.held }));
const days = await seen("days", "days", [ids.K, 0, 5]);
ok("days(): kept, kept, missed", (days.rows || []).map((x) => x.status).join(",") === "kept,kept,missed", JSON.stringify((days.rows || []).map((x) => [x.day, x.status, x.tries])));
const rules = await seen("rules", "rules", []);
ok("rules(): both questions word for word", String(rules.questions?.goal).startsWith("Does the PAGE hold") && String(rules.questions?.substance).startsWith("Is the writing on the PAGE") && rules.outcomes?.kept === "MS", Object.keys(rules).join(","));
const file = readFileSync(FILE);
const chain = Buffer.from(String(await rpc("gen_getContractCode", [st.contract])), "base64");
st.code = { address: st.contract, bytes: chain.length, sha256: sha(chain), identical: Buffer.compare(chain, file) === 0 }; save();
ok(`the code deployed at ${st.contract} is byte for byte contracts/streak.py`, st.code.identical, `${chain.length} bytes, sha256 ${st.code.sha256}`);
const before = await read("stats", []);
let held = await balance(st.contract);
if (String(held) !== before.balance_owed) { await sleep(8000); held = await balance(st.contract); }
ok("before the withdrawals the contract holds exactly what it owes", String(held) === before.balance_owed && before.held === "0", `${gen(held)} GEN held, ${gen(before.balance_owed)} owed`);
for (const who of ["writer", "cause"]) {
  const r = await call("withdraw_" + who, who, "withdraw", []);
  ok(`${who.toUpperCase()} withdraws its ${gen(CREDIT[who])} GEN of credit`, done(r) && r.j?.withdrawn === String(CREDIT[who]) && feeOk(r), votes(r));
}
const none = await call("withdraw_stranger", "stranger", "withdraw", []);
ok("STRANGER withdraws with no credit: refused", refused(none, "holds no free credit"), none.msg.slice(0, 100));
const after = await read("stats", []);
held = await balance(st.contract);
if (held !== 0n) { await sleep(8000); held = await balance(st.contract); }
ok("the contract ends holding nothing and owing nothing", held === 0n && after.balance_owed === "0", `${held} held, ${after.balance_owed} owed`);
st.end = {}; for (const k of Object.keys(ROLES)) st.end[k] = String(await balance(acct[k].address));
st.ended = new Date().toISOString(); save();
const table = {}, fees = {};
for (const k of Object.keys(ROLES)) { table[k] = 0n; fees[k] = 0n; }
for (const id of st.order) { const s = st.steps[id]; for (const t of s.tries) { table[s.who] += BigInt(t.moved); fees[s.who] += BigInt(t.fee); } }
const WANT = { writer: CREDIT.writer - PUT.writer, cause: CREDIT.cause - PUT.cause, stranger: 0n };
st.money = Object.fromEntries(Object.keys(ROLES).map((k) => [k, { moved: String(table[k]), want: String(WANT[k]), fees: String(fees[k]), net: String(BigInt(st.end[k]) - BigInt(st.start[k])) }])); save();
ok("the money table: every account moved exactly what the readings decided, less only its own fees",
  Object.keys(ROLES).every((k) => table[k] === WANT[k] && BigInt(st.end[k]) - BigInt(st.start[k]) === table[k] - fees[k]),
  Object.keys(ROLES).map((k) => `${k.toUpperCase()} ${gen(table[k])} (fees ${gen(fees[k])})`).join("  "));

st.checks = { pass, fail }; save();
console.log(`\n${pass} passed, ${fail} failed`);
console.log(`Streak: ${st.contract}  ${EXPLORER}/address/${st.contract}`);
for (const id of st.order) { const s = st.steps[id], j = jsonOf(s.tries.at(-1)?.msg || ""); if (["check_in", "appeal"].includes(s.fn) && j?.mask) console.log(`${id.padEnd(14)} ${s.tries.map((t) => t.tx + " " + tally(t.votes)).join(" | ")}  ${j.outcome || j.result} ${j.mask}`); }
console.log("record:", RECORD.split("/").pop(), "(next to the state file; it carries no key)");
process.exit(fail ? 1 : 0);
