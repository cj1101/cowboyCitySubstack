#!/usr/bin/env node
/**
 * News of the Week generator (Phase 2c).
 * Builds one weekly journal edition from feed/actions/timeline/building
 * deltas and writes lib/news/editions.json (static archive consumed by
 * /news). Also emits an approval-queue payload for posting the edition
 * under @real_cascadia — posting NEVER happens here; CJ approves in the
 * existing igApprovalQueue pattern (see sim-build/NEWS-OF-THE-WEEK.md).
 * Usage: node scripts/news-of-week.mjs [--end YYYY-MM-DD] [--dry-run]
 * Window: 7 human days ending --end (default: latest feed date).
 * Deterministic, paraphrase-only: headlines derive from stored summaries.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { settlementYear } from "./realm-time.mjs";
const args = process.argv.slice(2);
const dry = args.includes("--dry-run");
const endArg = args.includes("--end") ? args[args.indexOf("--end") + 1] : null;
const feed = JSON.parse(readFileSync("lib/instagram/feed-items.json", "utf8"));
const buildings = JSON.parse(readFileSync("lib/world/buildings.json", "utf8"));
const end = endArg ?? feed.map((f) => f.date).sort().at(-1);
const startMs = Date.parse(end) - 6 * 86400000;
const inWindow = feed.filter((f) => Date.parse(f.date) >= startMs && Date.parse(f.date) <= Date.parse(end))
  .sort((a, b) => b.date.localeCompare(a.date));
const byCat = {};
for (const f of inWindow) (byCat[f.category] ??= []).push(f);
const sy = inWindow[0]?.sy ?? settlementYear(end);
const edition = {
  id: `news-${end}`, weekEnding: end, sy: Math.floor(sy),
  title: `News of the Week — week ending ${end} (SY${Math.floor(sy)})`,
  generatedBy: "scripts/news-of-week.mjs",
  sections: Object.entries(byCat).map(([category, items]) => ({
    category, items: items.map((f) => ({ account: f.account, date: f.date, sy: f.sy, summary: f.summary, url: f.url })),
  })),
  registry: { buildings: buildings.buildings?.length ?? buildings.length ?? null, note: "Registry deltas append here once world-scan diffs land." },
  quietWeek: inWindow.length === 0,
  captionDraft: inWindow.length
    ? `News of the Week (SY${Math.floor(sy)}): ${inWindow.length} dispatches from across the realm. Full journal in the app.`
    : `News of the Week (SY${Math.floor(sy)}): a quiet week in the realm. Full journal in the app.`,
  approvalPayload: { kind: "post", fromAccount: "real_cascadia", toAccount: "", mediaUrl: "",
    proposedBy: "news-of-week", context: `news-${end}`, status: "pending" },
};
const path = "lib/news/editions.json";
const archive = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { editions: [] };
archive.editions = [edition, ...archive.editions.filter((e) => e.id !== edition.id)];
if (dry) console.log(JSON.stringify(edition, null, 1));
else { writeFileSync(path, JSON.stringify(archive, null, 1)); console.log(`wrote ${edition.id}: ${inWindow.length} items, ${archive.editions.length} editions archived`); }
