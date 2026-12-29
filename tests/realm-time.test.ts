/**
 * Canonical realm clock — one anchor on every surface.
 * Run: npx tsx tests/realm-time.test.ts
 */
import assert from "node:assert/strict";
import { settlementYear, settlementYearAt, currentSY } from "../lib/realm-time";
import { settlementYear as feedSY } from "../lib/instagram/types";

// SY415.0 = 2026-12-28 00:00 PT; 33 human days = 1 SY.
assert.equal(settlementYear("2026-12-28"), 415);
assert.equal(settlementYear("2026-12-28 23:12:10"), 415.03);
assert.equal(settlementYear("2026-12-19"), 414.73);
assert.equal(settlementYear("2027-01-30"), 416);
assert.equal(feedSY("2026-12-28 23:12:10"), 415.03);
assert.equal(currentSY(new Date("2026-12-28T08:00:00Z")), 415);
assert.ok(Math.abs(settlementYearAt("2026-12-28T08:00:00Z") - 415) < 1e-9);
console.log("realm-time: ok");
