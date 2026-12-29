// News of the Day headlines (CJ guide phase): GM-written daily headlines
// from feed/logs. Deterministic GM voice over paraphrased feed summaries
// (never verbatim captions), latest feed day first, filled from recent
// days + latest News of the Week edition. Output lib/news/headlines.json
// feeds the dashboard headlines widget via refresh-widget-summary.mjs.
// Schedule contract: run daily (fabric/cron) after ig monitor ingest;
// idempotent per date. Feed itself is unchanged.
// Usage: node scripts/news-of-day.mjs [--date YYYY-MM-DD]
import { readFileSync, writeFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const feed = read("lib/instagram/feed-items.json");
const editions = read("lib/news/editions.json").editions ?? [];
const dateArg = process.argv.includes("--date") ? process.argv[process.argv.indexOf("--date") + 1] : null;

const sorted = [...feed].sort((a, b) => b.date.localeCompare(a.date) || (b.likes ?? 0) - (a.likes ?? 0));
const day = dateArg ?? sorted[0]?.date;
if (!day) throw new Error("feed is empty — nothing to headline");

// GM headline voice: terse, realm-framed, from the paraphrased summary's
// first clause. Category kicker + city/account attribution.
const KICKER = {
  politics: "POLITICS", sport: "SPORT", war: "WAR", economy: "ECONOMY",
  culture: "CULTURE", announcement: "ANNOUNCEMENT", diplomacy: "DIPLOMACY",
  building: "BUILDING", research: "RESEARCH", crime: "CRIME",
};
function headline(item) {
  const first = item.summary.split(/(?<=[.!?])\s/)[0].replace(/\.$/, "");
  const trimmed = first.length > 110 ? `${first.slice(0, 107).trimEnd()}…` : first;
  return `${KICKER[item.category] ?? "REALM"}: ${trimmed}`;
}

const todays = sorted.filter((f) => f.date === day);
const recent = sorted.filter((f) => f.date < day).slice(0, Math.max(0, 8 - todays.length));
const items = [...todays, ...recent].slice(0, 8).map((f) => ({
  headline: headline(f),
  account: f.account,
  author: f.author ?? f.account,
  date: f.date,
  sy: f.sy,
  category: f.category,
  url: f.url,
  sameDay: f.date === day,
}));

const sy = items[0]?.sy ?? null;
const out = {
  generatedBy: "scripts/news-of-day.mjs (GM-written, deterministic voice over paraphrased feed/log summaries)",
  schedule: "daily, after Instagram monitor ingest; idempotent per date",
  date: day,
  sy,
  title: `News of the Day — ${day}${sy != null ? ` (SY${Math.round(sy)})` : ""}`,
  quiet: todays.length === 0,
  note: todays.length === 0
    ? "Quiet day in the feed; headlines filled from the most recent recorded days. The feed itself is unchanged."
    : "Headlines only — full record stays in the feed. Secret actions never headline.",
  weekEdition: editions[0] ? { id: editions[0].id, title: editions[0].title } : null,
  headlines: items,
};
writeFileSync("lib/news/headlines.json", JSON.stringify(out, null, 1) + "\n");
console.log("news-of-day:", out.title, "-", items.length, "headlines,", todays.length, "same-day");
