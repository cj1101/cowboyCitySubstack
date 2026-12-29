// Build lib/guide/actions-registry.json — confirmed-actions registry.
// Source of truth: the action catalog in app/guide/page.tsx (parsed, so the
// guide and registry can never drift). Each action gains: id, guidebook,
// potential consequences (stakes + category ripples), and the exact data
// fields that can change (real stat/economy/registry field names).
// New brainstormed actions: propose -> GM/CJ fairness verification -> only
// then public in this registry (see `process` in output + /guide/actions).
// Usage: node scripts/build-actions-registry.mjs
import { readFileSync, writeFileSync } from "node:fs";

const src = readFileSync("app/guide/page.tsx", "utf8");
const block = src.slice(src.indexOf("const ACTIONS"), src.indexOf("const GDP"));
const unq = (s) => s.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
const actions = [];
const re = /\{ name: "((?:[^"\\]|\\.)*)", category: "([^"]*)", visibility: "([^"]*)", effort: "([^"]*)", how: "((?:[^"\\]|\\.)*)", example: "((?:[^"\\]|\\.)*)", stakes: "((?:[^"\\]|\\.)*)" \}/g;
for (const m of block.matchAll(re)) {
  actions.push({ name: unq(m[1]), category: m[2], visibility: m[3], effort: m[4], how: unq(m[5]), example: unq(m[6]), stakes: unq(m[7]) });
}
if (actions.length < 50) throw new Error(`parsed only ${actions.length} actions — guide catalog format changed?`);

const GUIDEBOOK = {
  "Diplomacy & Treaties": "diplomacy-war", "War & Conflict": "diplomacy-war",
  "Economy": "economy", "Building & Infrastructure": "building",
  "Founding & Expansion": "building", "Research": "research-espionage",
  "Espionage & Secret Actions": "research-espionage",
  "Cascade (in-sim sport)": "sports", "RFL (mirrored only)": "sports",
  "Elections & Governance": "politics", "Culture & Media": "politics",
};

// Exact data fields that can change, per category. Field names are the real
// keys in lib/world/world-state.json stats, lib/world/economy.json,
// lib/world/movement.json, lib/world/buildings.json, and the feed/timeline.
const FIELDS = {
  "Diplomacy & Treaties": ["treaties[] (new/amended/expired)", "stats.urStatus", "compatibility[cityA][cityB]", "materialFlows[].valueRubarsPerYear", "tradeRoutes[].status", "stats.approval", "feed (public record)", "history observations (treaty events)"],
  "War & Conflict": ["stats.militaryIndex", "stats.militaryReadiness", "stats.populationSimulatedRange", "stats.treasuryBandRubars", "stats.debtBandRubars", "stats.stability", "stats.approval", "stats.legitimacy", "buildings[].status (standing/ruined)", "cities[].border (conquered/disputed land)", "migrationFlows (refugees)", "shadowGdp (war economy)", "feed + master timeline (permanent outcomes)"],
  "Economy": ["stats.gdpRubars", "stats.treasuryBandRubars", "stats.annualRevenueBandRubars", "stats.debtBandRubars", "stats.creditRating", "stats.defaultRisk", "institutions[].revenueRubarsPerYearMid", "institutions[].touristRevenuePct / localRevenuePct", "institutions[].employment", "cityEconomy.publicFinance", "cityEconomy.externalTrade", "materialFlows / tradeRoutes", "shadowGdpRubarsModeled + shadowSharePct", "crime/corruption indices"],
  "Building & Infrastructure": ["buildings[] (new/expanded/demolished entry)", "buildings[].simEffects.populationCapacity", "buildings[].simEffects.jobs", "buildings[].simEffects.gdpRubarsPerYear", "buildings[].simEffects.happiness/stability/vibrancy", "stats.treasuryBandRubars (construction cost)", "stats.vibrancyIndex", "stats.populationSimulatedRange (housing)", "touristFlows (visitor draw)"],
  "Elections & Governance": ["stats.ruler", "stats.government", "stats.legitimacy", "stats.approval", "stats.stability", "stats.internalFactions", "stats.populationSimulatedRange (policy)", "migrationFlows (policy response)", "feed (promises logged, results)"],
  "Cascade (in-sim sport)": ["institutions[] (team revenue, tourist/local split)", "stats.vibrancyIndex", "stats.approval", "touristFlows (match travel)", "feed (results, in-sim)", "history observations (season records)"],
  "RFL (mirrored only)": ["stats.rflTitles (mirrored only, never GM-rolled)", "feed (mirrored results)", "stats.approval (civic rituals only)", "stats.vibrancyIndex (parades/holidays)", "master timeline Super Block anchors (mirrored)"],
  "Research": ["stats.techAdoption", "stats.commodities (new knowledge/resources)", "treasury (research cost, paid reports)", "fog -> reported stat visibility (verified figures)", "history observations (discoveries)", "custom stats registry (verified stats)"],
  "Espionage & Secret Actions": ["fog -> known true stats (private to actor)", "stats.stability / approval (exposure)", "stats.legitimacy (scandal)", "corruptionIndex / procurementLeakage", "shadowGdp (covert flows)", "feed ONLY on failure/leak/confession — secret actions never post"],
  "Culture & Media": ["stats.cultureTraits", "stats.approval", "stats.legitimacy", "stats.vibrancyIndex", "stats.internalFactions", "compatibility[cityA][cityB]", "touristFlows (festivals)", "feed (public narrative)"],
  "Founding & Expansion": ["cities[] (new city / merged / seceded)", "cities[].border", "stats.populationSimulatedRange", "stats.gdpRubars (new economy)", "buildings[] (founding structures)", "migrationFlows (settlers)", "feed + master timeline (founding record)"],
};

// Ripple consequences by category (deterministic-first, dice only close calls).
const RIPPLES = {
  "Diplomacy & Treaties": ["Relations and compatibility shift with every observer, not just the counterparty", "Trade flows reroute along new treaty lines", "Bloc obligations can trigger in future wars"],
  "War & Conflict": ["Refugee and migration flows follow the fighting", "Trade, tourism, and shadow economy reprice around the front", "Home-front approval and factions react to cost and outcome"],
  "Economy": ["Prices, wages, and institution revenue adjust across supplier sectors", "Credit and debt costs reprice for neighbors too", "Tourist vs local revenue mix shifts with policy"],
  "Building & Infrastructure": ["Jobs, housing capacity, and vibrancy move as effects auto-apply", "Neighboring districts and tourist flows respond", "Unregistered builds prompt GM clarification before implementation"],
  "Elections & Governance": ["Factions reposition around winners, losers, and broken promises", "Migration responds to policy over years", "Legitimacy changes price every future decree"],
  "Cascade (in-sim sport)": ["Tourism and institution revenue follow the season", "Player contracts bind future budgets", "Rivalry results move approval and compatibility"],
  "RFL (mirrored only)": ["Civic rituals move approval; results themselves are never simulated", "Disputed honors (SB18) read as diplomatic statements"],
  "Research": ["Knowledge leaks, licenses, and adoption spread realm-wide", "Verified fog figures change what rivals can plan against"],
  "Espionage & Secret Actions": ["Exposure converts secret advantage into public incident", "Counter-intelligence spending rises in target cities", "Corruption and shadow flows shift under pressure"],
  "Culture & Media": ["Movements compound beyond their founders' control", "Compatibility and tourism follow reputation", "Symbols get captured by later regimes"],
  "Founding & Expansion": ["New borders create new disputes and new trade geometry", "Settler migration drains and feeds existing cities", "Colonies eventually demand independence"],
};


// Numeric consequence bands (calibration canon): deterministic-first,
// dice only residual. Bands are planning magnitudes, not promises —
// GM adjudicates exact values from state, preparation, decisions.
const NUMERIC = {
  "Diplomacy & Treaties": ["Trade pact: material-flow value typically +5–25% on affected routes over 1–3 SY", "Embargo: both sides lose flow-scaled income; smuggling share rises ~1–5 pts", "Compatibility shifts ±2–10 per major diplomatic act"],
  "War & Conflict": ["Major campaign cost: ~4–15% of GDP/yr; debt-financed ceiling 35% of GDP", "Casualties/population: raids <0.1%, sieges/wars 1–20% in affected cities (Cascadia civil-war precedent: −80%)", "Treasury band healthy 2–8% of GDP; war drains below band within 1–2 SY unfunded"],
  "Economy": ["Budget slices are % of GDP; project >10% of GDP = generational", "Tariff changes move revenue/traffic in opposite directions, ~±5–20% on affected flows", "Default: credit rating collapse, borrowing cost +several pts for a generation"],
  "Building & Infrastructure": ["Landmark/district: ~1–10% of GDP over construction years; wonder >10%", "Registry effects: jobs, population capacity, GDP/yr bands per building scale", "Housing/water: population growth responds over 2–5 SY"],
  "Elections & Governance": ["Approval/legitimacy/stability move ±2–15 pts per major act or broken promise", "Population policy: migration/birth effects compound over 3–10 SY"],
  "Cascade (in-sim sport)": ["Team funding: ~0.1–1% of GDP/season; cup hosting spike in tourist flows +10–40% that year"],
  "RFL (mirrored only)": ["Civic rituals: approval/vibrancy ±1–5 pts; match outcomes never simulated or rolled"],
  "Research": ["Paid research: quoted Rubar price before work; fog fields become known-to-buyer", "Tech adoption: trade/war effectiveness gains compound over 3–10 SY"],
  "Espionage & Secret Actions": ["Networks: ongoing treasury cost ~0.1–1% of GDP/yr; exposure = compatibility/approval −5–20", "Shadow share moves ~1–5 pts under crackdown or tolerance"],
  "Culture & Media": ["Festivals/monuments: ~0.05–0.5% of GDP; approval/vibrancy ±1–8, tourism +2–15% around events"],
  "Founding & Expansion": ["New city starts village-scale ~1.5M Rubars GDP; seed charters typically 1–5M Rubars", "Settler migration: hundreds–thousands over founding years"],
};

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const seen = new Set();
const registry = actions.map((a) => {
  let id = slugify(a.name);
  if (seen.has(id)) id = `${id}-${slugify(a.category)}`;
  seen.add(id);
  return {
    id,
    name: a.name,
    category: a.category,
    guidebook: GUIDEBOOK[a.category] ?? null,
    status: "confirmed",
    visibility: a.visibility,
    effort: a.effort,
    how: a.how,
    example: a.example,
    potentialConsequences: [a.stakes, ...(RIPPLES[a.category] ?? [])],
    numericConsequences: NUMERIC[a.category] ?? [],
    qualitativeConsequences: [a.stakes, ...(RIPPLES[a.category] ?? [])],
    dataFieldsThatCanChange: FIELDS[a.category] ?? [],
    resolution: a.category.startsWith("RFL")
      ? "Mirrored from Instagram; GM never rolls or invents RFL results. Civic reactions adjudicated normally."
      : "GM restates + follow-up questions; explicit human confirmation (no drift); deterministic consequences first, visible dice only for residual uncertainty in close calls; fairness calibration identical for every city.",
    feedRule: a.visibility === "Secret"
      ? "Secret: never in public feed; only actor + GM, until failure/leak/confession."
      : a.visibility === "Public"
        ? "Public: consequences affecting others enter the feed."
        : "Either: actor chooses; secret stays off-feed, public consequences enter the feed.",
  };
});

const out = {
  schemaVersion: 1,
  generatedBy: "scripts/build-actions-registry.mjs",
  source: "app/guide/page.tsx action catalog (single source of truth)",
  note: "Confirmed possible actions with potential consequences and exact data fields that can change. Decisions are NOT limited to this list — it is a menu of precedents. Modeled/estimated fields stay confidence-flagged; fog stays fog.",
  process: {
    propose: "Brainstorm a new action in the prompt shell, dashboard agent, or guide discussion. Describe it in plain language; the GM restates and asks follow-ups (no-drift confirmation).",
    verify: "GM checks fairness and viability in realm logic: same rules for every city, real Rubar costs, no fog/private-data exploits, lore-consistent. CJ confirms anything that changes canon parameters.",
    publish: "Only after verification does a new action become public here with status confirmed, its consequences and data fields listed. Until then it is private/proposed and never presented as confirmed.",
    add: "Append to the catalog in app/guide/page.tsx, rerun node scripts/build-actions-registry.mjs, push. Registry, guide, CLI, and exports stay in sync from the one source.",
  },
  count: registry.length,
  actions: registry,
};
writeFileSync("lib/guide/actions-registry.json", JSON.stringify(out, null, 1) + "\n");
console.log("actions-registry:", registry.length, "actions,", new Set(registry.map((r) => r.category)).size, "categories");
