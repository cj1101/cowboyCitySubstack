// Idempotent Instagram feed ingestion (sim build Phase A, receiving side).
//
// The deployed site deliberately holds no service-account key (DEPLOY.md)
// and has no API routes, so the monitor's receiving side is this script:
// it writes new posts to Firestore `igFeedItems/{postId}` with the Admin
// SDK, and the /instagram page merges them over the embedded backfill.
// Full runbook + payload contract: ~/workspace/cowboy-city/sim-build/MONITOR.md
//
// Usage:
//   node scripts/ig-ingest.mjs items.json [--dry-run] [--update]
//   cat items.json | node scripts/ig-ingest.mjs - [--dry-run] [--update]
//
// Input: a JSON array (or {"items": [...]}) of:
//   { id|post_id, account|username, author?, date|created_at (YYYY-MM-DD…),
//     media|media_type?, url, summary?, caption?, category?, likes?, comments? }
// `summary` must be a paraphrase. If absent, a <=90-char snippet of
// `caption`'s first line is stored with a "[summary pending]" marker.
//
// Idempotency: the doc id is the dedupe key (Instagram post id, else URL
// shortcode). Existing docs are skipped untouched unless --update is
// given (refreshes likes/comments/summary/category, keeps ingestedAt).
// Re-running the same payload is always safe.
//
// Credentials follow the existing script patterns: FIRESTORE_EMULATOR_HOST
// for the emulator (scripts/sim-admin.ts), else FIREBASE_SERVICE_ACCOUNT_PATH
// or FIREBASE_PROJECT_ID/FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY
// (scripts/migrate-legacy-data.ts), read from the environment or .env.local.
// --dry-run validates and prints the plan without credentials or writes.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const update = args.includes("--update");
const inputPath = args.find((a) => !a.startsWith("--")) ?? "-";

// Settlement Year — keep in sync with lib/instagram/types.ts and
// scripts/refresh-ig-feed.mjs: 33 human days = 1 realm year,
// 2026-12-19 (latest backfilled post) = SY 415.0.
function settlementYear(dateStr) {
  const days = (Date.parse("2026-12-19T00:00:00Z") - Date.parse(`${dateStr}T00:00:00Z`)) / 86400000;
  return Math.round((415 - days / 33) * 10) / 10;
}

function shortcode(url) {
  return url?.match(/instagram\.com\/(?:p|reels?)\/([^/]+)/)?.[1] ?? null;
}

// Keyword category tag — keep in sync with scripts/refresh-ig-feed.mjs.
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

function normalize(raw) {
  const url = String(raw.url ?? "");
  const id = String(raw.id ?? raw.post_id ?? shortcode(url) ?? "");
  const account = String(raw.account ?? raw.username ?? "").replace(/^@/, "").trim();
  const date = String(raw.date ?? raw.created_at ?? "").slice(0, 10);
  const summary = String(raw.summary ?? "").trim() || fallbackSummary(raw.caption);
  const problems = [];
  if (!id) problems.push("missing id/post_id and no shortcode in url");
  if (!account) problems.push("missing account/username");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)))
    problems.push(`bad date "${date}"`);
  if (!/^https:\/\/(www\.)?instagram\.com\//.test(url)) problems.push(`bad url "${url}"`);
  if (summary.length > 1000) problems.push("summary over 1000 chars (paraphrase, do not paste captions)");
  if (problems.length) return { problems, id: id || "(unknown)" };
  return {
    problems,
    item: {
      id,
      account,
      author: String(raw.author ?? raw.author_name ?? ""),
      date,
      sy: settlementYear(date),
      media: String(raw.media ?? raw.media_type ?? "image"),
      url,
      summary,
      category: String(raw.category ?? "") || categorize(summary),
      likes: Number(raw.likes ?? 0) || 0,
      comments: Number(raw.comments ?? 0) || 0,
      source: "live",
    },
  };
}

function loadEnvLocal() {
  const envPath = resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    )
      value = value.slice(1, -1);
    if (!process.env[key]) process.env[key] = value;
  }
}

async function getDb() {
  loadEnvLocal();
  const { cert, getApps, initializeApp } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  if (getApps().length === 0) {
    if (process.env.FIRESTORE_EMULATOR_HOST) {
      initializeApp({ projectId: "cowboycityrealm" });
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH) {
      const account = JSON.parse(
        readFileSync(resolve(process.cwd(), process.env.FIREBASE_SERVICE_ACCOUNT_PATH), "utf8")
      );
      initializeApp({ credential: cert(account) });
    } else if (
      process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
    ) {
      initializeApp({
        credential: cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
        }),
      });
    } else {
      throw new Error(
        "Missing Firebase Admin credentials. Set FIRESTORE_EMULATOR_HOST, " +
          "FIREBASE_SERVICE_ACCOUNT_PATH, or FIREBASE_PROJECT_ID/FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY."
      );
    }
  }
  return getFirestore();
}

const rawText =
  inputPath === "-" ? readFileSync(0, "utf8") : readFileSync(resolve(process.cwd(), inputPath), "utf8");
const parsed = JSON.parse(rawText);
const raws = Array.isArray(parsed) ? parsed : parsed.items;
if (!Array.isArray(raws)) {
  console.error("Input must be a JSON array or {\"items\": [...]}.");
  process.exit(1);
}

const seen = new Set();
const items = [];
const rejected = [];
for (const raw of raws) {
  const { item, problems, id } = normalize(raw ?? {});
  if (problems.length) {
    rejected.push({ id, problems });
    continue;
  }
  if (seen.has(item.id)) continue; // dedupe within the payload too
  seen.add(item.id);
  items.push(item);
}

if (dryRun) {
  console.log(JSON.stringify({ dryRun: true, wouldIngest: items, rejected }, null, 1));
  process.exit(rejected.length ? 1 : 0);
}

const db = await getDb();
const { FieldValue } = await import("firebase-admin/firestore");
let created = 0;
let skipped = 0;
let updated = 0;
for (const item of items) {
  const ref = db.collection("igFeedItems").doc(item.id);
  const existing = await ref.get();
  if (!existing.exists) {
    await ref.set({ ...item, ingestedAt: FieldValue.serverTimestamp() });
    created++;
  } else if (update) {
    const fields = { ...item };
    delete fields.id;
    await ref.set(
      { ...fields, ingestedAt: existing.data().ingestedAt ?? FieldValue.serverTimestamp() },
      { merge: true }
    );
    updated++;
  } else {
    skipped++;
  }
}
console.log(JSON.stringify({ created, skipped, updated, rejected }));
process.exit(rejected.length ? 1 : 0);
