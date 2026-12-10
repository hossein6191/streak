"use client";

// Try it: what Streak is, then the demo. A visitor connects a wallet and asks the demo writer for a 3-day streak
// with the visitor as its cause; every day the writer fails to keep pays the visitor. On the streak's page the
// visitor picks what the writer hands in each day and may appeal a day kept on a weak post.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { GuideBox, PageHead, ReadNote } from "@/components/board";
import { Button } from "@/components/button";
import { StreakCard } from "@/components/streak-view";
import { useAfterTx, useChainNow, useRead } from "@/components/hooks";
import { SignState, TxWells } from "@/components/tx-wells";
import { useTx } from "@/components/use-tx";
import { useWallet } from "@/components/wallet";
import { newest, readStats, readStreaksFor } from "@/lib/chain";
import { SITE_LINE } from "@/lib/config";
import { askOpen, readDemoStatus } from "@/lib/demo-client";
import { DEMO_GOAL, isDemoStreak } from "@/lib/demo-script";
import { gen } from "@/lib/format";
import { demoGuide } from "@/lib/guide";

const STEPS = [
  ["Stake the days", "Choose a goal, how many days, and a stake per day. The whole stake is held up front."],
  ["Publish, then name it", "Each day, put a post on your own public page and name its address. Validators fetch it themselves."],
  ["Kept or given away", "A post that meets the goal gets the day's stake back. A day with none goes to your cause."],
];

export function HomeView() {
  const w = useWallet();
  const me = w.address.toLowerCase();
  const router = useRouter();
  const now = useChainNow();
  const demo = useRead(() => readDemoStatus(), []);
  const mine = useRead(() => newest((o, l) => readStreaksFor(me, o, l, { fresh: true }), 10), [me], { enabled: !!me });
  const stats = useRead(() => readStats({ fresh: true }), []);
  useAfterTx(stats.refresh);
  const [asking, setAsking] = React.useState(false);
  const [note, setNote] = React.useState("");
  const tx = useTx(async () => {
    await mine.refresh();
  });
  const writer = demo.data?.writer ?? "";
  const demos = (mine.data?.rows ?? []).filter((k) => isDemoStreak(k, writer));
  const running = demos.filter((k) => k.status === "running");

  React.useEffect(() => {
    if (tx.final && running.length) router.push(`/streak/${running[running.length - 1].id}`);
  }, [tx.final, running, router]);

  async function ask() {
    setAsking(true);
    setNote("");
    const a = await askOpen(me);
    if (a.ok) tx.track(a.hash, { fn: "open_streak", args: [], label: "The demo writer opens your streak" });
    else setNote(a.reason);
    setAsking(false);
  }

  return (
    <div>
      <PageHead kicker="a calendar that costs you to skip" title={<>Write every day. <span className="text-red">Or pay your cause.</span></>}>
        {SITE_LINE}
      </PageHead>
      <ol className="grid gap-4 sm:grid-cols-3">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="slip px-4 py-3">
            <p className="text-[26px] font-extrabold uppercase" style={{ fontFamily: "var(--font-head)" }}>
              <span className="text-red">{i + 1}</span> {t}
            </p>
            <p className="mt-1 text-[15px] text-ink-2">{d}</p>
          </li>
        ))}
      </ol>

      <section className="mt-10">
        <h2 className="text-[32px]">Try it: be the cause</h2>
        <p className="mt-1 max-w-[66ch] text-ink-2">
          The site runs a demo writer whose goal is “{DEMO_GOAL}”. Ask it for a 3-day streak (each day an hour long) with <b>you</b> as its cause. Each day you choose what it hands in:
          a real garden entry, a post about something else, or yesterday&apos;s entry under a new address. Every day it fails to keep, 0.05 GEN comes to your credit.
        </p>
        <ReadNote loading={demo.loading} error={demo.error} retry={demo.retry} what="the demo writer" />
        {demo.data && !demo.data.online && <p className="mt-3 text-red">The demo writer is offline: {demo.data.reason}.</p>}
        {demo.data?.online && (
          <div className="mt-4">
            {!me ? (
              <p className="marker text-[18px]">Connect a wallet on GenLayer Studio first (top right). It is free: the wallet menu has a faucet.</p>
            ) : running.length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {running.map((k) => (
                  <StreakCard key={k.id} s={k} now={now} tag="your demo streak" />
                ))}
              </div>
            ) : (
              <Button variant="red" disabled={asking || !!tx.hash} onClick={() => void ask()}>
                {asking ? "Asking the demo writer…" : "Start a demo streak with me as the cause"}
              </Button>
            )}
            {note && <p className="mt-2 text-red">{note}</p>}
            {tx.hash && !tx.final && <GuideBox className="mt-4" guide={demoGuide()} />}
            <SignState signing={tx.signing} error={tx.error} />
            {tx.hash && tx.call && <TxWells hash={tx.hash} label={tx.call.label} kind="plain" onDone={tx.onDone} />}
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-[32px]">On the calendar so far</h2>
        <ReadNote loading={stats.loading} error={stats.error} retry={stats.retry} what="the totals" />
        {stats.data && (
          <dl className="mt-3 grid grid-cols-2 border-t-[1.5px] border-l-[1.5px] border-ink sm:grid-cols-4">
            {[
              ["streaks", stats.data.streaks],
              ["posts read", stats.data.readings],
              ["days kept", stats.data.kept],
              ["days missed", stats.data.missed],
              ["not kept", stats.data.notKept],
              ["appeals", stats.data.appeals],
              ["paid to causes", gen(stats.data.toCauses)],
              ["still held", gen(stats.data.held)],
            ].map(([k, v]) => (
              <div key={String(k)} className="border-r-[1.5px] border-b-[1.5px] border-ink bg-paper px-3 py-2">
                <dt className="form-label">{k}</dt>
                <dd className="text-[34px] leading-none font-extrabold" style={{ fontFamily: "var(--font-head)" }}>
                  {v}
                </dd>
              </div>
            ))}
          </dl>
        )}
        <p className="mt-4">
          <Link className="link" href="/streaks">Every streak</Link> · <Link className="link" href="/start">Start your own</Link> · <Link className="link" href="/how">How a post is judged</Link>
        </p>
      </section>
    </div>
  );
}
