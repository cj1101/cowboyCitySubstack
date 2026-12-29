#!/usr/bin/env node
/**
 * Consistent beds rescale (CJ 2026-12-29): population = housing capacity
 * (hard cap 1 bed = 1 person, big bed = 2; no auto-housing, mayor
 * commission only). GDP / economy / movement absolutes scale by the same
 * per-city scaleFactor (capacityPopulation / referencePopulationMid) so
 * per-capita figures stay consistent. Canon SY395 GDP snapshot in
 * world-state.json is NOT overwritten — this writes the derived present-day
 * rescaled layer to lib/world/rescaled.json. Beds = max(registered-home
 * beds, inferred neighborhood beds from standing-building jobs x1.6).
 * Flow absolutes (tourist/migrant/commuter between two cities) scale by
 * sqrt(factorA * factorB); fog/unset cities start fresh from capacity
 * (factor null -> treated as capacity-based, flows scaled by the known end).
 */
import { readFileSync, writeFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const rescale = read("../lib/maps/capacity-rescale.json");
const world = read("../lib/world/world-state.json");
const economy = read("../lib/world/economy.json");
const movement = read("../lib/world/movement.json");

const factor = (id) => rescale.cities[id]?.scaleFactor ?? null;
const scale = (v, f) => (v == null || f == null ? null : Math.round(v * f));
const flowFactor = (a, b) => {
  const fa = factor(a), fb = factor(b);
  if (fa == null && fb == null) return null;
  if (fa == null) return fb;
  if (fb == null) return fa;
  return Math.sqrt(fa * fb);
};

const cities = world.cities.map((c) => {
  const r = rescale.cities[c.id] ?? {};
  const f = factor(c.id);
  const inst = economy.institutions.filter((i) => i.cityId === c.id || i.city === c.name);
  const sum = (k) => inst.reduce((s, i) => s + (i[k] ?? 0), 0);
  const summary = movement.citySummaries.find((s) => s.cityId === c.id);
  return {
    cityId: c.id, city: c.name,
    bedsStanding: r.bedsStanding ?? 0, bedsRegisteredStanding: r.bedsRegisteredStanding ?? 0,
    bedsInferredNeighborhood: r.bedsInferredNeighborhood ?? 0, standingJobs: r.standingJobs ?? 0,
    bedsPlannedPipeline: r.bedsPlannedPipeline ?? 0,
    population: r.capacityPopulation ?? 0, // hard cap: beds
    referencePopulationMid: r.referencePopulationMid ?? null,
    scaleFactor: f, populationUnset: r.populationUnset ?? false,
    gdpRubarsSnapshotSY395: c.simple.gdpRubars,
    gdpRubarsRescaled: scale(c.simple.gdpRubars, f),
    institutionRevenueRubarsRescaled: scale(sum("revenueRubarsPerYearMid"), f),
    institutionJobsRescaled: scale(sum("employment"), f),
    shadowGdpRubarsRescaled: scale(summary?.gdpDecomposition?.shadowGdpRubarsModeled, f),
    note: f === 0 ? "No standing buildings/jobs: population/GDP/economy/movement rescale to 0 until mayor commissions housing (no auto-housing)."
      : f == null ? "Population unset/fog: starts fresh from housing capacity; absolutes unscaled until reference exists."
      : "Scaled consistently by beds/reference population; per-capita preserved.",
  };
});

const flowTotal = (rows, aKey, bKey, vKey) =>
  Math.round(rows.reduce((s, r) => {
    const f = flowFactor(r[aKey], r[bKey]);
    return s + (f == null ? 0 : (r[vKey] ?? 0) * f);
  }, 0));

const out = {
  schemaVersion: 1,
  generatedBy: "scripts/rescale-to-capacity.mjs",
  rule: rescale.rule, warning: rescale.warning,
  realm: {
    populationBeds: cities.reduce((s, c) => s + c.population, 0),
    referencePopulationMidMeasured: movement.summary.realmPopulationMidMeasured,
    gdpRubarsSnapshotSY395: world.realmGdpRubarsKnown,
    gdpRubarsRescaled: cities.reduce((s, c) => s + (c.gdpRubarsRescaled ?? 0), 0),
    shadowGdpRubarsRescaled: cities.reduce((s, c) => s + (c.shadowGdpRubarsRescaled ?? 0), 0),
    touristTripsIntercityRescaled: flowTotal(movement.touristFlows, "originCityId", "destinationCityId", "tripsPerYearModeled"),
    grossMigrantsRescaled: flowTotal(movement.migrationFlows, "originCityId", "destinationCityId", "grossMigrantsPerYearModeled"),
    outCommutersRescaled: flowTotal(movement.commutingMatrix.filter((r) => r.residenceCityId !== r.workCityId), "residenceCityId", "workCityId", "workersModeled"),
  },
  cities,
};
writeFileSync(new URL("../lib/world/rescaled.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
console.log(`rescaled: pop ${out.realm.populationBeds} beds, GDP ${out.realm.gdpRubarsRescaled} R (snapshot ${out.realm.gdpRubarsSnapshotSY395}), tourist ${out.realm.touristTripsIntercityRescaled}, migrants ${out.realm.grossMigrantsRescaled}, out-commuters ${out.realm.outCommutersRescaled}`);
