// Builds lib/world/economy.json + lib/world/history.json from committed
// static data (buildings, world-state, feed, timeline). Modeled bands,
// confidence-flagged, paraphrase-only. Free-tier: build-time static JSON.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const R = (p) => JSON.parse(readFileSync(resolve(process.cwd(), p), "utf8"));
const world = R("lib/world/world-state.json");
const buildings = R("lib/world/buildings.json").buildings;
const feed = R("lib/instagram/feed-items.json");
const events = R("lib/timeline/master-events.json");
const cities = Object.fromEntries(world.cities.map((c) => [c.id, c]));

const SECTOR = { stadium: "sport-entertainment", restaurant: "hospitality-food", market: "retail-trade", factory: "manufacturing", port: "transport-logistics", infrastructure: "utilities-infrastructure", government: "public-administration", school: "education", hospital: "health", temple: "culture-religion", other: "mixed-services", landmark: "tourism-culture" };
const TOURIST = { stadium: .55, restaurant: .45, market: .3, factory: .02, port: .1, infrastructure: .05, government: .05, school: .08, hospital: .12, temple: .35, other: .25, landmark: .7 };
const COST = { stadium: .78, restaurant: .82, market: .85, factory: .8, port: .75, infrastructure: .7, government: .95, school: .92, hospital: .9, temple: .85, other: .8, landmark: .65 };

// 1) Institution registry: every operating institution from building registry
const institutions = buildings
  .filter((b) => SECTOR[b.type] && b.status === "standing")
  .map((b) => {
    const [lo, hi] = b.simEffects?.gdpRubarsPerYear ?? [0, 0];
    const rev = Math.round((lo + hi) / 2);
    const touristPct = Math.round((TOURIST[b.type] ?? .2) * 100);
    return {
      id: `inst-${b.id}`, name: b.name, cityId: b.cityId, city: b.city,
      sector: SECTOR[b.type], buildingType: b.type, scale: b.scale,
      revenueRubarsPerYearBand: [lo, hi], revenueRubarsPerYearMid: rev,
      touristRevenuePct: touristPct, localRevenuePct: 100 - touristPct,
      touristRevenueRubars: Math.round(rev * touristPct / 100),
      localRevenueRubars: rev - Math.round(rev * touristPct / 100),
      operatingCostPct: Math.round((COST[b.type] ?? .8) * 100),
      operatingCostRubars: Math.round(rev * (COST[b.type] ?? .8)),
      surplusRubars: rev - Math.round(rev * (COST[b.type] ?? .8)),
      employment: b.simEffects?.jobs ?? 0,
      confidence: b.confidence, visibility: "reported",
      source: "building registry simEffects band; tourist/cost splits modeled by sector",
    };
  });

// Residual sector aggregate per city so registry reconciles to GDP snapshot
const residuals = world.cities.filter((c) => c.simple.gdpRubars).map((c) => {
  const registered = institutions.filter((i) => i.cityId === c.id).reduce((s, i) => s + i.revenueRubarsPerYearMid, 0);
  return { cityId: c.id, city: c.name, gdpRubarsSY395: c.simple.gdpRubars, registeredInstitutionRevenueMid: registered,
    registeredSharePct: +(100 * registered / c.simple.gdpRubars).toFixed(3),
    unregisteredResidualRubars: c.simple.gdpRubars - registered,
    note: "Residual = households, informal/unregistered firms, institutions not yet in building registry. Registry coverage grows with world scan." };
});

// 2) Production workflows (inputs -> outputs) per sector present
const WORKFLOWS = [
  ["kelp-energy", "Kelp harvesting & energy", "kelpington", ["kelp beds", "labor", "port access"], ["kelp energy", "kelp goods"], "kelp energy"],
  ["food-service", "Food service", null, ["farm produce", "labor", "premises"], ["meals", "tourist spend"], "hospitality"],
  ["sport-events", "Sport & events", null, ["venue", "athletes", "broadcast/press", "travel"], ["tickets", "tourism", "media"], "Cascade/RFL-adjacent"],
  ["manufacturing", "Manufacturing", null, ["raw materials", "energy", "labor", "computing"], ["finished goods"], "tech/industrial"],
  ["port-logistics", "Port & trade logistics", null, ["ships/routes", "warehousing", "customs"], ["moved goods", "fees"], "trade"],
  ["construction", "Construction & housing", null, ["materials", "labor", "permits", "finance"], ["housing", "infrastructure"], "refugee housing construction"],
  ["public-admin", "Public administration", null, ["tax revenue", "staff"], ["services", "stability"], "government"],
  ["culture-tourism", "Culture & tourism", null, ["landmarks", "events", "hospitality"], ["visitor spend", "vibrancy"], "tourism"],
].map(([id, name, homeCityId, inputs, outputs, commodity]) => ({
  id, name, homeCityId, inputs, outputs, commodity,
  institutionCount: institutions.filter((i) => i.sector.includes(id.split("-")[0]) || (id === "sport-events" && i.sector === "sport-entertainment") || (id === "food-service" && i.sector === "hospitality-food") || (id === "culture-tourism" && ["tourism-culture", "culture-religion"].includes(i.sector)) || (id === "port-logistics" && i.sector === "transport-logistics") || (id === "public-admin" && i.sector === "public-administration")).length,
  confidence: "inferred", visibility: "reported",
}));

// 3) Trade routes + material flows: modeled from city GDP/specialties
const SPECIALTY = { "cowboy-city": "media, sport, finance", cascadia: "leisure coast services, tourism", "evan-city": "computing (Checkmate), tech", "chess-city": "strategy services, education", kelpington: "kelp energy, kelp goods", "turtle-shores": "vacation retreat services", "coronado-springs": "luxury hospitality", heterostine: "merchant trade", "smurf-village": "agriculture, labor", "pig-kingdom": "agriculture", wythria: "desert agriculture", homosrael: "retreat services", "birch-springs": "timber, retreats" };
const majors = world.cities.filter((c) => c.simple.gdpRubars >= 1e8);
const routes = [];
for (let i = 0; i < majors.length; i++) for (let j = i + 1; j < majors.length; j++) {
  const a = majors[i], b = majors[j];
  const volume = Math.round(Math.sqrt(a.simple.gdpRubars * b.simple.gdpRubars) * 0.004);
  routes.push({ id: `route-${a.id}-${b.id}`, originCityId: a.id, origin: a.name, destinationCityId: b.id, destination: b.name,
    goods: `${SPECIALTY[a.id] ?? "mixed goods"} <-> ${SPECIALTY[b.id] ?? "mixed goods"}`,
    annualValueRubarsModeled: volume, direction: "bidirectional",
    confidence: "low", visibility: "reported",
    source: "gravity model 0.4% of geometric-mean GDP; replace with surveyed flows" });
}
const flows = routes.flatMap((r) => [
  { routeId: r.id, fromCityId: r.originCityId, toCityId: r.destinationCityId, goods: SPECIALTY[r.originCityId] ?? "mixed", annualValueRubarsModeled: Math.round(r.annualValueRubarsModeled / 2), confidence: "low" },
  { routeId: r.id, fromCityId: r.destinationCityId, toCityId: r.originCityId, goods: SPECIALTY[r.destinationCityId] ?? "mixed", annualValueRubarsModeled: Math.round(r.annualValueRubarsModeled / 2), confidence: "low" },
]);

const economy = { schemaVersion: 1, syNow: world.syNow, gdpAsOfSY: world.gdpAsOfSY,
  note: "Modeled seed. Revenue bands from building registry; tourist/local + cost splits by sector model; trade gravity-modeled. Confidence flags on every record; GM/survey overrides. Fog: private/fog stats stay out.",
  institutions, residuals, workflows: WORKFLOWS, tradeRoutes: routes, materialFlows: flows };
writeFileSync(resolve(process.cwd(), "lib/world/economy.json"), JSON.stringify(economy, null, 1));

// 4) Canonical history store: timestamped observations
const obs = [];
const push = (entityType, entityId, metric, sy, value, unit, visibility, confidence, source) =>
  obs.push({ entityType, entityId, metric, sy, value, unit, visibility, confidence, source });
for (const c of world.cities) if (c.simple.gdpRubars)
  push("city", c.id, "gdpRubars", world.gdpAsOfSY, c.simple.gdpRubars, "Rubars", "reported", "medium", "GDP snapshot (chronology)");
const bySy = {};
for (const f of feed) { const y = Math.floor(f.sy); bySy[y] = (bySy[y] ?? 0) + 1; }
for (const [sy, n] of Object.entries(bySy)) push("realm", "realm", "feedPosts", +sy, n, "posts", "public", "high", "476-post backfill");
const evBySy = {};
for (const e of events) { const y = Math.floor(e.syYear); evBySy[y] = (evBySy[y] ?? 0) + 1; }
for (const [sy, n] of Object.entries(evBySy)) push("realm", "realm", "timelineEvents", +sy, n, "events", "public", "high", "316-event master timeline");
for (const e of events.filter((e) => /Super Block \d+:/.test(e.title)))
  push("league", "rfl", "champion", +e.syYear.toFixed(2), e.title.replace(/^Super Block \d+: /, "").replace(/ champions.*$/, ""), "team", "public", "high", "master timeline anchor");
for (const r of residuals) push("city", r.cityId, "registeredInstitutionRevenueMid", world.gdpAsOfSY, r.registeredInstitutionRevenueMid, "Rubars/year", "reported", "low", "institution registry seed");
const history = { schemaVersion: 1, syNow: world.syNow,
  schema: { observation: "{entityType, entityId, metric, sy, value, unit, visibility(public|reported|private|fog), confidence(high|medium|low|recorded|inferred|uncertain), source}",
    rules: ["Append-only; corrections are new observations superseding by (entity,metric,sy) latest-write with source note.",
      "Every sim resolution, survey, research result and world scan writes observations here (or Firestore mirror) — never overwrite history.",
      "Fog/private observations excluded from public exports/widgets."] },
  observations: obs.sort((a, b) => a.sy - b.sy) };
writeFileSync(resolve(process.cwd(), "lib/world/history.json"), JSON.stringify(history, null, 1));
console.log(`institutions=${institutions.length} routes=${routes.length} flows=${flows.length} workflows=${WORKFLOWS.length} observations=${obs.length}`);
