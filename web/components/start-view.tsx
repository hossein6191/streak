"use client";

// Start a streak: the goal, where the posts will be published, how many days and how long each is, the stake
// per day, the smallest post that counts, and the cause. Opening holds days × stake of the writer's credit.

import * as React from "react";
import { useRouter } from "next/navigation";

import { PageHead } from "@/components/board";
import { Button } from "@/components/button";
import { CreditBox, useCredit } from "@/components/credit-box";
import { SignState, TxWells } from "@/components/tx-wells";
import { useTx } from "@/components/use-tx";
import { useWallet } from "@/components/wallet";
import { gen, isAddress, parseGen } from "@/lib/format";
import { GOAL_MAX, GOAL_MIN, prefixProblem, textProblem } from "@/lib/rules";

const GEN = 10n ** 18n;
const LENGTHS = [
  { label: "1 hour (to try it)", s: 3600 },
  { label: "12 hours", s: 43200 },
  { label: "24 hours", s: 86400 },
];

export function StartView() {
  const w = useWallet();
  const router = useRouter();
  const credit = useCredit(w.address);
  const [goal, setGoal] = React.useState("");
  const [prefix, setPrefix] = React.useState("https://");
  const [days, setDays] = React.useState("7");
  const [len, setLen] = React.useState(86400);
  const [stake, setStake] = React.useState("0.1");
  const [chars, setChars] = React.useState("300");
  const [cause, setCause] = React.useState("");
  const tx = useTx((s) => {
    const id = s.result && typeof s.result === "object" ? String((s.result as Record<string, unknown>).streak ?? "") : "";
    if (/^K\d+$/.test(id)) router.push(`/streak/${id}`);
  });
  const n = Number(days);
  const st = parseGen(stake);
  const c = Number(chars);
  const hold = st !== null && Number.isInteger(n) && n > 0 ? st * BigInt(n) : null;
  const problem =
    textProblem(goal, GOAL_MIN, GOAL_MAX, "The goal") ||
    prefixProblem(prefix) ||
    (!Number.isInteger(n) || n < 1 || n > 60 ? "A streak is 1 to 60 days" : "") ||
    (st === null || st < GEN / 100n || st > 10n * GEN ? "The stake is 0.01 to 10 GEN a day" : "") ||
    (!Number.isInteger(c) || c < 200 || c > 4000 ? "The smallest post is 200 to 4000 characters" : "") ||
    (!isAddress(cause.trim()) ? "The cause is a 0x address: a charity, a friend, a club" : "") ||
    (cause.trim().toLowerCase() === w.address.toLowerCase() ? "The cause is someone other than you" : "") ||
    (hold !== null && credit.data !== null && credit.data < hold ? `Your credit must hold ${gen(hold)}; add credit first` : "");
  return (
    <div>
      <PageHead title="Start a streak" kicker="the writer's side">
        Publish each day&apos;s post on a public page you control (a blog, a GitHub folder, a notes site) and keep them under one address prefix. Every day you name that day&apos;s page; validators fetch it and judge it against your goal.
      </PageHead>
      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (problem || st === null) return;
            void tx.start({ fn: "open_streak", args: [goal.trim(), prefix, n, len, st, c, cause.trim().toLowerCase()], label: `Start “${goal.trim()}”` });
          }}
        >
          <label className="grid gap-1">
            <span className="form-label">The goal, one line, any language</span>
            <input dir="auto" className="field" value={goal} onChange={(e) => setGoal(e.target.value)} maxLength={GOAL_MAX} placeholder="300 words of my novel's next chapter" />
          </label>
          <label className="grid gap-1">
            <span className="form-label">Your posts live under (ends with /)</span>
            <input className="field mono" value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="https://myblog.example/daily/" />
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="grid gap-1">
              <span className="form-label">Days</span>
              <input className="field mono" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} />
            </label>
            <label className="grid gap-1">
              <span className="form-label">Stake a day (GEN)</span>
              <input className="field mono" inputMode="decimal" value={stake} onChange={(e) => setStake(e.target.value)} />
            </label>
            <label className="grid gap-1">
              <span className="form-label">Smallest post (chars)</span>
              <input className="field mono" inputMode="numeric" value={chars} onChange={(e) => setChars(e.target.value)} />
            </label>
          </div>
          <fieldset>
            <legend className="form-label">A day lasts</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {LENGTHS.map((l) => (
                <Button key={l.s} size="sm" variant={l.s === len ? "black" : "plain"} onClick={() => setLen(l.s)}>
                  {l.label}
                </Button>
              ))}
            </div>
          </fieldset>
          <label className="grid gap-1">
            <span className="form-label">The cause: who gets a missed day&apos;s stake</span>
            <input className="field mono" value={cause} onChange={(e) => setCause(e.target.value)} placeholder="0x…" />
          </label>
          <p className={problem ? "text-red" : "marker text-[17px] text-ok"}>{problem || `Ready. Starting holds ${hold !== null ? gen(hold) : "…"} of your credit.`}</p>
          <div>
            <Button type="submit" variant="red" disabled={!!problem || tx.signing || !w.onStudio || !w.address}>
              Start the streak
            </Button>
          </div>
          <SignState signing={tx.signing} error={tx.error} />
          {tx.hash && tx.call && <TxWells hash={tx.hash} label={tx.call.label} kind="plain" onDone={tx.onDone} />}
        </form>
        <div>
          <CreditBox suggest={hold !== null ? gen(hold).replace(/ GEN$/, "") : "1"} compact />
          <p className="marker mt-4 text-[16px] text-ink-3">Write the goal so a stranger could check it from the page alone. “A paragraph about my garden” is checkable; “a good day” is not.</p>
        </div>
      </div>
    </div>
  );
}
