// Refresh static world/city state (sim build Phase D).
//
// Generates lib/world/world-state.json + lib/world/actions-schema.json
// from data already in the repo: the master timeline, the Instagram
// backfill, and the /guide action catalog, plus the curated seed below
// (GDP snapshot ~SY395 and evidenced city facts from the master
// chronology, ~/workspace/cowboy-city/timeline-visual/).
//
// Honesty rules (GM-DESIGN §10 anti-invention):
// - Every stat carries { value, visibility, source, confidence }.
//   visibility: public | reported | private | fog.
//   Fog of war: players see reported stats; the GM adjudicates from
//   true state. Private/fog exacts are null here — bands only.
// - Unknown stays unknown (value: null). Nether City GDP is blank in
//   the source sheet and stays blank. Nothing is invented to fill a
//   cell; modeled figures are labeled modeled with their formula.
// - Population is simulated, not recorded: a modeled range from GDP
//   at an assumed 8k–25k Rubars GDP/capita, low confidence, reported.
//   The GM replaces it with adjudicated population as play establishes
//   births/migration/refugee flows (GM-DESIGN §15).
// - Treasury/revenue/debt are bands derived from GDP, never exacts.
//   Credit rating + default risk are modeled from recorded history.
// - Tech is realm-wide: one shared tech level, per-city adoption only.
// - Culture is a trait vector; compatibility is computed, not asserted.
// - NPC/unassigned cities are static: their state changes only via
//   adjudicated events, never ambient simulation drift.
// - Actions are unlimited (time-sensitive planning is the only gate);
//   the sandbox is endless — no win condition, no end date.
//
// Usage: node scripts/refresh-world-state.mjs [--check]
// --check exits 1 if the committed JSON differs from a fresh render.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { currentSY } from "./realm-time.mjs";

const root = process.cwd();
const readJson = (p) => JSON.parse(readFileSync(resolve(root, p), "utf8"));
const events = readJson("lib/timeline/master-events.json");
const feed = readJson("lib/instagram/feed-items.json");
const guideSrc = readFileSync(resolve(root, "app/guide/page.tsx"), "utf8");

const SY_NOW = Math.floor(currentSY()); // canonical realm clock: lib/realm-time.json
const GDP_AS_OF = 395; // pre-collapse snapshot in the chronology

// Curated seed: only evidenced facts. `gdp: null` = blank/unknown in
// source. culture traits are modeled readings of the recorded city
// character (low confidence): grind, communal, tradition, openness,
// militarism, leisure — each 0..1.
const CITIES = [
  { id: "cowboy-city", name: "Cowboy City", gdp: 3_700_000_000, foundedSY: -15, government: "Mayoral (East/West divide)", ruler: null, team: "Creamers / Circle C Brothers", titles: 1, region: "Original city; West (3B) grind culture, East (700M) communal-artist", ur: "Founding member; Security Council permanent", commodities: ["luxury hospitality", "tourism"], factions: ["West grind establishment", "East communal-artists", "Eastside J's"], legitimacy: "contested", stability: "strained", militaryNote: "Struck Cascadia ~SY407; ICTC charges brought SY409", culture: { grind: .9, communal: .4, tradition: .6, openness: .5, militarism: .6, leisure: .4 } },
  { id: "cascadia", name: "Cascadia", gdp: 3_300_000_000, foundedSY: 3, government: "Presidency (post-Genevieve reconstruction)", ruler: "Cassian Vance (president, confessed SY410)", team: "Cruisers (CJ City origin)", titles: 2, region: "Southeast coast; seed was CJ City, Gleam epidemic, long silence, reinvention", ur: "Founding member; Security Council permanent", commodities: ["leisure coast services", "refugee housing construction"], factions: ["Human Anchors", "Vif", "Order of the Baseline (fallen)", "reconstruction government"], legitimacy: "rebuilding", stability: "fragile", militaryNote: "Civil war SY407.5, population fell to 20%; armed neutrality precedent SY379", culture: { grind: .3, communal: .5, tradition: .4, openness: .6, militarism: .4, leisure: .9 } },
  { id: "evan-city", name: "Evan City", gdp: 1_000_000_000, foundedSY: -1, government: "Mayoral + Senate (Green Wave election SY413.3)", ruler: "Mayor Evan Stein (recorded SY400.73; current term unrecorded)", team: "Eddies", titles: 0, region: "Desert oasis; self-sustaining socialist model, vertical farms, small iron hubs", ur: "Founding member; Security Council permanent", commodities: ["desert agriculture", "iron (small hubs)", "Rubar currency issuance (SY409.61)"], factions: ["Green Wave", "Evan City Syndicate (Projects)", "Senate parties"], legitimacy: "electoral", stability: "stable", militaryNote: "Chemical attacks + refugee flood SY379; wartime alliance leader", culture: { grind: .4, communal: .9, tradition: .3, openness: .7, militarism: .4, leisure: .6 } },
  { id: "chess-city", name: "Chess City", gdp: 1_000_000_000, foundedSY: 378, government: "Mayoral (elected SY392.42)", ruler: "Mayor Marcus Devereaux (elected SY392.42; later terms unrecorded)", team: "Cavaliers", titles: 1, region: "Planned Northeast metropolis, giant-square grid, chess-piece towers", ur: "Founding member; NETO member (SY409.61)", commodities: ["computing (Checkmate)", "tech empires"], factions: ["sustainability bloc", "tech-hub bloc", "accessibility bloc", "Thorne interests"], legitimacy: "electoral", stability: "stable", militaryNote: "Destroyed Checkmate building in SY389.94 crisis — coercive capacity demonstrated", culture: { grind: .7, communal: .4, tradition: .3, openness: .6, militarism: .5, leisure: .3 } },
  { id: "turtle-shores", name: "Turtle Shores", gdp: 600_000_000, foundedSY: 2, government: "Mayoral (founded by Mayor Wesley)", ruler: null, team: "Trailblazers", titles: 1, region: "Exclusive oceanfront retreat; quietest, safest city", ur: "Founding member; Security Council permanent", commodities: ["luxury villas / retreat services", "Bay Area market + pier (planned)"], factions: [], legitimacy: "unrecorded", stability: "stable (quietest/safest per record)", militaryNote: "Sheltered refugees SY385.6; no recorded campaigns", culture: { grind: .2, communal: .3, tradition: .5, openness: .3, militarism: .2, leisure: .95 } },
  { id: "coronado-springs", name: "Coronado Springs", gdp: 500_000_000, foundedSY: 1, government: "Mayoral (succession open SY414)", ruler: "Vacant/contested — Keaton Johnson stepped down ~SY414, Raylan Cormack frontrunner", team: "Conquistadors", titles: 3, region: "Western mountain valley; agricultural, communal, tradition-bound", ur: "Founding member; Security Council permanent", commodities: ["agriculture", "merchant trade routes"], factions: ["tradition-bound council", "merchant-trader interest (Cormack)"], legitimacy: "succession-open", stability: "strained", militaryNote: "Realm War belligerent vs Evan City (SY379–387)", culture: { grind: .6, communal: .7, tradition: .9, openness: .3, militarism: .5, leisure: .3 } },
  { id: "heterostine", name: "Heterostine", gdp: 400_000_000, foundedSY: null, government: "Empire (Emperor Josh, recorded SY394.06)", ruler: "Emperor Josh (recorded SY394.06)", team: null, titles: 0, region: "H-Town Tribune is its state paper (SY394.06)", ur: "Backed Cascadia, calls Wythria illegitimate (SY400.15)", commodities: ["state press"], factions: [], legitimacy: "imperial-claim", stability: "unrecorded", militaryNote: null, culture: { grind: .6, communal: .4, tradition: .8, openness: .2, militarism: .6, leisure: .3 } },
  { id: "kelpington", name: "Kelpington", gdp: 300_000_000, foundedSY: 378.6, government: "Worker cooperative origin; later corporatized boom", ruler: null, team: "Corals", titles: 2, region: "Coastal kelp-energy cooperative planted by Evan City", ur: "Founding member; Security Council permanent", commodities: ["kelp energy", "Kelmarks currency", "kelp factory administration"], factions: ["worker-cooperative origin", "Keaton corporations", "Corals ownership interest"], legitimacy: "contested", stability: "strained (unrest SY402.27)", militaryNote: "Nationalized/seized Checkmate branch SY389.94", culture: { grind: .7, communal: .7, tradition: .3, openness: .5, militarism: .4, leisure: .4 } },
  { id: "homosrael", name: "Homosrael", gdp: 80_000_000, foundedSY: null, government: null, ruler: null, team: null, titles: 0, region: "Small state; Homossad intelligence service recorded", ur: "General Assembly lobbying SY393.97 (unanswered)", commodities: [], factions: ["Homossad"], legitimacy: "contested (orchestration/buy-offs leaked SY400.73)", stability: "unrecorded", militaryNote: "Covert-action reputation (leaked orchestration)", culture: { grind: .6, communal: .5, tradition: .6, openness: .3, militarism: .7, leisure: .3 } },
  { id: "birch-springs", name: "Birch Springs", gdp: 50_000_000, foundedSY: 379.3, government: null, ruler: null, team: "Bobcats", titles: 0, region: "Western mountain retreat, vacation haven (Evan City planners)", ur: "Founding member", commodities: ["vacation retreat services"], factions: [], legitimacy: "unrecorded", stability: "stable (beloved haven per record)", militaryNote: "Joined Evan City side SY385.6", culture: { grind: .3, communal: .6, tradition: .5, openness: .6, militarism: .2, leisure: .8 } },
  { id: "pig-kingdom", name: "Pig Kingdom (United)", gdp: 33_000_000, foundedSY: null, government: "Monarchy (King Swineheart strand, Blazemburg Years unpinned)", ruler: null, team: "Hogs", titles: 0, region: "Nether colonies origin; caste decrees in ancient strand", ur: "Founding member (United Pig Kingdom)", commodities: [], factions: ["Hoglin ruling caste (ancient)", "Pig administrative caste (ancient)"], legitimacy: "dynastic", stability: "unrecorded", militaryNote: "Ancient military extermination campaigns (SY336 strand)", culture: { grind: .6, communal: .4, tradition: .9, openness: .2, militarism: .8, leisure: .2 } },
  { id: "wythria", name: "Wythria", gdp: 12_000_000, foundedSY: null, government: null, ruler: null, team: "Archangels", titles: 0, region: "Winter Region", ur: "General Assembly lobbying SY393.97; legitimacy disputed by Heterostine", commodities: [], factions: [], legitimacy: "disputed", stability: "unrecorded", militaryNote: null, culture: { grind: .6, communal: .5, tradition: .6, openness: .4, militarism: .4, leisure: .3 } },
  { id: "smurf-village", name: "Smurf Village", gdp: 10_000_000, foundedSY: null, government: "Clan/communal (clan warfare ended SY312 treaty)", ruler: null, team: "Stingers", titles: 0, region: "Neutral ground: two Peace Treaties signed here (SY312, Realm War)", ur: "Founding member", commodities: ["Structure Block origin (SY379)", "infrastructure/wainscoting labor"], factions: ["Smurf clans"], legitimacy: "communal", stability: "fragile (organized Smurf civilization effectively ceased ~SY410 per record)", militaryNote: null, culture: { grind: .7, communal: .95, tradition: .6, openness: .5, militarism: .1, leisure: .4 } },
  { id: "nether-city", name: "Nether City", gdp: null, foundedSY: null, government: "Colonial administration origin (Pig Kingdom strand)", ruler: null, team: "Ghasts", titles: 1, region: "Nether; exists before league founding ~SY365; Blazemburg offset unpinned", ur: "Founding member; Security Council seat lobbied SY393.97", commodities: [], factions: [], legitimacy: "unrecorded", stability: "unrecorded", militaryNote: "Armed Evan City SY385.6", culture: { grind: .6, communal: .3, tradition: .7, openness: .2, militarism: .7, leisure: .2 } },
  { id: "mos-eisley", name: "Mos Eisley", gdp: null, foundedSY: 2.2, government: "None — no mayor, council, or charter (pure individualism)", ruler: null, team: "Monkeys", titles: 3, region: "Barren desert haven for rogues and free spirits", ur: "Founding member", commodities: ["smuggling / information (Cartel)", "Yeet Games arenas"], factions: ["Mos Eisley Cartel"], legitimacy: "none-by-design", stability: "volatile", militaryNote: "Cartel covert capacity; Whisper-Drive monopoly (SY390)", culture: { grind: .4, communal: .1, tradition: .2, openness: .8, militarism: .5, leisure: .7 } },
  { id: "h-town", name: "H-Town", gdp: null, foundedSY: null, government: null, ruler: null, team: "Samurais", titles: 0, region: "H-Town Tribune / Heterostine state paper link recorded; GDP unrecorded", ur: "Unrecorded", commodities: ["press"], factions: [], legitimacy: "unrecorded", stability: "unrecorded", militaryNote: "Agent implicated in SY400.79 assassination (slides)", culture: { grind: .6, communal: .4, tradition: .5, openness: .4, militarism: .5, leisure: .4 } },
];

const stat = (value, visibility, source, confidence, note) =>
  ({ value, visibility, source, confidence, ...(note ? { note } : {}) });
const unknown = (visibility, note) => stat(null, visibility, "unrecorded", "unknown", note);
const round = (n, d = 0) => Math.round(n * 10 ** d) / 10 ** d;
const realmGdp = CITIES.reduce((s, c) => s + (c.gdp ?? 0), 0);

// Credit model: rating from recorded stability/legitimacy + scale.
// Modeled, reported-only; exact debt is private/fog (band only).
function credit(c) {
  if (!c.gdp) return { rating: null, defaultRisk: "unknown" };
  let score = c.gdp >= 1e9 ? 3 : c.gdp >= 3e8 ? 2 : c.gdp >= 5e7 ? 1 : 0;
  if (/fragile|volatile/.test(c.stability + c.legitimacy)) score -= 2;
  if (/succession/.test(c.stability + c.legitimacy)) score -= 1;
  if (/strained|contested|disputed/.test(c.stability + c.legitimacy)) score -= 1;
  if (/stable|electoral/.test(c.stability + c.legitimacy)) score += 1;
  const rating = ["CCC", "B", "BB", "BBB", "A", "A"][Math.max(0, Math.min(5, score + 1))];
  return { rating, defaultRisk: score <= 0 ? "high" : score === 1 ? "elevated" : score === 2 ? "moderate" : "low" };
}

function mentions(name) {
  const key = name.replace(/ \(.*\)/, "");
  const ev = events.filter((e) => (e.title + e.summary).includes(key));
  const fd = feed.filter((f) => (f.summary + f.author).includes(key));
  const latest = ev.filter((e) => e.canon === "canon").sort((a, b) => b.syYear - a.syYear)[0];
  return { eventMentions: ev.length, feedMentions: fd.length, latestEvent: latest ? { sy: latest.syYear, title: latest.title } : null };
}

const cities = CITIES.map((c) => {
  const m = mentions(c.name);
  const cr = credit(c);
  const pop = c.gdp ? [Math.round(c.gdp / 25000), Math.round(c.gdp / 8000)] : null;
  const vibrancy = c.gdp
    ? round(Math.min(100, 18 * Math.log10(c.gdp / 1e7 + 1) + Math.min(25, m.eventMentions) + Math.min(15, m.feedMentions / 2)), 1)
    : round(Math.min(60, 10 + Math.min(25, m.eventMentions)), 1);
  return {
    id: c.id, name: c.name, region: c.region,
    control: "unassigned", // manual assignment; unassigned = NPC-static
    npcStaticWhileUnassigned: true,
    simple: { // simplified overlay: headline only, details below
      gdpRubars: c.gdp, team: c.team, titles: c.titles,
      stability: c.stability, creditRating: cr.rating, vibrancy,
    },
    stats: {
      gdpRubars: c.gdp
        ? stat(c.gdp, "reported", `GDP snapshot ~SY${GDP_AS_OF} (chronology App. D)`, "medium", "Pre-collapse snapshot; current GDP is fog until re-surveyed/researched")
        : unknown("fog", "Blank/unrecorded in source — never invent (Nether rule)"),
      gdpSharePct: c.gdp ? stat(round((c.gdp / realmGdp) * 100, 2), "reported", "derived from snapshot", "medium") : unknown("fog"),
      populationSimulatedRange: pop
        ? stat(pop, "reported", "modeled: GDP ÷ 8k–25k Rubars/capita", "low", "Simulated seed only; GM tracks births/migration/refugees from here")
        : unknown("fog", "No GDP basis; population unrecorded"),
      treasuryBandRubars: c.gdp
        ? stat([Math.round(c.gdp * 0.02), Math.round(c.gdp * 0.08)], "private", "modeled band 2–8% of GDP; exact is owner+GM only", "low")
        : unknown("private"),
      annualRevenueBandRubars: c.gdp
        ? stat([Math.round(c.gdp * 0.08), Math.round(c.gdp * 0.18)], "reported", "modeled tax take 8–18% of GDP", "low")
        : unknown("fog"),
      debtBandRubars: c.gdp
        ? stat([0, Math.round(c.gdp * 0.35)], "private", "modeled ceiling 35% of GDP; exact debt/defaults adjudicated in play", "low", "Default is a public event when it happens")
        : unknown("private"),
      creditRating: cr.rating
        ? stat(cr.rating, "reported", "modeled from scale + recorded stability/legitimacy", "low")
        : unknown("fog"),
      defaultRisk: stat(cr.defaultRisk, "reported", "modeled with credit rating", "low"),
      militaryIndex: c.gdp
        ? stat(round(Math.min(100, 22 * Math.log10(c.gdp / 1e7 + 1)), 1), "fog", "modeled from GDP scale; true strength is fog", "low", c.militaryNote ?? undefined)
        : stat(null, "fog", "unrecorded", "unknown", c.militaryNote ?? "Strength unrecorded"),
      militaryReadiness: unknown("fog", c.militaryNote ?? "Unrecorded; espionage/research fills this"),
      legitimacy: stat(c.legitimacy, "reported", "chronology record", "medium"),
      approval: unknown("reported", "No recorded polling except Cascadia SY387.75 (58.4% Census of Desire, historical)"),
      stability: stat(c.stability, "reported", "chronology record", "medium"),
      government: c.government ? stat(c.government, "public", "chronology record", "medium") : unknown("public"),
      ruler: c.ruler ? stat(c.ruler, "reported", "chronology record (dated)", "medium") : unknown("reported", "Current ruler unrecorded"),
      foundedSY: c.foundedSY != null ? stat(c.foundedSY, "public", "chronology founding/split record", "medium") : unknown("public"),
      urStatus: stat(c.ur, "public", "UR Charter SY391.52 + later record", "medium"),
      commodities: c.commodities.length ? stat(c.commodities, "reported", "evidenced in chronology", "medium", "Only evidenced goods listed; absence = unrecorded, not none") : unknown("reported", "No evidenced commodity record"),
      internalFactions: c.factions.length ? stat(c.factions, "reported", "evidenced in chronology", "medium") : unknown("reported", "Internal politics unrecorded — research/espionage reveals"),
      techAdoption: stat(c.gdp && c.gdp >= 3e8 ? "high" : c.gdp ? "medium" : "unknown", "reported", "modeled; tech level itself is realm-wide (see world.tech)", "low"),
      cultureTraits: stat(c.culture, "reported", "modeled reading of recorded city character", "low", "grind/communal/tradition/openness/militarism/leisure 0..1"),
      rflTeam: c.team ? stat(c.team, "public", "RFL record (mirrored, never invented)", "high") : unknown("public", "No recorded RFL team"),
      rflTitles: stat(c.titles, "public", "Super Block record S1–S20 (SB18 disputed, SB20 uncrowned)", "high"),
      vibrancyIndex: stat(vibrancy, "public", "derived: GDP scale + chronology/feed activity", "low"),
      eventMentions: stat(m.eventMentions, "public", "master timeline (316 events)", "high"),
      feedMentions: stat(m.feedMentions, "public", "Instagram backfill (476 posts)", "high"),
      latestRecordedEvent: m.latestEvent ? stat(m.latestEvent, "public", "master timeline", "high") : unknown("public"),
    },
    culture: c.culture,
  };
});

// Culture compatibility: 1 - mean trait distance. Computed, symmetric.
const traits = ["grind", "communal", "tradition", "openness", "militarism", "leisure"];
const compatibility = {};
for (const a of cities) {
  compatibility[a.id] = {};
  for (const b of cities) {
    if (a.id === b.id) continue;
    const d = traits.reduce((s, t) => s + Math.abs(a.culture[t] - b.culture[t]), 0) / traits.length;
    compatibility[a.id][b.id] = round(1 - d, 3);
  }
}

// Villager chatter: public-state only, batch/static, ambient not canon.
const chatterFor = (c) => {
  const g = c.simple.gdpRubars;
  const lines = [
    g ? `Market talk in ${c.name}: traders quote the old SY${GDP_AS_OF} GDP figures and argue about what's changed since.` : `Market talk in ${c.name}: nobody quotes an official GDP figure, and outsiders notice.`,
    c.simple.team ? `Someone's chalked the ${c.simple.team} fixtures by the notice board again — ${c.simple.titles} title${c.simple.titles === 1 ? "" : "s"} in the record, argued over daily.` : `No home team to argue about in ${c.name}; the realm's results still get read aloud.`,
    `Word is the city feels ${String(c.simple.stability).split(" (")[0]} these days — that's street talk, not a census.`,
  ];
  return lines.map((text) => ({ cityId: c.id, text, basis: "public-state only", canon: false }));
};

const world = {
  schemaVersion: 1,
  generatedFrom: ["lib/timeline/master-events.json", "lib/instagram/feed-items.json", "app/guide/page.tsx", "chronology GDP snapshot (App. D)"],
  syNow: SY_NOW, gdpAsOfSY: GDP_AS_OF,
  realmGdpRubarsKnown: realmGdp,
  rules: {
    actions: "unlimited — time-sensitive planning is the only gate; no action caps",
    sandbox: "endless — no win condition, no end date; consequences persist",
    npcCities: "unassigned/NPC cities are static; state changes only via adjudicated events",
    fogOfWar: "reported stats are what players see; true state is GM-only; espionage/research verifies",
    rareEvents: "random world events exist but are quite uncommon; GM-rolled, never filler",
  },
  tech: {
    scope: "realm-wide — one shared tech level; cities differ only in adoption",
    level: "industrial-computing (Structure Block industry, kelp energy, Checkmate computing, Whisper-Drive)",
    evidenced: ["Structure Block (SY379)", "kelp energy cooperative (SY378.6)", "Checkmate Computing (SY389.94)", "Whisper-Drive (SY390)", "vertical farms / iron hubs (Evan City)", "NETO + Rubar/Kelmark currencies (SY409.61)"],
    visibility: "public", confidence: "medium",
  },
  commoditiesRealm: [...new Set(CITIES.flatMap((c) => c.commodities))],
  populationModel: { basis: "GDP ÷ 8k–25k Rubars/capita (modeled seed)", flows: ["births", "deaths", "migration", "refugees"], confidence: "low" },
  creditModel: { basis: "scale + recorded stability/legitimacy", default: "public event; borrowing bounded by revenue + credit", confidence: "low" },
  bluemap: { url: null, note: "URL pending CJ — config constant in lib/world/config.ts; embed loads only on click" },
  cities,
  compatibility,
  chatter: cities.flatMap(chatterFor),
};

// Actions schema from the guide catalog (single source of truth).
const actions = [...guideSrc.matchAll(/\{ name: "([^"]+)", category: "([^"]+)", visibility: "([^"]+)", effort: "([^"]+)"/g)]
  .map(([, name, category, visibility, effort]) => ({ name, category, visibility, effort }));
const schema = {
  schemaVersion: 1, source: "app/guide/page.tsx action catalog",
  submission: { channel: ["app", "discord", "instagram", "cli-dry-run"], fields: ["actorUid", "cityId", "text", "visibility", "clientNonce"], unlimited: true },
  actions,
};

const outputs = [
  ["lib/world/world-state.json", world],
  ["lib/world/actions-schema.json", schema],
];
let stale = false;
for (const [path, data] of outputs) {
  const text = JSON.stringify(data, null, 1) + "\n";
  if (process.argv.includes("--check")) {
    if (!existsSync(resolve(root, path)) || readFileSync(resolve(root, path), "utf8") !== text) { stale = true; console.error(`stale: ${path}`); }
  } else {
    writeFileSync(resolve(root, path), text);
    console.log(`wrote ${path} (${text.length} bytes)`);
  }
}
console.log(JSON.stringify({ cities: cities.length, actions: actions.length, realmGdpRubarsKnown: realmGdp, chatter: world.chatter.length }));
process.exit(stale ? 1 : 0);
