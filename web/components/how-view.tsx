// How a post is judged, step by step, from contracts/streak.py.

import Link from "next/link";

import { PageHead } from "@/components/board";
import { REPO_URL } from "@/lib/config";

const STEPS: [string, string][] = [
  ["Checks in code, before anything is fetched", "Only the writer checks in. The address must be under the streak's prefix and not read before for this streak, and each day takes at most three readings."],
  ["Every validator fetches the page itself", "Each one downloads the page, keeps only the text a visitor would read (no scripts or styles), and fingerprints it. A page too short for the writer's own minimum is refused."],
  ["Two questions, each in both orders", "Does the page hold writing that meets the goal? Is it real prose, not filler? Each is asked with the goal first and again with the page first. A letter counts only when both orders agree."],
  ["Two letters decide", "MS (met, substantive): the day is kept. N or F anywhere: not kept, and the writer may post again that day. Anything else is unclear and nothing moves. Validators must give the same two letters exactly."],
  ["The same text counts once", "If the fingerprint matches a page this streak already read, under any address, the post is a repeat: it does not count, whatever the letters say."],
  ["One appeal each way", "For ten minutes the cause may appeal a kept day and the writer a not-kept one, staking a quarter of the day's stake. The same page is read again with the reason as one side's argument; a better result for the appellant replaces the first and returns the stake, otherwise the stake goes to the other side."],
  ["Missed days", "Once a day has ended with no kept post, anyone may mark it missed: its stake goes to the cause's credit. The writer can never be their own cause."],
];

export function HowView() {
  return (
    <div>
      <PageHead title="How a post is judged" kicker="the rules, as the contract runs them" />
      <ol className="grid gap-5">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="grid gap-1 sm:grid-cols-[3.5rem_1fr]">
            <span className="text-[44px] leading-none font-extrabold text-red" style={{ fontFamily: "var(--font-head)" }}>
              {i + 1}
            </span>
            <div>
              <h2 className="text-[24px]">{t}</h2>
              <p className="mt-1 max-w-[72ch] text-ink-2">{d}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-8 text-ink-2">
        The model reads the goal, the page&apos;s text and an appellant&apos;s reason, nothing else; it is never told who the writer or the cause is. The full prompt is in the{" "}
        <a className="link" href={REPO_URL} target="_blank" rel="noreferrer">source</a>, and <Link className="link" href="/streaks">every reading</Link> stays on the wall.
      </p>
    </div>
  );
}
