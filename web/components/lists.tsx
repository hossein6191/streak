"use client";

// Every streak, newest first, and Mine: the visitor's credit, the streaks they write and the streaks that pay
// them as a cause.

import * as React from "react";
import Link from "next/link";

import { PageHead, ReadNote } from "@/components/board";
import { Button } from "@/components/button";
import { CreditBox } from "@/components/credit-box";
import { useAfterTx, useChainNow, useRead } from "@/components/hooks";
import { StreakCard } from "@/components/streak-view";
import { useWallet } from "@/components/wallet";
import { newest, PAGE, readStreaks, readStreaksFor, readStreaksOf } from "@/lib/chain";

export function StreaksView() {
  const now = useChainNow();
  const [shown, setShown] = React.useState(PAGE);
  const head = useRead(() => readStreaks(0, 1, { fresh: true }), []);
  const total = head.data?.total ?? 0;
  const start = Math.max(0, total - shown);
  const list = useRead(() => (total ? readStreaks(start, Math.min(PAGE, total - start), { fresh: true }) : Promise.resolve(null)), [total, start]);
  return (
    <div>
      <PageHead title="Every streak" kicker={total ? `${total} on the wall` : undefined}>
        Every streak anyone has started, newest first. Each one holds its whole stake from the first day.
      </PageHead>
      <ReadNote loading={head.loading || list.loading} error={head.error || list.error} retry={() => (head.error ? head.retry() : list.retry())} what="the streaks" />
      {head.data && !total && (
        <p className="marker text-[18px]">
          The wall is empty. <Link className="link" href="/">Try the demo</Link>.
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {[...(list.data?.rows ?? [])].reverse().map((s) => (
          <StreakCard key={s.id} s={s} now={now} />
        ))}
      </div>
      {start > 0 && (
        <Button variant="plain" className="mt-5" onClick={() => setShown((n) => n + PAGE)}>
          Older streaks
        </Button>
      )}
    </div>
  );
}

export function MineView() {
  const w = useWallet();
  const me = w.address.toLowerCase();
  const now = useChainNow();
  const writing = useRead(() => newest((o, l) => readStreaksOf(me, o, l, { fresh: true })), [me], { enabled: !!me });
  const paying = useRead(() => newest((o, l) => readStreaksFor(me, o, l, { fresh: true })), [me], { enabled: !!me });
  useAfterTx(writing.refresh);
  return (
    <div>
      <PageHead title="Mine" kicker="your streaks and your credit" />
      <CreditBox />
      {me && (
        <>
          <section className="mt-8">
            <h2 className="text-[30px]">Streaks I write</h2>
            <ReadNote loading={writing.loading} error={writing.error} retry={writing.retry} what="your streaks" />
            {writing.data && !writing.data.rows.length && (
              <p className="marker mt-2 text-[17px] text-ink-3">
                None yet. <Link className="link" href="/start">Start one</Link>.
              </p>
            )}
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {[...(writing.data?.rows ?? [])].reverse().map((s) => (
                <StreakCard key={s.id} s={s} now={now} />
              ))}
            </div>
          </section>
          <section className="mt-8">
            <h2 className="text-[30px]">Streaks with me as the cause</h2>
            <ReadNote loading={paying.loading} error={paying.error} retry={paying.retry} what="those streaks" />
            {paying.data && !paying.data.rows.length && (
              <p className="marker mt-2 text-[17px] text-ink-3">
                None yet. <Link className="link" href="/">The demo</Link> makes you the cause of one.
              </p>
            )}
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {[...(paying.data?.rows ?? [])].reverse().map((s) => (
                <StreakCard key={s.id} s={s} now={now} />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
