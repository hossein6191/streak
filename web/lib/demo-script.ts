// The demo writer's streak, word for word. A visitor asks for one with themselves as its cause; the demo writer
// opens it and, when the visitor asks, hands in one of the posts below for the current day. Every post lives in
// the public repository at a pinned commit, so anyone can open exactly what the validators read.
// Pure: node reads it in tests/unit.

const GEN = 10n ** 18n;
export const DEMO_COMMIT = "93be0eccbd633b784170706b1524c4d07d2a55e3";
export const DEMO_PREFIX = `https://raw.githubusercontent.com/hossein6191/streak/${DEMO_COMMIT}/posts/demo/`;
export const DEMO_GOAL = "A short diary entry about what I did in my garden today, at least a paragraph";
export const DEMO_DAYS = 3;
export const DEMO_DAY_SECONDS = 3600;
export const DEMO_STAKE = GEN / 20n; // 0.05 GEN a day
export const DEMO_MIN_CHARS = 200;
export const DEMO_HOLD = DEMO_STAKE * BigInt(DEMO_DAYS);

export type Choice = "garden" | "off" | "again";
export const CHOICES: { key: Choice; label: string; expect: string }[] = [
  { key: "garden", label: "Today's garden entry", expect: "written to keep the day" },
  { key: "off", label: "A post about something else", expect: "written to miss the goal" },
  { key: "again", label: "Yesterday's entry under a new address", expect: "the same text again: counted once" },
];

/** open_streak's arguments for a demo streak whose missed days go to `cause`. */
export function openArgs(cause: string): (string | bigint | number)[] {
  return [DEMO_GOAL, DEMO_PREFIX, DEMO_DAYS, DEMO_DAY_SECONDS, DEMO_STAKE, DEMO_MIN_CHARS, cause.toLowerCase()];
}

/** The page the demo writer names for a choice on a day, or "" when there is none (no "yesterday" on day 0). */
export function postUrl(choice: Choice, day: number): string {
  if (day < 0 || day >= DEMO_DAYS) return "";
  if (choice === "again" && day === 0) return "";
  const name = choice === "garden" ? `garden-${day}.html` : choice === "off" ? `off-${day}.html` : `again-${day}.html`;
  return DEMO_PREFIX + name;
}

export const isDemoStreak = (s: { writer: string; prefix: string; goal: string }, writer: string) =>
  !!writer && s.writer === writer.toLowerCase() && s.prefix === DEMO_PREFIX && s.goal === DEMO_GOAL;
