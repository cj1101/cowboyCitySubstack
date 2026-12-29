import config from "./realm-time.json";

/**
 * Canonical realm clock (CJ, 2026-12-29): SY415.0 is exactly
 * 2026-12-28 00:00 America/Los_Angeles (2026-12-28T08:00:00Z), and
 * 33 human days = 1 Settlement Year on every surface (feed, timeline,
 * headlines, map, play shell, CLI). Constants live in realm-time.json so
 * the Node scripts (scripts/realm-time.mjs) share the same source.
 * Example: 2026-12-28 23:12 PT = SY415.03 (23.2h / 33d ≈ 0.0293).
 * Date-only strings mean midnight PT that day; naive datetimes are PT
 * wall time; ISO strings with an offset/Z are absolute instants.
 * Historical timeline syYear values are canon placements, not recomputed
 * from real dates — only real-date-derived SY uses this function.
 */
export const REALM_TIME = config;
export const SY_ANCHOR_MS = Date.parse(config.anchorIso);
export const HUMAN_DAYS_PER_SY = config.humanDaysPerRealmYear;

function ptOffsetMs(ms: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: config.timeZone, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(ms));
  const p: Record<string, number> = {};
  for (const part of parts) if (part.type !== "literal") p[part.type] = Number(part.value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ms;
}

/** Milliseconds for a PT wall-clock time given as UTC-style components. */
function ptWallMs(y: number, mo: number, d: number, h = 0, mi = 0, s = 0): number {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  return guess - ptOffsetMs(guess);
}

export function instantMs(input: string | number | Date): number {
  if (input instanceof Date) return input.getTime();
  if (typeof input === "number") return input;
  const dateOnly = input.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) return ptWallMs(+dateOnly[1], +dateOnly[2], +dateOnly[3]);
  const naive = input.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (naive) return ptWallMs(+naive[1], +naive[2], +naive[3], +naive[4], +naive[5], +(naive[6] ?? 0));
  return Date.parse(input);
}

/** Exact (unrounded) Settlement Year for an instant/date. */
export function settlementYearAt(input: string | number | Date): number {
  return config.anchorSy + (instantMs(input) - SY_ANCHOR_MS) / (HUMAN_DAYS_PER_SY * 86400000);
}

/** Stored/display SY: 2 decimals everywhere (e.g. 415.03). */
export function roundSY(sy: number): number {
  return Math.round(sy * 100) / 100;
}

export function settlementYear(input: string | number | Date): number {
  return roundSY(settlementYearAt(input));
}

export function currentSY(now: Date = new Date()): number {
  return settlementYearAt(now);
}
