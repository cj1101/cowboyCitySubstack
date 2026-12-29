// Cowboy City sim CLI (Phase E) — interact with all sim functions
// from a terminal. Read paths run on committed static data (no
// credentials, no network, free-tier friendly); --live adds Firestore
// reads (igFeedItems / sim_actions / igApprovalQueue) via the Admin
// SDK with the exact credential pattern of scripts/ig-ingest.mjs
// (FIRESTORE_EMULATOR_HOST, else FIREBASE_SERVICE_ACCOUNT_PATH, else
// FIREBASE_PROJECT_ID/FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY,
// from env or .env.local). Writes are DRY-RUN ONLY: submitting an
// action validates + prints the exact GM-queue payload; real
// submission goes through the app prompt shell (/play) so ownership
// and rules fences apply. Actions are unlimited; the sandbox endless.
//
// Usage:
//   node scripts/sim-cli.mjs feed list [--limit N] [--account X] [--live]
//   node scripts/sim-cli.mjs actions list [--category X] [--live]
//   node scripts/sim-cli.mjs actions registry [--category X] [--search "..."]
//   node scripts/sim-cli.mjs headlines
//   node scripts/sim-cli.mjs actions submit --city <id> --text "..."
//        [--secret] [--uid X] --dry-run
//   node scripts/sim-cli.mjs cities [--format csv|json]
//   node scripts/sim-cli.mjs stats [--city <id>] [--format csv|json]
//   node scripts/sim-cli.mjs approvals list [--live]
//   node scripts/sim-cli.mjs export <dataset|all> [--format csv|json] [--out dir]
//   node scripts/sim-cli.mjs world
//   node scripts/sim-cli.mjs buildings list [--city <id>] [--type <t>]
//        [--status standing|ruined|planned] [--search "..."] [--format csv|json]
//   node scripts/sim-cli.mjs buildings overlay [--format csv|json]
//   node scripts/sim-cli.mjs movement [cities|tourists|migration|commuting|
//        corridors|locations] [--city <id>] [--format csv|json]
//        (modeled flows, confidence-flagged; fog cities null — see /movement)
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { datasets, render } from "./sim-data.mjs";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback = null) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback;
};
const [cmd, sub] = args.filter((a) => !a.startsWith("--"));
const print = (rows) => process.stdout.write(render(rows, opt("format", "json")));

function loadEnvLocal() {
  const envPath = resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const key = t.slice(0, t.indexOf("=")).trim();
    let value = t.slice(t.indexOf("=") + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
      value = value.slice(1, -1);
    if (!process.env[key]) process.env[key] = value;
  }
}

// Same credential resolution as scripts/ig-ingest.mjs getDb().
async function getDb() {
  loadEnvLocal();
  const { cert, getApps, initializeApp } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  if (getApps().length === 0) {
    if (process.env.FIRESTORE_EMULATOR_HOST) initializeApp({ projectId: "cowboycityrealm" });
    else if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
      initializeApp({ credential: cert(JSON.parse(readFileSync(resolve(process.cwd(), process.env.FIREBASE_SERVICE_ACCOUNT_PATH), "utf8"))) });
    else if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY)
      initializeApp({ credential: cert({ projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n") }) });
    else throw new Error("Missing Firebase Admin credentials for --live. Set FIRESTORE_EMULATOR_HOST, FIREBASE_SERVICE_ACCOUNT_PATH, or FIREBASE_PROJECT_ID/FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY (same as scripts/ig-ingest.mjs).");
  }
  return getFirestore();
}

async function liveList(collection, limitN) {
  const db = await getDb();
  const snap = await db.collection(collection).limit(limitN).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

const limitN = Math.max(1, Number(opt("limit", "20")) || 20);

if (cmd === "feed" && sub === "list") {
  let rows = flag("live") ? await liveList("igFeedItems", limitN) : datasets.feed();
  const account = opt("account");
  if (account) rows = rows.filter((r) => r.account === account.replace(/^@/, ""));
  print(rows.slice(0, limitN));
} else if (cmd === "actions" && sub === "list") {
  if (flag("live")) print(await liveList("sim_actions", limitN));
  else {
    let rows = datasets["actions-schema"]();
    const category = opt("category");
    if (category) rows = rows.filter((r) => r.category.toLowerCase().includes(category.toLowerCase()));
    print(rows);
  }
} else if (cmd === "actions" && sub === "registry") {
  let rows = datasets["actions-registry"]();
  const category = opt("category"), search = opt("search");
  if (category) rows = rows.filter((r) => r.category.toLowerCase().includes(category.toLowerCase()));
  if (search) rows = rows.filter((r) => JSON.stringify(r).toLowerCase().includes(search.toLowerCase()));
  print(rows);
} else if (cmd === "headlines") print(datasets.headlines());
else if (cmd === "actions" && sub === "submit") {
  const cityId = opt("city"), text = opt("text");
  if (!flag("dry-run")) {
    console.error("Writes are dry-run only in the CLI. Re-run with --dry-run to validate + preview the GM-queue payload; submit for real in the app prompt shell (/play) so ownership/rules apply.");
    process.exit(1);
  }
  const problems = [];
  if (!text) problems.push('missing --text "..."');
  const city = datasets.cities().find((c) => c.id === cityId);
  if (cityId && !city) problems.push(`unknown city "${cityId}" (see: sim-cli cities)`);
  if (problems.length) { console.error(JSON.stringify({ dryRun: true, problems })); process.exit(1); }
  const sy = Math.round((415 + (Date.now() - Date.UTC(2026, 11, 28)) / (33 * 86400000)) * 100) / 100;
  console.log(JSON.stringify({
    dryRun: true, wouldSubmit: {
      actorUid: opt("uid", "(your app uid)"), cityId: cityId ?? null,
      cityName: city?.name ?? null, founding: !cityId, text,
      visibility: flag("secret") ? "secret" : "public",
      feedEligible: !flag("secret"), channel: "cli-dry-run",
      statsBasis: "reported-only", gmStatus: "pending-gm", sySubmitted: sy,
      clientNonce: "(generated at real submit)",
    },
    note: "Unlimited actions; time-sensitive planning is the only gate. Secret actions never reach the feed.",
  }, null, 1));
} else if (cmd === "cities") print(datasets.cities());
else if (cmd === "stats") {
  let rows = datasets.stats();
  const city = opt("city");
  if (city) rows = rows.filter((r) => r.cityId === city);
  print(rows);
} else if (cmd === "approvals" && sub === "list") {
  if (flag("live")) print(await liveList("igApprovalQueue", limitN));
  else console.log(JSON.stringify({ approvals: [], note: "Approval queue is live-only (Firestore igApprovalQueue, sheriff-gated). Re-run with --live and Admin credentials (ig-ingest pattern), or review on /sheriff." }, null, 1));
} else if (cmd === "export") {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, ["scripts/sim-export.mjs", ...args.slice(1)], { stdio: "inherit" });
} else if (cmd === "buildings" && sub === "list") {
  let rows = datasets.buildings();
  const city = opt("city"), type = opt("type"), status = opt("status"), search = opt("search");
  if (city) rows = rows.filter((r) => r.cityId === city);
  if (type) rows = rows.filter((r) => r.type === type);
  if (status) rows = rows.filter((r) => r.status === status);
  if (search) rows = rows.filter((r) => `${r.name} ${r.purpose} ${r.signs} ${r.city}`.toLowerCase().includes(search.toLowerCase()));
  print(rows);
} else if (cmd === "buildings" && sub === "overlay") print(datasets["building-overlay"]());
else if (cmd === "movement") {
  const views = {
    cities: "movement-cities", tourists: "tourist-flows",
    migration: "migration-flows", commuting: "commuting-matrix",
    corridors: "movement-corridors", locations: "institution-locations",
    shadow: "shadow-sectors", crime: "crime-corruption",
  };
  const view = sub ?? "cities";
  if (!views[view]) {
    console.error(`movement view must be one of: ${Object.keys(views).join(" ")}`);
    process.exit(1);
  }
  let rows = datasets[views[view]]();
  const city = opt("city");
  if (city) rows = rows.filter((r) =>
    [r.cityId, r.originCityId, r.destinationCityId, r.residenceCityId, r.workCityId, r.cityAId, r.cityBId]
      .includes(city));
  print(rows);
} else if (cmd === "world") {
  const w = JSON.parse(readFileSync(resolve(process.cwd(), "lib/world/world-state.json"), "utf8"));
  console.log(JSON.stringify({ syNow: w.syNow, realmGdpRubarsKnown: w.realmGdpRubarsKnown, cities: w.cities.length, rules: w.rules, tech: w.tech, bluemap: w.bluemap }, null, 1));
} else {
  console.error("Usage: sim-cli <feed list|actions list|actions registry|headlines|actions submit --dry-run|cities|stats|approvals list|export|world|buildings list|buildings overlay|movement [cities|tourists|migration|commuting|corridors|locations|shadow|crime]> [--live] [--format csv|json] [--limit N] [--city <id>]");
  process.exit(1);
}
