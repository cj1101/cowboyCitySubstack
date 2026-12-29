// Enriches lib/world/economy.json: labor, housing, public finance,
// external trade per city + institution depth. Modeled, confidence-flagged.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const R = (p) => JSON.parse(readFileSync(resolve(process.cwd(), p), "utf8"));
const world = R("lib/world/world-state.json");
const buildings = R("lib/world/buildings.json").buildings;
const eco = R("lib/world/economy.json");
const mid = (v) => Array.isArray(v) ? (v[0] + v[1]) / 2 : v;

// Institution depth
for (const i of eco.institutions) {
  i.wageBillRubars = Math.round(i.operatingCostRubars * 0.55);
  i.avgWageRubars = i.employment ? Math.round(i.wageBillRubars / i.employment) : null;
  i.ownership = i.sector === "public-administration" ? "public" : i.scale === "landmark" ? "mixed" : "private";
  i.supplierSectors = { "hospitality-food": ["agriculture", "transport-logistics"], "sport-entertainment": ["transport-logistics", "media"], manufacturing: ["energy", "raw materials"], "retail-trade": ["manufacturing", "agriculture"], "tourism-culture": ["hospitality-food", "transport-logistics"] }[i.sector] ?? ["mixed-services"];
  i.depthConfidence = "low";
}

eco.cities = world.cities.map((c) => {
  const gdp = c.simple.gdpRubars ?? null;
  const pop = mid(c.stats.populationSimulatedRange?.value ?? null);
  const inst = eco.institutions.filter((i) => i.cityId === c.id);
  const jobs = inst.reduce((s, i) => s + i.employment, 0);
  const homes = buildings.filter((b) => b.cityId === c.id && ["house", "apartment"].includes(b.type) && b.status === "standing");
  const capacity = homes.reduce((s, b) => s + (b.simEffects?.populationCapacity ?? 0), 0);
  const rev = mid(c.stats.annualRevenueBandRubars?.value ?? null);
  const debt = mid(c.stats.debtBandRubars?.value ?? null);
  const treasury = mid(c.stats.treasuryBandRubars?.value ?? null);
  const tradeOut = eco.materialFlows.filter((f) => f.fromCityId === c.id).reduce((s, f) => s + f.annualValueRubarsModeled, 0);
  const tradeIn = eco.materialFlows.filter((f) => f.toCityId === c.id).reduce((s, f) => s + f.annualValueRubarsModeled, 0);
  return {
    cityId: c.id, city: c.name, gdpRubars: gdp,
    labor: { registeredJobs: jobs, populationMid: pop ? Math.round(pop) : null,
      registeredEmploymentSharePct: pop ? +(100 * jobs / pop).toFixed(2) : null,
      avgWageRubars: jobs ? Math.round(inst.reduce((s, i) => s + i.wageBillRubars, 0) / jobs) : null,
      confidence: "low", note: "Registered institutions only; informal labor in residual." },
    housing: { registeredHomes: homes.length, registeredCapacity: capacity,
      capacityVsPopulationPct: pop && capacity ? +(100 * capacity / pop).toFixed(2) : null,
      confidence: "low", note: "Registry seed only; world scan will register actual housing stock." },
    publicFinance: { annualRevenueMidRubars: rev ? Math.round(rev) : null,
      treasuryMidRubars: treasury ? Math.round(treasury) : null,
      debtMidRubars: debt ? Math.round(debt) : null,
      debtToGdpPct: gdp && debt != null ? +(100 * debt / gdp).toFixed(1) : null,
      creditRating: c.stats.creditRating?.value ?? null,
      confidence: "low", visibility: "reported" },
    externalTrade: { exportsModeledRubars: tradeOut, importsModeledRubars: tradeIn,
      balanceModeledRubars: tradeOut - tradeIn,
      tradeOpennessPctGdp: gdp ? +(100 * (tradeOut + tradeIn) / gdp).toFixed(2) : null,
      confidence: "low", note: "Gravity-modeled inter-city flows; extra-realm trade unmeasured." },
  };
});
writeFileSync(resolve(process.cwd(), "lib/world/economy.json"), JSON.stringify(eco, null, 1));
console.log(`enriched cities=${eco.cities.length} institutions=${eco.institutions.length}`);
