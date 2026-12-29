#!/usr/bin/env node
/**
 * Build/validate the inferred-map slim stats (lib/maps/inferred-stats.json).
 * Source of truth stays lib/world/{buildings,movement,world-state}.json.
 * Geometry is hand-authored in lib/maps/inferred.ts (inferred, NOT canon);
 * this script fails if a building's cityId has no geometry/tray entry there,
 * so a new city can never silently drop off the map. Deterministic output.
 * Usage: node scripts/build-inferred-map.mjs [--check]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const buildings = read("lib/world/buildings.json");
const movement = read("lib/world/movement.json");
const world = read("lib/world/world-state.json");
const inferredTs = readFileSync(join(root, "lib/maps/inferred.ts"), "utf8");

// City ids declared in the hand-authored geometry (cityId: "..." entries).
const geometryIds = new Set([...inferredTs.matchAll(/cityId:\s*"([a-z0-9-]+)"/g)].map((m) => m[1]));
const buildingCityIds = new Set(buildings.buildings.map((b) => b.cityId));
const missing = [...buildingCityIds].filter((id) => !geometryIds.has(id));
if (missing.length) {
  console.error(`FAIL: building cityIds with no inferred geometry/tray: ${missing.join(", ")}`);
  process.exit(1);
}
const worldIds = new Set(world.cities.map((c) => c.id));
const missingWorld = [...worldIds].filter((id) => !geometryIds.has(id));
if (missingWorld.length) {
  console.error(`FAIL: world cities with no inferred geometry: ${missingWorld.join(", ")}`);
  process.exit(1);
}

const districtsByCity = {};
for (const d of movement.locationLayers?.districts ?? []) {
  (districtsByCity[d.cityId] ??= []).push({
    name: d.district,
    populationSharePctModeled: d.populationSharePctModeled,
    activitySharePctModeled: d.activitySharePctModeled,
  });
}

const cities = {};
for (const c of movement.citySummaries) {
  const w = world.cities.find((x) => x.id === c.cityId);
  cities[c.cityId] = {
    name: c.city,
    region: c.region,
    populationMid: c.populationMid ?? null, // null = fog, never invented
    populationRange: c.populationRange ?? null,
    daytimePopulationModeled: c.work?.daytimePopulationModeled ?? null,
    netCommutersModeled: c.work?.netCommutersModeled ?? null,
    avgVisitorsPresentModeled: c.tourism?.avgVisitorsPresentModeled ?? null,
    inboundTripsModeled: c.tourism?.inboundTripsModeled ?? null,
    outboundTripsModeled: c.tourism?.outboundTripsModeled ?? null,
    gdpRubars: w?.simple?.gdpRubars ?? null,
    vibrancy: w?.simple?.vibrancy ?? null,
    districts: districtsByCity[c.cityId] ?? [],
  };
}

const out = {
  schemaVersion: 1,
  note: "Slim modeled stats for the INFERRED map. Geometry/pins in lib/maps/inferred.ts are inferred, not canon; population/occupancy inputs are modeled (movement.json), fog cities stay null.",
  buildingCount: buildings.buildings.length,
  cities,
};
// Capacity rescale export (CJ: rescale pop/GDP/economy/movement together).
// capacityPopulation = standing registered beds (modeled); scaleFactor =
// capacityPopulation / reference populationMid (null when reference unset).
// Parent integration multiplies GDP/economy/movement absolutes by
// scaleFactor; shares/ratios stay. Beds model mirrors lib/maps/inferred.ts.
const TYPE_BEDS = { house: 6, apartment: 120 };
const SCALE_MULT = { small: 0.4, medium: 1, large: 2.5, landmark: 5 };
const bedsOf = (b) => (b.simEffects && typeof b.simEffects.populationCapacity === "number")
  ? b.simEffects.populationCapacity
  : Math.round((TYPE_BEDS[b.type] ?? 0) * (SCALE_MULT[b.scale] ?? 1));
const INFERRED_RESIDENTS_PER_JOB = 1.6; // mirrors lib/maps/inferred.ts
const rescaleCities = {};
for (const c of movement.citySummaries) {
  const pins = buildings.buildings.filter((b) => b.cityId === c.cityId);
  const beds = (status) => pins.filter((b) => b.status === status).reduce((a, b) => a + bedsOf(b), 0);
  const bedsRegisteredStanding = beds("standing");
  const standingJobs = pins.filter((b) => b.status === "standing")
    .reduce((a, b) => a + (b.simEffects?.jobs ?? 0), 0);
  // Registry is mostly landmarks: inferred neighborhood housing around
  // standing-building jobs (workers imply unregistered homes nearby).
  const bedsInferredNeighborhood = Math.round(standingJobs * INFERRED_RESIDENTS_PER_JOB);
  const capacityPopulation = Math.max(bedsRegisteredStanding, bedsInferredNeighborhood);
  const referencePopulationMid = c.populationMid ?? null;
  rescaleCities[c.cityId] = {
    city: c.city, capacityPopulation, referencePopulationMid,
    scaleFactor: referencePopulationMid ? capacityPopulation / referencePopulationMid : null,
    occupancyScalingFactor: capacityPopulation && referencePopulationMid ? referencePopulationMid / capacityPopulation : null,
    bedsStanding: capacityPopulation, bedsRegisteredStanding, bedsInferredNeighborhood, standingJobs,
    bedsPlannedPipeline: beds("planned"), bedsRuined: beds("ruined"),
    registeredHomesStanding: pins.filter((b) => (b.type === "house" || b.type === "apartment") && b.status === "standing").length,
    apartmentsStanding: pins.filter((b) => b.type === "apartment" && b.status === "standing").length,
    housesStanding: pins.filter((b) => b.type === "house" && b.status === "standing").length,
    populationUnset: referencePopulationMid == null,
    note: referencePopulationMid == null
      ? "Population unset/fog: starts fresh from capacityPopulation; no scaleFactor (nothing to rescale from)."
      : "Displayed population = capacityPopulation (modeled beds). Multiply GDP/economy/movement absolutes by scaleFactor for consistency; keep referencePopulationMid as reference.",
  };
}
const rescale = {
  schemaVersion: 1, generatedBy: "scripts/build-inferred-map.mjs",
  warning: "Beds = max(registered-home beds, inferred neighborhood beds = standing-building jobs x1.6, low confidence). Inferred beds keep job-center cities nonzero until the world-backup scan / mayor registration replaces them; scaleFactor is 0 only for cities with no standing buildings/jobs at all.",
  rule: "CJ 2026-12-29: rescale everything consistent — population derived from housing capacity (beds = max(registered, inferred neighborhood from jobs x1.6)); GDP/economy/movement absolutes scale by scaleFactor; old populationMid reference only; unset population starts fresh from capacity; hard cap 1 bed = 1 person (big bed = 2), population capped at beds, no auto-housing — capacity grows only by mayor commission (bedsPlannedPipeline = commissioned only). Modeled, not canon.",
  cities: rescaleCities,
};
const rescaleText = JSON.stringify(rescale, null, 1) + "\n";
const rescaleTarget = join(root, "lib/maps/capacity-rescale.json");
if (process.argv.includes("--check")) {
  if (readFileSync(rescaleTarget, "utf8") !== rescaleText) { console.error("FAIL: capacity-rescale.json stale"); process.exit(1); }
} else writeFileSync(rescaleTarget, rescaleText);

const text = JSON.stringify(out, null, 1) + "\n";
const target = join(root, "lib/maps/inferred-stats.json");
if (process.argv.includes("--check")) {
  const current = readFileSync(target, "utf8");
  if (current !== text) { console.error("FAIL: inferred-stats.json stale — rerun without --check"); process.exit(1); }
  console.log(`OK (check): ${out.buildingCount} buildings, ${Object.keys(cities).length} cities, geometry covers ${geometryIds.size} ids`);
} else {
  writeFileSync(target, text);
  console.log(`Wrote lib/maps/inferred-stats.json: ${out.buildingCount} buildings, ${Object.keys(cities).length} cities, geometry covers ${geometryIds.size} ids`);
}
