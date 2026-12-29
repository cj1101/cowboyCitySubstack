// Shared static-data access for scripts/sim-cli.mjs + sim-export.mjs.
// Reads only committed static JSON (feed backfill, master timeline,
// world state, actions schema) — no credentials, no network. Live
// Firestore reads live in sim-cli.mjs behind --live, using the same
// credential pattern as scripts/ig-ingest.mjs.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const readJson = (p) => JSON.parse(readFileSync(resolve(process.cwd(), p), "utf8"));

export const datasets = {
  feed: () => readJson("lib/instagram/feed-items.json"),
  timeline: () => readJson("lib/timeline/master-events.json"),
  cities: () =>
    readJson("lib/world/world-state.json").cities.map((c) => ({
      id: c.id, name: c.name, region: c.region, control: c.control,
      npcStaticWhileUnassigned: c.npcStaticWhileUnassigned, ...c.simple,
    })),
  stats: () =>
    readJson("lib/world/world-state.json").cities.flatMap((c) =>
      Object.entries(c.stats).map(([stat, s]) => ({
        cityId: c.id, city: c.name, stat,
        value: typeof s.value === "object" && s.value !== null ? JSON.stringify(s.value) : s.value,
        visibility: s.visibility, source: s.source, confidence: s.confidence, note: s.note ?? "",
      }))),
  "actions-schema": () => readJson("lib/world/actions-schema.json").actions,
  "actions-registry": () =>
    readJson("lib/guide/actions-registry.json").actions.map((a) => ({
      id: a.id, name: a.name, category: a.category, guidebook: a.guidebook,
      status: a.status, visibility: a.visibility, effort: a.effort,
      example: a.example,
      numericConsequences: a.numericConsequences.join(" "),
      qualitativeConsequences: a.qualitativeConsequences.join(" "),
      dataFieldsThatCanChange: a.dataFieldsThatCanChange.join("; "),
      resolution: a.resolution, feedRule: a.feedRule,
    })),
  headlines: () => readJson("lib/news/headlines.json").headlines,
  chatter: () => readJson("lib/world/world-state.json").chatter,
  buildings: () =>
    readJson("lib/world/buildings.json").buildings.map((b) => ({
      id: b.id, name: b.name, cityId: b.cityId, city: b.city, type: b.type,
      purpose: b.purpose, signs: b.signs.join("; "),
      loreRefs: b.loreRefs.map((r) => `#${r.eventIndex} ${r.title} (SY${r.sy})`).join("; "),
      status: b.status, confidence: b.confidence, scale: b.scale,
      x: b.coordinates?.x ?? null, y: b.coordinates?.y ?? null, z: b.coordinates?.z ?? null,
      populationCapacity: b.simEffects?.populationCapacity ?? null,
      jobs: b.simEffects?.jobs ?? null,
      gdpRubarsPerYearLow: b.simEffects?.gdpRubarsPerYear[0] ?? null,
      gdpRubarsPerYearHigh: b.simEffects?.gdpRubarsPerYear[1] ?? null,
      food: b.simEffects?.food ?? null, happiness: b.simEffects?.happiness ?? null,
      stability: b.simEffects?.stability ?? null, vibrancy: b.simEffects?.vibrancy ?? null,
      source: b.source,
    })),
  "building-overlay": () => {
    const r = readJson("lib/world/buildings.json");
    return r.buildings.map((b) => ({
      buildingId: b.id, name: b.name, cityId: b.cityId, type: b.type,
      status: b.status, confidence: b.confidence,
      x: b.coordinates?.x ?? null, y: b.coordinates?.y ?? null, z: b.coordinates?.z ?? null,
      borderPolygon: r.cities.find((c) => c.cityId === b.cityId)?.border.polygon ?? null,
    }));
  },
  institutions: () => readJson("lib/world/economy.json").institutions,
  "trade-routes": () => readJson("lib/world/economy.json").tradeRoutes,
  "material-flows": () => readJson("lib/world/economy.json").materialFlows,
  workflows: () => readJson("lib/world/economy.json").workflows,
  residuals: () => readJson("lib/world/economy.json").residuals,
  history: () => readJson("lib/world/history.json").observations,
  backtest: () => [readJson("lib/world/backtest.json")],
  "city-economy": () => readJson("lib/world/economy.json").cities,
  // Movement & location layer (scripts/build-movement.mjs). Modeled rows
  // carry confidence/canon flags; fog cities stay null, never invented.
  "movement-cities": () =>
    readJson("lib/world/movement.json").citySummaries.map((c) => ({
      cityId: c.cityId, city: c.city, visibility: c.visibility,
      populationMid: c.populationMid, gdpRubarsSY395: c.gdpRubars,
      registeredInstitutionRevenueRubars: c.gdpDecomposition.registeredInstitutionRevenueRubars,
      shadowGdpRubarsModeled: c.gdpDecomposition.shadowGdpRubarsModeled,
      shadowSharePctModeled: c.gdpDecomposition.shadowSharePctModeled,
      shadowBandLowRubars: c.gdpDecomposition.shadowBandRubars?.[0] ?? null,
      shadowBandHighRubars: c.gdpDecomposition.shadowBandRubars?.[1] ?? null,
      legalUnregisteredResidualRubars: c.gdpDecomposition.legalUnregisteredResidualRubars,
      gdpComponentsSumRubars: c.gdpDecomposition.componentsSumRubars,
      gdpCloses: c.gdpDecomposition.closes,
      touristInboundTripsModeled: c.tourism?.inboundTripsModeled ?? null,
      touristOutboundTripsModeled: c.tourism?.outboundTripsModeled ?? null,
      visitorSpendRubarsModeled: c.tourism?.visitorSpendRubarsModeled ?? null,
      grossInMigrantsModeled: c.migration?.grossInModeled ?? null,
      grossOutMigrantsModeled: c.migration?.grossOutModeled ?? null,
      netMigrantsModeled: c.migration?.netModeled ?? null,
      topPushDriver: c.migration?.topPushDriver ?? null,
      employedResidentsModeled: c.work?.employedResidentsModeled ?? null,
      selfContainmentPctModeled: c.work?.selfContainmentPctModeled ?? null,
      outCommutersModeled: c.work?.outCommutersModeled ?? null,
      inCommutersModeled: c.work?.inCommutersModeled ?? null,
      daytimePopulationModeled: c.work?.daytimePopulationModeled ?? null,
      densityIndexModeled: c.densityProxy?.densityIndexModeled ?? null,
      crimeIndexModeled: c.crime?.crimeIndexModeled ?? null,
      reportedCrimePer1000Modeled: c.crime?.reportedCrimePer1000ResidentsModeled ?? null,
      corruptionIndexModeled: c.corruption?.corruptionIndexModeled ?? null,
      procurementLeakageRubarsModeled: c.corruption?.procurementLeakageRubarsModeled ?? null,
      confidence: c.confidence, canon: c.canon,
    })),
  "tourist-flows": () => readJson("lib/world/movement.json").touristFlows,
  "domestic-tourism": () => readJson("lib/world/movement.json").domesticTourism,
  "migration-flows": () => readJson("lib/world/movement.json").migrationFlows,
  "commuting-matrix": () => readJson("lib/world/movement.json").commutingMatrix,
  "movement-corridors": () => readJson("lib/world/movement.json").corridors,
  "location-districts": () => readJson("lib/world/movement.json").locationLayers.districts,
  "institution-locations": () => readJson("lib/world/movement.json").locationLayers.institutionLocations,
  "transport-nodes": () => readJson("lib/world/movement.json").locationLayers.transportNodes,
  "displacement-signals": () => readJson("lib/world/movement.json").displacementSignals,
  "shadow-sectors": () => readJson("lib/world/movement.json").shadowSectorRows,
  "crime-corruption": () =>
    readJson("lib/world/movement.json").citySummaries.map((c) => ({
      cityId: c.cityId, city: c.city, visibility: c.visibility,
      shadowSharePctModeled: c.gdpDecomposition.shadowSharePctModeled,
      ...(c.crime ?? {}), ...(c.corruption ?? {}),
      crimeConfidence: c.crime?.confidence ?? null,
      crimeVisibility: c.crime?.visibility ?? "fog",
      corruptionConfidence: c.corruption?.confidence ?? null,
      corruptionVisibility: c.corruption?.visibility ?? "fog",
      canon: false,
    })),
  compatibility: () =>
    Object.entries(readJson("lib/world/world-state.json").compatibility).flatMap(([a, row]) =>
      Object.entries(row).map(([b, score]) => ({ cityA: a, cityB: b, compatibility: score }))),
};

export function toCsv(rows) {
  if (!rows.length) return "";
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const esc = (v) => {
    const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n") + "\n";
}

export function render(rows, format) {
  return format === "csv" ? toCsv(rows) : JSON.stringify(rows, null, 1) + "\n";
}
