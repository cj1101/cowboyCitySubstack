// Regenerates lib/instagram/feed-items.json (the embedded Instagram
// backfill) from the instagram-summary working archive:
//   posts_raw.json  — raw post metadata (dict with a 'posts' list)
//   sections/*.md   — per-account summaries whose chronological timeline
//                     lines carry a paraphrase + post link per post
// Run after the archive changes:
//   node scripts/refresh-ig-feed.mjs [archiveDir]
// Default archiveDir: ~/workspace/cowboy-city/instagram-summary
//
// Captions are never copied wholesale. Each item's summary is the
// paraphrase from sections/*.md, matched by Instagram shortcode. A post
// with no section line falls back to a <=90-char title-like snippet of
// its caption's first line plus a "[summary pending]" marker.
//
// Settlement Year: 33 human days = 1 realm year. Anchor: the latest
// archived post, 2026-12-19, is SY 415.0, so
//   sy = 415 - (days between the post date and 2026-12-19) / 33
// stored rounded to 1 decimal; the UI displays floor(sy) as the year.
// New posts ingested later (scripts/ig-ingest.mjs) use the same formula
// and anchor, so SY keeps advancing past 415 as real time passes.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const src = process.argv[2] ?? join(homedir(), "workspace/cowboy-city/instagram-summary");
const ANCHOR_DATE = "2026-12-19";
const ANCHOR_SY = 415;
const DAYS_PER_SY = 33;

export function settlementYear(dateStr) {
  const days = (Date.parse(`${ANCHOR_DATE}T00:00:00Z`) - Date.parse(`${dateStr}T00:00:00Z`)) / 86400000;
  return Math.round((ANCHOR_SY - days / DAYS_PER_SY) * 10) / 10;
}

function shortcode(url) {
  return url?.match(/instagram\.com\/(?:p|reels?)\/([^/]+)/)?.[1] ?? null;
}

// Keyword category tag, derived from the paraphrase (never the caption).
// First match wins; order is deliberate (a war post about a stadium is war).
const CATEGORIES = [
  ["sport", /\b(RFL|Super Block|playoffs?|standings|football|Cascade game|tournament|championship|week \d+|matchup|season \d+)\b/i],
  ["war", /\b(war|invasion|missiles?|attack|battle|conflict|riots?|protests?|blockade|siege|military|army|weapons?|bombing|casualties)\b/i],
  ["diplomacy", /\b(treaty|alliance|United Realms|summit|diplomat\w*|embassy|pact|NETO|board seat|refugees?|sanctions?)\b/i],
  ["economy", /\b(currency|Rubar|Kelmarks?|trade|bank|GDP|budget|markets?|econom\w+|reserve|investment)\b/i],
  ["politics", /\b(elections?|mayor|senate|government|president|vote|voting|party|decree|corruption|expelled|convicted)\b/i],
  ["science", /\b(scientists?|UAP|portal|laborator\w+|discovery|experiments?|space|mission to|research)\b/i],
  ["construction", /\b(built|construction|opens?|opening|buildings?|station|rail\w*|metro|bridge|stadium|facility|infrastructure|airport|harbou?r)\b/i],
  ["culture", /\b(festival|museum|music|celebrat\w+|holiday|Christmas|concert|film|art|brewery|restaurant)\b/i],
];
function categorize(summary) {
  for (const [name, re] of CATEGORIES) if (re.test(summary)) return name;
  return "announcement";
}

function fallbackSummary(caption) {
  const firstLine = (caption ?? "").split("\n").map((s) => s.trim()).find(Boolean) ?? "";
  if (!firstLine) return "No caption archived. [summary pending]";
  const snippet = firstLine.length > 90 ? `${firstLine.slice(0, 87).trimEnd()}…` : firstLine;
  return `${snippet} [summary pending]`;
}

// Paraphrases keyed by shortcode, from the section timeline lines:
//   - **YYYY-MM-DD** · @account · <paraphrase> ([post](<url>)) (N likes…)
const paraphrases = new Map();
for (const file of readdirSync(join(src, "sections")).filter((f) => f.endsWith(".md")).sort()) {
  const text = readFileSync(join(src, "sections", file), "utf8");
  for (const line of text.split("\n")) {
    const m = line.match(/^- \*\*\d{4}-\d{2}-\d{2}\*\* · @[\w.]+ · (.*) \(\[post\]\((https:\/\/[^)]+)\)\)/);
    if (!m) continue;
    const code = shortcode(m[2]);
    if (code && !paraphrases.has(code)) paraphrases.set(code, m[1].trim());
  }
}

const archive = JSON.parse(readFileSync(join(src, "posts_raw.json"), "utf8"));
const posts = archive.posts ?? archive;

const seen = new Set();
let pending = 0;
const out = [];
for (const p of posts) {
  const id = String(p.post_id ?? shortcode(p.url) ?? "");
  if (!id || seen.has(id)) continue; // dedupe key: post id (shortcode fallback)
  seen.add(id);
  const date = String(p.created_at ?? "").slice(0, 10);
  const summary = paraphrases.get(shortcode(p.url)) ?? (pending++, fallbackSummary(p.post_caption));
  out.push({
    id,
    account: p.username ?? "",
    author: p.author_name ?? "",
    date,
    sy: settlementYear(date),
    media: p.media_type ?? "image",
    url: p.url ?? "",
    summary,
    category: categorize(summary),
    likes: p.likes ?? 0,
    comments: p.comments ?? 0,
  });
}
out.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

mkdirSync("lib/instagram", { recursive: true });
writeFileSync("lib/instagram/feed-items.json", JSON.stringify(out, null, 1) + "\n");
const accounts = [...new Set(out.map((i) => i.account))];
console.log(
  `Wrote ${out.length} items (${accounts.length} accounts: ${accounts.join(", ")}); ` +
    `${pending} without a section paraphrase (snippet fallback). ` +
    `Range ${out[out.length - 1]?.date} (SY ${out[out.length - 1]?.sy}) → ${out[0]?.date} (SY ${out[0]?.sy}).`
);
