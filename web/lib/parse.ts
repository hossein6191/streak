// The contract's views answer JSON strings. These turn them into typed rows, forgivingly: a missing field
// becomes its empty value, never an exception, and an address is always lowercase.

export type Outcome = "kept" | "not_kept" | "unclear" | "repeat";
export type DayStatus = "open" | "pending" | "kept" | "missed";

export type Streak = {
  id: string;
  writer: string;
  cause: string;
  goal: string;
  prefix: string;
  days: number;
  daySeconds: number;
  stake: string;
  minChars: number;
  startedAt: number;
  endsAt: number;
  today: number;
  held: string;
  kept: number;
  missed: number;
  status: "running" | "done";
  now: number;
};

export type Day = { day: number; status: DayStatus; tries: number; reading: string; startsAt: number; endsAt: number };

export type Reading = {
  id: string;
  streak: string;
  day: number;
  url: string;
  fp: string;
  mask: string;
  outcome: Outcome;
  at: number;
  appealEnd: number;
  state: "pending" | "settled";
  mayAppeal: string;
  appellant: string;
  reason: string;
  stake: string;
  appealMask: string;
  appealOutcome: string;
  appealResult: "upheld" | "overturned" | "";
  stakeTo: string;
  final: string;
  settledBy: string;
  settledAt: number;
};

export type Paged<T> = { total: number; offset: number; rows: T[]; now: number };

export type Stats = {
  streaks: number;
  readings: number;
  kept: number;
  missed: number;
  notKept: number;
  unclear: number;
  repeats: number;
  appeals: number;
  overturned: number;
  held: string;
  toCauses: string;
  returned: string;
};

type Row = Record<string, unknown>;

export function asRow(raw: unknown): Row {
  if (typeof raw === "string") {
    try {
      const v = JSON.parse(raw);
      return v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : {};
    } catch {
      return {};
    }
  }
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Row) : {};
}

export const str = (v: unknown, fallback = ""): string => (v === undefined || v === null ? fallback : String(v));
export const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const atto = (v: unknown) => (/^\d+$/.test(str(v)) ? str(v) : "0");
const low = (v: unknown) => str(v).toLowerCase();
const OUTCOMES: Outcome[] = ["kept", "not_kept", "unclear", "repeat"];
const DAYS: DayStatus[] = ["open", "pending", "kept", "missed"];
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(str(v) as T) ? (str(v) as T) : fallback);

export function mapStreak(raw: unknown): Streak | null {
  const r = asRow(raw);
  if (!r.streak || r.error) return null;
  return {
    id: str(r.streak),
    writer: low(r.writer),
    cause: low(r.cause),
    goal: str(r.goal),
    prefix: str(r.posts_prefix),
    days: num(r.days),
    daySeconds: num(r.day_seconds),
    stake: atto(r.stake),
    minChars: num(r.min_chars),
    startedAt: num(r.started_at),
    endsAt: num(r.ends_at),
    today: r.today === undefined ? -1 : num(r.today),
    held: atto(r.held),
    kept: num(r.kept),
    missed: num(r.missed),
    status: str(r.status) === "done" ? "done" : "running",
    now: num(r.now),
  };
}

export function mapDay(raw: unknown): Day | null {
  const r = asRow(raw);
  if (r.day === undefined) return null;
  return { day: num(r.day), status: oneOf(r.status, DAYS, "open"), tries: num(r.tries), reading: str(r.reading), startsAt: num(r.starts_at), endsAt: num(r.ends_at) };
}

export function mapReading(raw: unknown): Reading | null {
  const r = asRow(raw);
  if (!r.reading || r.error) return null;
  const result = str(r.appeal_result);
  return {
    id: str(r.reading),
    streak: str(r.streak),
    day: num(r.day),
    url: str(r.url),
    fp: str(r.fp),
    mask: str(r.mask),
    outcome: oneOf(r.outcome, OUTCOMES, "unclear"),
    at: num(r.at),
    appealEnd: num(r.appeal_end),
    state: str(r.state) === "pending" ? "pending" : "settled",
    mayAppeal: str(r.may_appeal),
    appellant: low(r.appellant),
    reason: str(r.reason),
    stake: atto(r.stake),
    appealMask: str(r.appeal_mask),
    appealOutcome: str(r.appeal_outcome),
    appealResult: result === "upheld" || result === "overturned" ? result : "",
    stakeTo: low(r.stake_to),
    final: str(r.final),
    settledBy: str(r.settled_by),
    settledAt: num(r.settled_at),
  };
}

export function mapPage<T>(raw: unknown, map: (row: unknown) => T | null): Paged<T> {
  const r = asRow(raw);
  const rows = Array.isArray(r.rows) ? (r.rows.map(map).filter(Boolean) as T[]) : [];
  return { total: num(r.total), offset: num(r.offset), rows, now: num(r.now) };
}

export function mapStats(raw: unknown): Stats {
  const r = asRow(raw);
  return {
    streaks: num(r.streaks),
    readings: num(r.readings),
    kept: num(r.kept),
    missed: num(r.missed),
    notKept: num(r.not_kept),
    unclear: num(r.unclear),
    repeats: num(r.repeats),
    appeals: num(r.appeals),
    overturned: num(r.overturned),
    held: atto(r.held),
    toCauses: atto(r.to_causes),
    returned: atto(r.returned),
  };
}

export const mapCredit = (raw: unknown): string => atto(asRow(raw).credit);

/** "MS" → goal and substance letters, or null when the mask is not two known letters. */
export function readMask(mask: string): { goal: "M" | "N" | "U"; substance: "S" | "F" | "U" } | null {
  const m = String(mask || "");
  if (m.length !== 2 || !"MNU".includes(m[0]) || !"SFU".includes(m[1])) return null;
  return { goal: m[0] as "M" | "N" | "U", substance: m[1] as "S" | "F" | "U" };
}
