"use client";

// One streak hung on the wall: its goal, a square for every day (kept ringed in green, missed crossed in red,
// today outlined), every reading with its two letters, and the moves the contract allows this visitor now:
// the writer names today's page, the losing side appeals, anyone settles after the window or marks an ended
// day missed. On a demo streak, the cause can ask the demo writer to hand in one of its posts.

import * as React from "react";
import Link from "next/link";

import { Badge, GuideBox, Line, PageHead, ReadNote, Said } from "@/components/board";
import { Button } from "@/components/button";
import { useAfterTx, useChainNow, usePoll, useRead } from "@/components/hooks";
import { SignState, TxWells } from "@/components/tx-wells";
import { useTx } from "@/components/use-tx";
import { useWallet } from "@/components/wallet";
import { addressUrl, readDays, readReadings, readStreak, type Call } from "@/lib/chain";
import { askPost, readDemoStatus } from "@/lib/demo-client";
import { DEMO_PREFIX, isDemoStreak, type Choice } from "@/lib/demo-script";
import { gen, short, span } from "@/lib/format";
import { todayGuide } from "@/lib/guide";
import { examplePages, REASONS } from "@/lib/samples";
import { readMask, type Day, type Reading, type Streak } from "@/lib/parse";
import { checkReason, REASON_MAX, urlProblem } from "@/lib/rules";

const OUTCOME: Record<string, string> = {
  kept: "Meets the goal and is real prose: the day is kept.",
  not_kept: "Does not meet the goal, or is filler: the day stays open for another post.",
  unclear: "The two orders did not agree. Nothing moved; the day stays open.",
  repeat: "This streak already read this exact text under another address, so it does not count. The day stays open.",
};

export function StreakView({ id }: { id: string }) {
  const w = useWallet();
  const me = w.address.toLowerCase();
  const now = useChainNow();
  const k = useRead(() => readStreak(id, { fresh: true }), [id]);
  const days = useRead(() => readDays(id, { fresh: true }), [id]);
  const readings = useRead(() => readReadings(id, { fresh: true }), [id]);
  const demo = useRead(() => readDemoStatus(), []);
  const refresh = React.useCallback(async () => {
    await Promise.all([k.refresh(), days.refresh(), readings.refresh()]);
  }, [k, days, readings]);
  useAfterTx(refresh);
  const anyPending = (days.data?.rows ?? []).some((d) => d.status === "pending");
  usePoll(refresh, 20_000, anyPending);
  const tx = useTx();

  const s = k.data;
  if (!s) return k.loading || k.error ? <ReadNote loading={k.loading} error={k.error} retry={k.retry} what={`streak ${id}`} /> : <PageHead title="No such streak" kicker={id} />;
  const rows = days.data?.rows ?? [];
  const all = readings.data ?? [];
  const today = rows.find((d) => d.day === s.today) ?? null;
  const current = today?.reading ? (all.find((r) => r.id === today.reading) ?? null) : null;
  const isDemo = !!demo.data?.writer && isDemoStreak(s, demo.data.writer);
  const send = (call: Call) => void tx.start(call);
  const role = me && me === s.writer ? "writer" : me && me === s.cause ? "cause" : "";

  return (
    <div>
      <PageHead kicker={<>streak {s.id}{isDemo ? " · demo writer" : ""} · <Badge status={s.status} /></>} title={<span dir="auto">{s.goal}</span>} />
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="days" aria-label="The days">
            {rows.map((d) => (
              <DaySquare key={d.day} d={d} today={s.today} now={now} />
            ))}
          </div>
          <p className="mt-2 text-[14px] text-ink-3">Each day is {span(s.daySeconds)} long, by the chain&apos;s clock. Day 1 started {new Date(s.startedAt * 1000).toUTCString().slice(5, 22)} UTC.</p>
        </div>
        <div className="slip px-4 py-3">
          <Line label="Stake a day">{gen(s.stake)}</Line>
          <Line label="Still held">{gen(s.held)}</Line>
          <Line label="Kept · missed">
            {s.kept} · {s.missed} of {s.days}
          </Line>
          <Line label="Smallest post">{s.minChars} characters</Line>
          <Line label="Writer" mono>
            <a className="link" href={addressUrl(s.writer)} target="_blank" rel="noreferrer">{short(s.writer)}</a>
            {role === "writer" && " (you)"}
          </Line>
          <Line label="Cause" mono>
            <a className="link" href={addressUrl(s.cause)} target="_blank" rel="noreferrer">{short(s.cause)}</a>
            {role === "cause" && " (you)"}
          </Line>
          <Line label="Posts live under" mono>
            <span className="text-[12px] break-all">{s.prefix}</span>
          </Line>
        </div>
      </div>

      <GuideBox className="mt-6" title={s.today >= 0 ? `Today: day ${s.today + 1}` : "After the last day"} guide={todayGuide(s, today, current, now, me, isDemo)} />

      <SignState signing={tx.signing} error={tx.error} />
      {tx.hash && tx.call && <TxWells hash={tx.hash} label={tx.call.label} kind={tx.call.judged ? "read" : "plain"} stake={tx.call.stake} onDone={tx.onDone} />}

      {role === "writer" && today?.status === "open" && s.status === "running" && <CheckIn s={s} readings={all} send={send} busy={tx.signing} />}
      {isDemo && today?.status === "open" && s.status === "running" && <DemoPost s={s} readings={all} track={tx.track} />}
      <MissDays s={s} rows={rows} now={now} send={send} busy={tx.signing} />

      <section className="mt-8">
        <h2 className="text-[30px]">Readings</h2>
        <ReadNote loading={readings.loading} error={readings.error} retry={readings.retry} what="the readings" />
        {readings.data && !all.length && <p className="marker mt-2 text-[17px] text-ink-3">No post handed in yet.</p>}
        <div className="mt-3 grid gap-4">
          {[...all].reverse().map((r) => (
            <ReadingCard key={r.id} s={s} r={r} me={me} now={now} send={send} busy={tx.signing} />
          ))}
        </div>
      </section>
    </div>
  );
}

function DaySquare({ d, today, now }: { d: Day; today: number; now: number }) {
  const future = d.startsAt > now;
  const cls = ["daybox", d.day === today && "daybox-today", future && "daybox-future", d.status === "missed" && "daybox-missed", d.status === "kept" && "daybox-kept"].filter(Boolean).join(" ");
  return (
    <div className={cls} aria-label={`Day ${d.day + 1}: ${future ? "not started" : d.status}`}>
      <span className="daybox-num">{d.day + 1}</span>
      <p className="mt-1 text-[13px] leading-tight">
        {future ? `starts in ${span(d.startsAt - now)}` : d.status === "open" && d.day === today ? `ends in ${span(d.endsAt - now)}` : d.status === "open" ? "ended, open" : d.status}
      </p>
      {d.tries > 0 && <p className="text-[12px] text-ink-3">{d.tries} reading{d.tries > 1 ? "s" : ""}</p>}
    </div>
  );
}

function CheckIn({ s, readings, send, busy }: { s: Streak; readings: Reading[]; send: (c: Call) => void; busy: boolean }) {
  const w = useWallet();
  const [url, setUrl] = React.useState(s.prefix);
  const problem = urlProblem(url, s.prefix);
  return (
    <form
      className="mt-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!problem) send({ fn: "check_in", args: [s.id, url.trim()], label: `Today's post for ${s.id}`, judged: true });
      }}
    >
      {s.prefix === DEMO_PREFIX && (
        <div className="slip mb-4 px-4 py-3">
          <p className="form-label text-red">Example posts for today</p>
          <p className="mt-1 text-[14.5px] text-ink-2">This streak uses the site&apos;s example posts. Press one to fill in its address, then hand it in.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {examplePages(s.today, new Set(readings.map((x) => x.url))).map((x) => (
              <div key={x.key} className="border border-grid p-2">
                <Button size="sm" variant="plain" block disabled={!x.ready} onClick={() => setUrl(x.url)}>
                  {x.label}
                </Button>
                <p className="mt-1 text-[13px] text-ink-3">{x.note}</p>
                {x.url && (
                  <a className="link text-[13px]" href={x.url} target="_blank" rel="noreferrer">
                    open the page
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      <label className="form-label" htmlFor="url">
        Today&apos;s post: its public address
      </label>
      <input id="url" className="field mono mt-1" value={url} onChange={(e) => setUrl(e.target.value)} />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[14px]">
        <span className={problem && url !== s.prefix ? "text-red" : "text-ink-3"}>{problem && url !== s.prefix ? problem : `At least ${s.minChars} visible characters. A page counts once.`}</span>
        <Button type="submit" variant="red" disabled={busy || !!problem || !w.onStudio}>
          Hand it in
        </Button>
      </div>
    </form>
  );
}

function DemoPost({ s, readings, track }: { s: Streak; readings: Reading[]; track: (hash: string, call: Call) => void }) {
  const [busy, setBusy] = React.useState(false);
  const [note, setNote] = React.useState("");
  const used = new Set(readings.map((r) => r.url));
  async function post(choice: Choice) {
    setBusy(true);
    setNote("");
    const a = await askPost(s.id, choice);
    if (a.ok) track(a.hash, { fn: "check_in", args: [s.id], label: `The demo writer's post for day ${s.today + 1}`, judged: true });
    setNote(a.ok ? a.note : a.reason);
    setBusy(false);
  }
  return (
    <section className="slip mt-6 px-4 py-3">
      <p className="form-label text-red">The demo writer&apos;s desk</p>
      <p className="mt-1 text-[15px] text-ink-2">Choose what the demo writer hands in today. Open each page first: that is exactly what the validators fetch.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {examplePages(s.today, used).map((x) => (
          <div key={x.key} className="border border-grid p-2">
            <Button size="sm" variant={x.key === "garden" ? "green" : x.key === "off" ? "red" : "black"} block disabled={busy || !x.ready} onClick={() => void post(x.key)}>
              {x.label}
            </Button>
            <p className="mt-1 text-[13px] text-ink-3">{x.note}</p>
            {x.url && (
              <a className="link text-[13px]" href={x.url} target="_blank" rel="noreferrer">
                open the page
              </a>
            )}
          </div>
        ))}
      </div>
      {note && <p className="marker mt-2 text-[16px]">{note}</p>}
    </section>
  );
}

function MissDays({ s, rows, now, send, busy }: { s: Streak; rows: Day[]; now: number; send: (c: Call) => void; busy: boolean }) {
  const ended = rows.filter((d) => d.status === "open" && d.endsAt <= now);
  if (!ended.length) return null;
  return (
    <section className="mt-6">
      <p className="text-[15px] text-ink-2">
        {ended.length === 1 ? "One day has" : `${ended.length} days have`} ended with no post kept. Anyone may mark it missed: its {gen(s.stake)} goes to the cause.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {ended.map((d) => (
          <Button key={d.day} size="sm" variant="red" disabled={busy} onClick={() => send({ fn: "miss", args: [s.id, d.day], label: `Mark day ${d.day + 1} of ${s.id} missed` })}>
            Mark day {d.day + 1} missed
          </Button>
        ))}
      </div>
    </section>
  );
}

function ReadingCard({ s, r, me, now, send, busy }: { s: Streak; r: Reading; me: string; now: number; send: (c: Call) => void; busy: boolean }) {
  const mask = readMask(r.mask);
  const pending = r.state === "pending";
  const open = pending && now < r.appealEnd;
  const side = r.outcome === "kept" ? s.cause : s.writer;
  const mayAppeal = open && me === side;
  const maySettle = pending && (!open || me === side);
  const [appealing, setAppealing] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const stake = (BigInt(s.stake) / 4n).toString();
  const problem = checkReason(reason);
  const final = r.final || r.outcome;
  return (
    <article className="slip px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[22px] font-extrabold" style={{ fontFamily: "var(--font-head)" }}>
          {r.id}
        </span>
        <span className="text-ink-3">day {r.day + 1}</span>
        <Badge status={final} />
        {r.appealResult && <span className="marker text-[15px] text-warn">appealed: {r.appealResult}</span>}
      </div>
      <a className="link mono mt-1 block text-[12.5px] break-all" href={r.url} target="_blank" rel="noreferrer">
        {r.url}
      </a>
      {mask && (
        <div className="mt-2 flex flex-wrap gap-4 text-[14.5px]">
          <span>
            Goal: <b>{mask.goal === "M" ? "met" : mask.goal === "N" ? "not met" : "unclear"}</b>
          </span>
          <span>
            Writing: <b>{mask.substance === "S" ? "real prose" : mask.substance === "F" ? "filler" : "unclear"}</b>
          </span>
          <span className="mono text-ink-3">mask {r.mask}</span>
        </div>
      )}
      <p className="mt-1 text-[15px] text-ink-2">{OUTCOME[r.outcome]}</p>
      {r.appealResult && (
        <p className="mt-1 text-[14px] text-ink-3">
          Appeal by {short(r.appellant)}: “<span dir="auto">{r.reason}</span>”. Read again as {r.appealOutcome.replace("_", " ")} ({r.appealMask}); the stake of {gen(r.stake)} went to {short(r.stakeTo)}.
        </p>
      )}
      {pending && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[14px] text-ink-3">{open ? `Appeal window: ${span(r.appealEnd - now)} left.` : "The appeal window has closed."}</span>
          {maySettle && (
            <Button size="sm" variant={r.outcome === "kept" ? "green" : "plain"} disabled={busy} onClick={() => send({ fn: "settle", args: [r.id], label: `Settle ${r.id}` })}>
              {open ? "Settle now, waive the appeal" : "Settle it"}
            </Button>
          )}
          {mayAppeal && !appealing && (
            <Button size="sm" variant="red" disabled={busy} onClick={() => setAppealing(true)}>
              Appeal ({gen(stake)} at stake)
            </Button>
          )}
        </div>
      )}
      {appealing && mayAppeal && (
        <form
          className="mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!problem) send({ fn: "appeal", args: [r.id, reason.trim()], label: `Appeal ${r.id}`, judged: true, stake });
          }}
        >
          <p className="text-[14px] text-ink-3">Use one of these only if it is true of this post, or write your own:</p>
          <div className="mt-1 mb-3 grid justify-items-start gap-1.5">
            {REASONS[r.outcome === "kept" ? "cause" : "writer"].map((x) => (
              <button key={x} type="button" className="link text-left text-[14.5px]" onClick={() => setReason(x)}>
                {x}
              </button>
            ))}
          </div>
          <label className="form-label" htmlFor={`why-${r.id}`}>
            Why the reading is wrong, in one line
          </label>
          <input id={`why-${r.id}`} dir="auto" className="field mt-1" value={reason} maxLength={REASON_MAX} onChange={(e) => setReason(e.target.value)} />
          <p className="mt-1 text-[13.5px] text-ink-3">
            The same page is read again with your reason shown as one side&apos;s argument. A result better for you replaces this one and your stake comes back; otherwise it goes to the other side.
          </p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="red" type="submit" disabled={busy || !!problem}>
              Send the appeal
            </Button>
            <Button size="sm" variant="plain" onClick={() => setAppealing(false)}>
              Not now
            </Button>
          </div>
        </form>
      )}
    </article>
  );
}

export function StreakCard({ s, now, tag }: { s: Streak; now: number; tag?: string }) {
  return (
    <Link href={`/streak/${s.id}`} className="slip block px-4 py-3 text-ink no-underline transition hover:bg-[#fff4d6]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mono text-[12px] text-ink-3">{s.id}</span>
        {tag && <span className="marker text-[14px] text-red">{tag}</span>}
        <Badge status={s.status} />
      </div>
      <Said className="mt-1 text-[18px] font-semibold leading-snug">{s.goal}</Said>
      <p className="mt-1 text-[14px] text-ink-3">
        {s.kept} kept · {s.missed} missed of {s.days} · {gen(s.stake)} a day{s.status === "running" && now < s.endsAt ? ` · ends in ${span(s.endsAt - now)}` : ""}
      </p>
    </Link>
  );
}
