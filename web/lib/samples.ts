// Ready-made inputs a visitor can drop into a form and then edit. Pure: node runs it in tests/unit.

import { CHOICES, postUrl, type Choice } from "./demo-script.ts";

/** Goals a stranger could check from the page alone. */
export const GOALS: { label: string; goal: string }[] = [
  { label: "Novel", goal: "A scene from the novel I am writing, at least two paragraphs of story" },
  { label: "Study notes", goal: "Notes on what I studied today, with at least one idea explained in my own words" },
  { label: "Running log", goal: "A report of today's run: where I went, how far, and how it felt" },
  { label: "یادداشت روزانه", goal: "یک یادداشت روزانه درباره‌ی کاری که امروز انجام دادم، دست‌کم یک پاراگراف" },
  { label: "تمرین زبان", goal: "یک متن کوتاه به انگلیسی درباره‌ی روزم، برای تمرین زبان، دست‌کم یک پاراگراف" },
];

/** One-line reasons for an appeal, for each side. */
export const REASONS = {
  cause: [
    "The post talks around the goal but never actually does what the goal asks for, so the day should not count.",
    "Most of this page is padding; take that away and there is too little left to meet the goal.",
  ],
  writer: [
    "The post does meet the goal; it only uses everyday words instead of repeating the words of the goal.",
    "This is real writing about the goal's subject, and the menu and footer around it are not part of the post.",
  ],
};

export type Page = { key: Choice; label: string; url: string; note: string; ready: boolean };

/**
 * The example pages for a day of a streak whose posts live under the demo prefix. "Yesterday's entry" is a repeat
 * only if yesterday's garden entry was really read, so it waits for that.
 */
export function examplePages(day: number, read: ReadonlySet<string>): Page[] {
  return CHOICES.map((c) => {
    const url = postUrl(c.key, day);
    if (!url) return { key: c.key, label: c.label, url, note: "there is no yesterday on day 1", ready: false };
    if (read.has(url)) return { key: c.key, label: c.label, url, note: "already handed in", ready: false };
    if (c.key === "again" && !read.has(postUrl("garden", day - 1))) return { key: c.key, label: c.label, url, note: "only after yesterday's garden entry was read", ready: false };
    return { key: c.key, label: c.label, url, note: c.expect, ready: true };
  });
}
