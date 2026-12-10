"use client";

// The pieces printed on the calendar sheet: a heading, the five-answer box every waiting moment shows, the
// "could not reach the network" note, a labelled line, a status badge and auto-direction text.

import * as React from "react";

import { Button } from "@/components/button";
import { cx } from "@/lib/cx";
import type { Guide } from "@/lib/guide";

export function PageHead({ title, kicker, children }: { title: React.ReactNode; kicker?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-7">
      {kicker && <p className="marker text-[17px] text-red">{kicker}</p>}
      <h1 className="text-[40px] sm:text-[54px]">{title}</h1>
      {children && <div className="mt-2 max-w-[64ch] text-[17px] text-ink-2">{children}</div>}
    </header>
  );
}

const ROWS: { key: keyof Guide; label: string }[] = [
  { key: "now", label: "What is happening" },
  { key: "time", label: "How long" },
  { key: "need", label: "Do you need to act" },
  { key: "leave", label: "Can you leave" },
  { key: "money", label: "Where the money is" },
];

export function GuideBox({ guide, title = "Right now", className }: { guide: Guide; title?: string; className?: string }) {
  return (
    <section className={cx("slip px-4 py-3", className)} aria-label={title}>
      <p className="form-label text-red">{title}</p>
      <dl className="mt-2 grid gap-x-4 gap-y-1.5 text-[15px] sm:grid-cols-[11rem_1fr]">
        {ROWS.map((r) => (
          <React.Fragment key={r.key}>
            <dt className="font-semibold">{r.label}</dt>
            <dd className="text-ink-2">{guide[r.key]}</dd>
          </React.Fragment>
        ))}
      </dl>
    </section>
  );
}

export function ReadNote({ loading, error, retry, what = "the contract" }: { loading: boolean; error: string; retry: () => void; what?: string }) {
  if (loading) return <p className="marker text-[17px] text-ink-3">Reading {what} from Studio…</p>;
  if (!error) return null;
  return (
    <div className="slip border-red px-4 py-3" role="alert">
      <p className="text-red">Could not reach the network to read {what}. This is not an empty answer: nothing was read.</p>
      <Button variant="plain" className="mt-2" onClick={retry}>
        Read again
      </Button>
    </div>
  );
}

export function Line({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 border-b border-grid py-1.5">
      <span className="form-label min-w-[8.5rem]">{label}</span>
      <span className={cx("min-w-0 break-words", mono && "mono")}>{children}</span>
    </div>
  );
}

const BADGE: Record<string, string> = {
  running: "text-ok",
  open: "text-wait",
  pending: "text-warn",
  kept: "text-ok",
  missed: "text-red",
  not_kept: "text-red",
  unclear: "text-warn",
  repeat: "text-ink-3",
  done: "text-ink-3",
};

export function Badge({ status, children }: { status: string; children?: React.ReactNode }) {
  return <span className={cx("badge", BADGE[status] ?? "text-ink-2")}>{children ?? status.replace("_", " ")}</span>;
}

export function Said({ children, className }: { children: string; className?: string }) {
  return (
    <p dir="auto" className={cx("whitespace-pre-wrap", className)}>
      {children}
    </p>
  );
}
