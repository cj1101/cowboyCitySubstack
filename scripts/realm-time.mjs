// Canonical realm clock for Node scripts — constants shared with the app
// via lib/realm-time.json (see lib/realm-time.ts for the full contract):
// SY415.0 = 2026-12-28 00:00 America/Los_Angeles, 33 human days = 1 SY.
// 2026-12-28 23:12 PT = SY415.03. Date-only = midnight PT; naive
// datetimes are PT wall time; offset/Z ISO strings are absolute.
import { readFileSync } from "node:fs";

export const REALM_TIME = JSON.parse(
  readFileSync(new URL("../lib/realm-time.json", import.meta.url), "utf8"),
);
export const SY_ANCHOR_MS = Date.parse(REALM_TIME.anchorIso);

function ptOffsetMs(ms) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: REALM_TIME.timeZone, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(ms));
  const p = {};
  for (const part of parts) if (part.type !== "literal") p[part.type] = Number(part.value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ms;
}

function ptWallMs(y, mo, d, h = 0, mi = 0, s = 0) {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  return guess - ptOffsetMs(guess);
}

export function instantMs(input) {
  if (input instanceof Date) return input.getTime();
  if (typeof input === "number") return input;
  const dateOnly = String(input).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) return ptWallMs(+dateOnly[1], +dateOnly[2], +dateOnly[3]);
  const naive = String(input).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (naive) return ptWallMs(+naive[1], +naive[2], +naive[3], +naive[4], +naive[5], +(naive[6] ?? 0));
  return Date.parse(input);
}

export function settlementYearAt(input) {
  return REALM_TIME.anchorSy +
    (instantMs(input) - SY_ANCHOR_MS) / (REALM_TIME.humanDaysPerRealmYear * 86400000);
}

export function roundSY(sy) {
  return Math.round(sy * 100) / 100;
}

/** Stored/display SY: 2 decimals everywhere (e.g. 415.03). */
export function settlementYear(input) {
  return roundSY(settlementYearAt(input));
}

export function currentSY(now = new Date()) {
  return settlementYearAt(now);
}
