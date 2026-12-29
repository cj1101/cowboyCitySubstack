// Builds lib/world/movement.json — tourist origin/destination flows,
// immigrant movement (gross + net + drivers), citizen work-location /
// commuting matrix, and location-data layers (density proxy, district
// allocation, institution locations, transport nodes, corridors).
//
// Seeded ONLY from committed static data: lib/world/world-state.json
// (population ranges, culture, stability, compatibility), economy.json
// (institutions, tourist/local splits, wages, trade routes, residuals),
// buildings.json (registry, districts, transport buildings).
//
// Honesty rules (SPEC: fog of war; modeled != canon):
//  - Every record carries confidence recorded|inferred|modeled and
//    visibility reported|fog. Modeled numbers are proposals for GM /
//    survey override, never canon.
//  - Fog cities (GDP/population unrecorded: Nether City, Mos Eisley,
//    H-Town) get NO invented population and NO quantified flows —
//    nulls with visibility "fog".
//  - No coordinates, distances, areas or route geometry are invented:
//    they stay null until a BlueMap/world snapshot supplies them.
//    Corridor friction uses the recorded compatibility matrix + trade
//    corridor presence as a proxy, explicitly not geographic distance.
//  - GDP decomposition CLOSES: registered institution revenue +
//    modeled shadow/illegal GDP + legal unregistered residual = GDP
//    (SY395 snapshot), exactly, per measured city. The shadow
//    component is a modeled midpoint inside a fog band — the true
//    shadow economy is fog/GM-only; only the band is reported.
//  - Flow spend/wages are subsets or transfers inside GDP, never
//    added on top of it (no double counting).
//
// Free-tier: build-time static JSON, zero runtime reads beyond the file.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const R = (p) => JSON.parse(readFileSync(resolve(process.cwd(), p), "utf8"));
const world = R("lib/world/world-state.json");
const eco = R("lib/world/economy.json");
const registry = R("lib/world/buildings.json");

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = Math.round;
const sum = (xs) => xs.reduce((s, x) => s + x, 0);
const pct = (n, d, dp = 2) => (d ? +((100 * n) / d).toFixed(dp) : null);

// --- Tunable model parameters (GM/CJ may override; survey data supersedes) ---
const P = {
  touristTripRateBase: 0.09, // intercity trips per resident-year, before culture/wage adj
  extraRealmTouristInShare: 0.08, // inbound trips from outside realm, vs measured origins
  extraRealmTouristOutShare: 0.07, // share of all destination trips leaving the realm
  spendPerTripBaseRubars: 650,
  spendPerTripLeisureRubars: 450,
  migrationOutRateBase: 0.011, // gross out-migration per resident-year
  extraRealmMigrationInShare: 0.05,
  extraRealmMigrationOutShare: 0.06,
  laborForceShare: 0.46, // of populationMid; age structure unrecorded
  wageShrinkJobs: 300, // wage reliability = registeredJobs / (jobs + this)
  shadowBandRelative: 0.35, // ±35% fog band around modeled shadow midpoint
};

const ecoCity = Object.fromEntries(eco.cities.map((c) => [c.cityId, c]));
const buildingsByCity = (id) => registry.buildings.filter((b) => b.cityId === id);
const institutionsByCity = (id) => eco.institutions.filter((i) => i.cityId === id);
const tradePair = new Map(
  eco.tradeRoutes.map((r) => [[r.originCityId, r.destinationCityId].sort().join("|"), r]),
);
const compat = (a, b) => world.compatibility?.[a]?.[b] ?? 0.7;

const stabilityScore = (s) =>
  /stable/.test(s ?? "") ? 1 : /strained/.test(s ?? "") ? 0.55 : /fragile|volatile/.test(s ?? "") ? 0.25 : 0.45;
const stabilityClass = (s) =>
  /stable/.test(s ?? "") ? "stable" : /strained/.test(s ?? "") ? "strained"
  : /fragile|volatile/.test(s ?? "") ? "fragile" : "unrecorded";

// --- City nodes -------------------------------------------------------------
const measured = [];
const fogCities = [];
for (const c of world.cities) {
  const e = ecoCity[c.id];
  const pop = e?.labor.populationMid ?? null;
  const inst = institutionsByCity(c.id);
  const bld = buildingsByCity(c.id);
  const node = {
    cityId: c.id, city: c.name, region: c.region,
    populationMid: pop,
    populationRange: c.stats.populationSimulatedRange?.value ?? null,
    gdpRubars: c.simple.gdpRubars ?? null,
    vibrancy: c.simple.vibrancy, stability: c.simple.stability,
    stabilityClass: stabilityClass(c.simple.stability),
    creditRating: c.simple.creditRating, culture: c.culture,
    registeredJobs: e?.labor.registeredJobs ?? 0,
    avgWageRubars: e?.labor.avgWageRubars ?? null,
    institutionCount: inst.length,
    registeredTouristRevenueRubars: sum(inst.map((i) => i.touristRevenueRubars)),
    registeredRevenueRubars: sum(inst.map((i) => i.revenueRubarsPerYearMid)),
    standingBuildings: bld.filter((b) => b.status === "standing").length,
    registeredBuildings: bld.length,
    tradeOpennessPctGdp: e?.externalTrade.tradeOpennessPctGdp ?? null,
    measured: pop != null && c.simple.gdpRubars != null,
  };
  (node.measured ? measured : fogCities).push(node);
}
const EXTRA = { cityId: "extra-realm", city: "Extra-realm / unrecorded origin" };
const realmPop = sum(measured.map((c) => c.populationMid));
const realmWage = (() => {
  const jobs = sum(measured.map((c) => c.registeredJobs));
  return sum(measured.map((c) => (c.avgWageRubars ?? 0) * c.registeredJobs)) / jobs;
})();
// Wage index shrunk toward 1 by registered-job sample size: a 60-job
// stadium must not make a village look like the realm's wage leader.
for (const c of measured) {
  const rel = c.registeredJobs / (c.registeredJobs + P.wageShrinkJobs);
  c.wageReliability = +rel.toFixed(3);
  c.wageIndexRaw = c.avgWageRubars ? +(c.avgWageRubars / realmWage).toFixed(3) : null;
  c.wageIndex = +(1 + ((c.wageIndexRaw ?? 1) - 1) * rel).toFixed(3);
  c.jobsPer1000Pop = +((1000 * c.registeredJobs) / c.populationMid).toFixed(2);
}

// --- Gravity / IPF ----------------------------------------------------------
// Iterative proportional fitting: seed weights -> match origin & destination
// margins exactly (to <1 person), self-flows excluded where requested.
function ipf(ids, originTotals, destTotals, weight, { excludeSelf = true } = {}) {
  const m = new Map();
  for (const a of ids) for (const b of ids) {
    if (excludeSelf && a === b) continue;
    m.set(`${a}|${b}`, Math.max(weight(a, b), 1e-9));
  }
  for (let iter = 0; iter < 300; iter++) {
    let maxErr = 0;
    for (const a of ids) {
      const row = sum(ids.filter((b) => m.has(`${a}|${b}`)).map((b) => m.get(`${a}|${b}`)));
      const f = row ? originTotals[a] / row : 0;
      maxErr = Math.max(maxErr, Math.abs(row - originTotals[a]));
      for (const b of ids) if (m.has(`${a}|${b}`)) m.set(`${a}|${b}`, m.get(`${a}|${b}`) * f);
    }
    for (const b of ids) {
      const col = sum(ids.filter((a) => m.has(`${a}|${b}`)).map((a) => m.get(`${a}|${b}`)));
      const f = col ? destTotals[b] / col : 0;
      maxErr = Math.max(maxErr, Math.abs(col - destTotals[b]));
      for (const a of ids) if (m.has(`${a}|${b}`)) m.set(`${a}|${b}`, m.get(`${a}|${b}`) * f);
    }
    if (maxErr < 0.5) break;
  }
  return m;
}
const friction = (a, b) => {
  if (a === EXTRA.cityId || b === EXTRA.cityId) return 0.55;
  const corridor = tradePair.has([a, b].sort().join("|")) ? 1.25 : 1;
  return Math.pow(compat(a, b), 2) * corridor;
};
const nameOf = (id) =>
  id === EXTRA.cityId ? EXTRA.city : world.cities.find((c) => c.id === id)?.name ?? id;


// --- Shadow sectors, crime, corruption (deterministic; fog-flagged) --------
// No dice anywhere in this layer: identical inputs always produce identical
// outputs. Shadow/crime/corruption are modeled from stability, culture,
// vibrancy, credit and lore text (government, factions, commodities,
// building purposes, institution sectors). True values are fog/GM-only;
// reported rows are modeled bands/indices, never canon. Their effects
// ripple deterministically into tourism, migration and commuting below.
const loreCorpus = (c) => {
  const w = world.cities.find((x) => x.id === c.cityId);
  const statText = ["government", "internalFactions", "commodities", "urStatus", "stability"]
    .map((k) => JSON.stringify(w?.stats?.[k]?.value ?? "")).join(" ");
  const bldText = buildingsByCity(c.cityId).map((b) => `${b.name} ${b.purpose}`).join(" ");
  const instText = institutionsByCity(c.cityId).map((i) => `${i.name} ${i.sector}`).join(" ");
  return `${c.region} ${statText} ${bldText} ${instText}`.toLowerCase();
};
const SHADOW_SECTORS = [
  ["smuggling-contraband", "Smuggling & contraband trade", 1.0, /smuggl|cartel|\bdock|\bport\b|merchant|border|pirat/],
  ["unreported-informal-trade", "Unreported informal trade", 1.6, /market|merchant|informal|bazaar|trade/],
  ["illicit-nightlife-gambling", "Illicit nightlife & gambling", 0.7, /casino|\bbar\b|nightlife|leisure|resort|hotel|dispensary|\bcafe\b/],
  ["organized-crime-extortion", "Organized crime & extortion", 0.6, /syndicate|cartel|projects|gang|mafia|extortion|thorne|interest/],
  ["corruption-rents-bribes", "Corruption rents & bribes", 0.8, /buy-off|orchestrat|contested|succession|imperial|dynastic|legitimacy|corrupt/],
  ["fraud-financial-crime", "Fraud & financial crime", 0.6, /finance|computing|checkmate|currency|kelmark|bank|tech|press|information/],
  ["unlicensed-labor-housing", "Unlicensed labor & housing", 0.9, /projects|refugee|displaced|housing|transplant|labor camp|villa|suites|retreat/],
  ["illicit-resource-extraction", "Illicit resource extraction", 0.5, /kelp|iron|farm|agriculture|timber|structure block|duplicat|mine|energy/],
  ["contraband-production-distribution", "Contraband production & distribution", 0.6, /factory|works|dispensary|production|kelp|desert|rogue|free spirit/],
  ["piracy-maritime-crime", "Piracy & maritime crime", 0.25, /\bport\b|\bdock|\bpier\b|maritime|\bship|pirat/],
];
for (const c of measured) {
  const residual = eco.residuals.find((r) => r.cityId === c.cityId);
  const registered = residual.registeredInstitutionRevenueMid;
  const creditAdj = c.creditRating === "A" ? -0.01 : c.creditRating === "CCC" ? 0.015 : c.creditRating === "B" ? 0.008 : 0;
  c.shadowDrivers = [
    ["base shadow share", 0.055],
    [`stability: ${c.stabilityClass}`, { stable: 0, strained: 0.018, fragile: 0.035, unrecorded: 0.025 }[c.stabilityClass]],
    ["low openness", +((0.5 - c.culture.openness) * 0.04).toFixed(4)],
    ["militarism / enforcement economy", +(c.culture.militarism * 0.02).toFixed(4)],
    ["low vibrancy (informality)", +(((100 - c.vibrancy) / 100) * 0.02).toFixed(4)],
    [`credit rating ${c.creditRating ?? "unrecorded"}`, creditAdj],
  ];
  let share = clamp(sum(c.shadowDrivers.map((d) => d[1])), 0.03, 0.16);
  const residualShare = (c.gdpRubars - registered) / c.gdpRubars;
  share = Math.min(share, Math.max(0.01, residualShare - 0.02));
  c.shadowShareModeled = share;
  c.shadowGdpRubarsModeled = round(c.gdpRubars * share);
  c.registeredRevenueForGdp = registered;

  // Corruption index first: it weights the corruption-rents sector.
  c.corruptionIndexModeled = round(clamp(
    16 + 240 * share
    + { stable: 0, strained: 7, fragile: 13, unrecorded: 9 }[c.stabilityClass]
    - 12 * c.culture.openness + 6 * c.culture.militarism
    - 8 * (c.vibrancy / 100) + (c.creditRating === "A" ? -5 : c.creditRating === "CCC" ? 6 : 0),
    6, 88));
  const corpus = loreCorpus(c);
  const sectorWeights = SHADOW_SECTORS.map(([id, label, base, re]) => {
    let w = base;
    if (re.test(corpus)) w *= 1.9; // lore signal present in recorded text
    if (id === "illicit-nightlife-gambling") w *= 0.5 + c.culture.leisure;
    if (id === "organized-crime-extortion") w *= 0.6 + (1 - stabilityScore(c.stability));
    if (id === "corruption-rents-bribes") w *= 0.5 + c.corruptionIndexModeled / 60;
    if (id === "unreported-informal-trade") w *= 0.7 + (1 - c.culture.openness) * 0.6;
    if (id === "fraud-financial-crime") w *= 0.6 + c.culture.grind * 0.7;
    if (id === "unlicensed-labor-housing") w *= 0.7 + c.culture.communal * 0.5;
    if (id === "smuggling-contraband") w *= 0.6 + c.culture.openness * 0.8;
    return { id, label, weight: w, loreSignal: re.test(corpus) };
  });
  const wTotal = sum(sectorWeights.map((x) => x.weight));
  // Integer allocation (largest remainder) so sectors sum to shadow GDP exactly.
  const raw = sectorWeights.map((x) => (c.shadowGdpRubarsModeled * x.weight) / wTotal);
  const alloc = raw.map(Math.floor);
  let remainder = c.shadowGdpRubarsModeled - sum(alloc);
  const order = raw.map((v, i) => [v - alloc[i], i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; remainder > 0; k++, remainder--) alloc[order[k % order.length][1]]++;
  c.shadowSectors = sectorWeights.map((x, i) => ({
    sectorId: x.id, sector: x.label,
    gdpRubarsModeled: alloc[i],
    shareOfShadowPctModeled: pct(alloc[i], c.shadowGdpRubarsModeled, 1),
    shareOfGdpPctModeled: pct(alloc[i], c.gdpRubars, 2),
    loreSignalPresent: x.loreSignal,
    confidence: "modeled", visibility: "fog", canon: false,
    basis: x.loreSignal
      ? "Lore text (government/factions/commodities/buildings/institutions) signals this sector; size is modeled, true value fog."
      : "No specific lore signal; baseline modeled presence only, true value fog.",
  })).sort((a, b) => b.gdpRubarsModeled - a.gdpRubarsModeled);

  // Crime: reported rates are modeled estimates (visibility reported);
  // true victimization is fog and shown only as a band via reporting rate.
  const unemploymentProxy = 1 - clamp(0.88 + 0.05 * stabilityScore(c.stability) + 0.03 * (c.vibrancy / 100), 0.85, 0.97);
  c.crimeIndexModeled = round(clamp(
    14 + 260 * share
    + { stable: 0, strained: 9, fragile: 18, unrecorded: 11 }[c.stabilityClass]
    + 14 * unemploymentProxy + 8 * (1 - c.vibrancy / 100) - 6 * c.culture.militarism,
    5, 92));
  const totalPer1000 = +(16 + 0.55 * c.crimeIndexModeled).toFixed(1);
  const violentShare = clamp(0.1 + 0.12 * (1 - stabilityScore(c.stability)) + 0.05 * c.culture.militarism, 0.08, 0.3);
  const reportingRate = clamp(0.68 - 0.0035 * c.corruptionIndexModeled
    + 0.12 * stabilityScore(c.stability), 0.3, 0.78);
  const clearance = clamp(0.62 - 0.003 * c.corruptionIndexModeled
    - 0.1 * (1 - stabilityScore(c.stability)) + 0.05 * c.culture.militarism, 0.18, 0.72);
  const publicRevenue = ecoCity[c.cityId]?.publicFinance.annualRevenueMidRubars ?? null;
  const leakagePct = clamp(c.corruptionIndexModeled * 0.14, 0.8, 14);
  c.crime = {
    crimeIndexModeled: c.crimeIndexModeled,
    reportedCrimePer1000ResidentsModeled: totalPer1000,
    violentCrimePer1000Modeled: +(totalPer1000 * violentShare).toFixed(1),
    propertyCrimePer1000Modeled: +(totalPer1000 * 0.46).toFixed(1),
    organizedCrimeIncidentsPer100kModeled: round(20 + 2.4 * c.crimeIndexModeled * share * 10),
    smugglingSeizuresPer100kModeled: round(8 + 90 * share * (corpus.match(/\bport\b|\bdock|coast|\bbay\b|merchant|trade/) ? 1.6 : 0.8)),
    fraudCasesPer100kModeled: round(30 + 1.8 * c.crimeIndexModeled * (0.5 + c.culture.grind)),
    contrabandCasesPer100kModeled: round(40 + 2.2 * c.crimeIndexModeled),
    corruptionCasesPer100kModeled: round(4 + 0.9 * c.corruptionIndexModeled),
    clearanceRatePctModeled: +(100 * clearance).toFixed(1),
    policePer1000ResidentsModeled: +(1.1 + 2.1 * c.culture.militarism
      + 0.012 * c.crimeIndexModeled).toFixed(2),
    incarcerationPer100kModeled: round(totalPer1000 * clearance * 9 * (0.65 + 0.7 * c.culture.militarism)),
    reportingRatePctModeled: +(100 * reportingRate).toFixed(1),
    trueVictimizationPer1000BandFog: [
      +(totalPer1000 / Math.min(0.95, reportingRate * 1.2)).toFixed(1),
      +(totalPer1000 / Math.max(0.15, reportingRate * 0.8)).toFixed(1),
    ],
    confidence: "modeled", visibility: "reported", canon: false,
    fogNote: "True victimization (dark figure) is fog; only the modeled band above is reported. Reported rates are modeled estimates, not recorded statistics.",
  };
  c.corruption = {
    corruptionIndexModeled: c.corruptionIndexModeled,
    bribeIncidencePctTransactionsModeled: +(c.corruptionIndexModeled * 0.28).toFixed(1),
    procurementLeakagePctPublicRevenueModeled: +leakagePct.toFixed(1),
    procurementLeakageRubarsModeled: publicRevenue ? round(publicRevenue * leakagePct / 100) : null,
    publicRevenueMidRubars: publicRevenue,
    judicialIndependenceIndexModeled: round(clamp(88 - 0.75 * c.corruptionIndexModeled
      + 10 * stabilityScore(c.stability), 8, 96)),
    policeIntegrityIndexModeled: round(clamp(90 - 0.8 * c.corruptionIndexModeled
      + 6 * c.culture.militarism, 8, 96)),
    regulatoryCaptureIndexModeled: round(clamp(0.85 * c.corruptionIndexModeled
      + 10 * c.culture.grind, 5, 95)),
    nepotismIndexModeled: round(clamp(0.7 * c.corruptionIndexModeled
      + 18 * c.culture.tradition, 5, 95)),
    confidence: "modeled", visibility: "fog", canon: false,
    fogNote: "Corruption is simulated, not observed: indices are modeled and fog-flagged. Procurement leakage is a transfer inside public revenue/shadow rents, never added to GDP.",
  };
  // Deterministic ripple multipliers consumed by the flow models below.
  c.ripples = {
    tourismAttractivenessMultiplier: +(1 - 0.2 * (c.crimeIndexModeled / 100)
      - 0.1 * (c.corruptionIndexModeled / 100)).toFixed(4),
    migrationPushRateAdd: +(0.0016 * (c.crimeIndexModeled / 100)
      + 0.0012 * (c.corruptionIndexModeled / 100)).toFixed(5),
    migrationPullPenalty: +(0.08 * ((c.crimeIndexModeled + c.corruptionIndexModeled) / 200)).toFixed(4),
    commutingWorkPullMultiplier: +(1 - 0.08 * (c.corruptionIndexModeled / 100)).toFixed(4),
    confidence: "modeled", canon: false,
    basis: "Fixed deterministic coefficients (no dice): crime/corruption damp tourism attractiveness and work-city pull, raise migration push, lower migration pull.",
  };
}
// Fog cities: qualitative shadow-sector presence from lore only, no sizes.
for (const c of fogCities) {
  const corpus = loreCorpus(c);
  c.shadowSectors = SHADOW_SECTORS.map(([id, label, , re]) => ({
    sectorId: id, sector: label, gdpRubarsModeled: null,
    shareOfShadowPctModeled: null, shareOfGdpPctModeled: null,
    loreSignalPresent: re.test(corpus),
    confidence: re.test(corpus) ? "inferred" : "modeled",
    visibility: "fog", canon: false,
    basis: "Fog city: GDP unrecorded, so sector presence is lore-inferred only and size is never invented.",
  })).filter((x) => x.loreSignalPresent);
  c.crime = null;
  c.corruption = null;
  c.ripples = null;
}
const shadowSectorRows = [...measured, ...fogCities].flatMap((c) =>
  c.shadowSectors.map((x) => ({ cityId: c.cityId, city: c.city, ...x })));

// --- GDP decomposition (closes exactly; shadow = modeled, fog-banded) ------
function gdpDecomposition(c) {
  if (!c.measured) {
    return {
      gdpRubarsSY395: null, registeredInstitutionRevenueRubars: c.registeredRevenueRubars,
      shadowGdpRubarsModeled: null, shadowSharePctModeled: null, shadowBandRubars: null,
      legalUnregisteredResidualRubars: null, componentsSumRubars: null, closes: null,
      confidence: "modeled", visibility: "fog",
      note: "GDP unrecorded (fog). Registered institution revenue is shown for scale only; no decomposition is invented.",
    };
  }
  const registered = c.registeredRevenueForGdp;
  const drivers = c.shadowDrivers;
  const shadow = c.shadowGdpRubarsModeled;
  const legalResidual = c.gdpRubars - registered - shadow;
  return {
    gdpRubarsSY395: c.gdpRubars,
    registeredInstitutionRevenueRubars: registered,
    registeredSharePct: pct(registered, c.gdpRubars, 3),
    shadowGdpRubarsModeled: shadow,
    shadowSharePctModeled: pct(shadow, c.gdpRubars),
    shadowBandRubars: [round(shadow * (1 - P.shadowBandRelative)), round(shadow * (1 + P.shadowBandRelative))],
    legalUnregisteredResidualRubars: legalResidual,
    legalUnregisteredSharePct: pct(legalResidual, c.gdpRubars),
    componentsSumRubars: registered + shadow + legalResidual,
    closes: registered + shadow + legalResidual === c.gdpRubars,
    shadowDrivers: drivers.map(([driver, contribution]) => ({ driver, shareContribution: contribution })),
    confidence: "modeled", visibility: "fog",
    note: "Components sum to GDP exactly at the modeled shadow midpoint. Shadow = illegal + deliberately unreported activity; legal informal/household activity sits in the legal residual. True shadow GDP is fog/GM-only — only this modeled band is reported, and it is not canon.",
  };
}

// --- Tourism ----------------------------------------------------------------
const landmarkIntensity = (c) => {
  const bld = buildingsByCity(c.cityId).filter((b) => b.status === "standing");
  const draws = bld.filter((b) => ["landmark", "stadium", "temple"].includes(b.type)).length;
  return draws / Math.max(1, bld.length);
};
for (const c of measured) {
  c.tripRate = +clamp(
    P.touristTripRateBase + 0.08 * c.culture.leisure + 0.04 * c.culture.openness
      - 0.02 * c.culture.grind + 0.03 * clamp(c.wageIndex - 1, -0.5, 0.5),
    0.05, 0.3,
  ).toFixed(4);
  c.outboundTrips = round(c.populationMid * c.tripRate);
  c.attractivenessIndex = +(
    0.35 * c.culture.leisure + 0.25 * (c.vibrancy / 100)
    + 0.2 * c.culture.openness + 0.2 * landmarkIntensity(c)
  ).toFixed(4);
  c.spendPerTripRubars = round(P.spendPerTripBaseRubars + P.spendPerTripLeisureRubars * c.culture.leisure);
  c.avgStayNights = +(2 + 3 * c.culture.leisure).toFixed(1);
}
const measuredOutbound = sum(measured.map((c) => c.outboundTrips));
const extraInTrips = round(measuredOutbound * P.extraRealmTouristInShare);
const totalTrips = measuredOutbound + extraInTrips;
const tourRevTotal = sum(measured.map((c) => c.registeredTouristRevenueRubars));
const indexWeights = measured.map((c) => c.attractivenessIndex * Math.sqrt(c.populationMid));
const indexWeightTotal = sum(indexWeights);
measured.forEach((c, i) => {
  // Anchor destination share partly on registered tourist revenue, shrunk
  // by institution count so one stadium cannot dominate a small city.
  const reliability = c.institutionCount / (c.institutionCount + 2);
  const anchorWeight = 0.45 * reliability;
  c.destinationShareRaw = c.ripples.tourismAttractivenessMultiplier * (
    (1 - anchorWeight) * (indexWeights[i] / indexWeightTotal)
    + anchorWeight * (tourRevTotal ? c.registeredTouristRevenueRubars / tourRevTotal : 0));
});
const destShareTotal = sum(measured.map((c) => c.destinationShareRaw));
for (const c of measured) {
  c.inboundTrips = round(totalTrips * (1 - P.extraRealmTouristOutShare) * (c.destinationShareRaw / destShareTotal));
}
// Capacity guard: modeled inbound trips never exceed 60% of resident
// population (event/retreat cities can approach it; a ceased civilization
// cannot host twice its population). Excess redistributes by share.
for (let pass = 0; pass < 5; pass++) {
  let excess = 0;
  for (const c of measured) {
    const cap = round(0.6 * c.populationMid);
    if (c.inboundTrips > cap) { excess += c.inboundTrips - cap; c.inboundTrips = cap; }
  }
  if (!excess) break;
  const open = measured.filter((c) => c.inboundTrips < round(0.6 * c.populationMid));
  const openShare = sum(open.map((c) => c.destinationShareRaw));
  for (const c of open) c.inboundTrips += round(excess * (c.destinationShareRaw / openShare));
}
const touristIds = [...measured.map((c) => c.cityId), EXTRA.cityId];
const touristOriginTotals = Object.fromEntries([
  ...measured.map((c) => [c.cityId, c.outboundTrips]), [EXTRA.cityId, extraInTrips],
]);
const touristDestTotals = Object.fromEntries([
  ...measured.map((c) => [c.cityId, c.inboundTrips]),
  [EXTRA.cityId, totalTrips - sum(measured.map((c) => c.inboundTrips))],
]);
const popOf = (id) => measured.find((c) => c.cityId === id)?.populationMid ?? realmPop * 0.05;
const touristMatrix = ipf(touristIds, touristOriginTotals, touristDestTotals,
  (a, b) => Math.sqrt(popOf(a) * popOf(b)) * friction(a, b));

const PURPOSE_BY_SECTOR = {
  "sport-entertainment": "sport-events", "tourism-culture": "culture-landmarks",
  "culture-religion": "culture-landmarks", "hospitality-food": "leisure-hospitality",
  "mixed-services": "leisure-hospitality", "retail-trade": "business-trade",
  manufacturing: "business-trade", "transport-logistics": "business-trade",
  "utilities-infrastructure": "business-trade", "public-administration": "civic-services",
  education: "civic-services", health: "civic-services",
};
const realmPurposeMix = (() => {
  const mix = {};
  for (const i of eco.institutions) {
    const k = PURPOSE_BY_SECTOR[i.sector] ?? "leisure-hospitality";
    mix[k] = (mix[k] ?? 0) + i.touristRevenueRubars;
  }
  const t = sum(Object.values(mix));
  return Object.fromEntries(Object.entries(mix).map(([k, v]) => [k, v / t]));
})();
function purposeMix(c) {
  // Sector mix of registered tourist revenue, shrunk toward the realm mix
  // by institution count: one registered stadium must not make a retreat
  // city 100% sport tourism.
  const mix = {};
  for (const i of institutionsByCity(c.cityId)) {
    const k = PURPOSE_BY_SECTOR[i.sector] ?? "leisure-hospitality";
    mix[k] = (mix[k] ?? 0) + i.touristRevenueRubars;
  }
  const t = sum(Object.values(mix));
  const w = t ? c.institutionCount / (c.institutionCount + 3) : 0;
  const keys = new Set([...Object.keys(mix), ...Object.keys(realmPurposeMix)]);
  return Object.fromEntries([...keys].map((k) => [
    k, +(100 * (w * (t ? (mix[k] ?? 0) / t : 0) + (1 - w) * (realmPurposeMix[k] ?? 0))).toFixed(1),
  ]));
}
function seasonality(c) {
  // Modeled index (100 = average quarter). Leisure/retreat cities peak in
  // the warm quarter; grind/sport cities are flatter (event calendar).
  const warm = 100 + round(38 * c.culture.leisure - 10 * c.culture.grind);
  const cold = 100 - round(30 * c.culture.leisure) + (/winter/i.test(c.region) ? 18 : 0);
  const shoulder = round((400 - warm - cold) / 2);
  return { q1Index: cold, q2Index: shoulder, q3Index: warm, q4Index: 400 - warm - cold - shoulder };
}

const touristFlows = [];
for (const [key, v] of touristMatrix) {
  const [a, b] = key.split("|");
  const dest = measured.find((c) => c.cityId === b);
  const trips = round(v);
  touristFlows.push({
    id: `tour-${a}-${b}`, originCityId: a, origin: nameOf(a),
    destinationCityId: b, destination: nameOf(b),
    tripsPerYearModeled: trips,
    shareOfOriginOutboundPct: pct(trips, touristOriginTotals[a]),
    shareOfDestinationInboundPct: pct(trips, touristDestTotals[b]),
    visitorSpendRubarsModeled: dest ? trips * dest.spendPerTripRubars : null,
    avgStayNightsModeled: dest?.avgStayNights ?? null,
    confidence: "modeled", visibility: "reported", canon: false,
    basis: "Gravity/IPF: origin trip rate (population, leisure/openness/grind, shrunk wage) x destination attractiveness anchored on registered tourist revenue; friction = compatibility + trade-corridor proxy (no recorded distances).",
  });
}
touristFlows.sort((x, y) => y.tripsPerYearModeled - x.tripsPerYearModeled);
// Intra-city (domestic) tourism, kept out of the intercity matrix.
const domesticTourism = measured.map((c) => ({
  cityId: c.cityId, city: c.city,
  localTripsPerYearModeled: round(c.populationMid * (0.1 + 0.15 * c.culture.leisure)),
  confidence: "modeled", visibility: "reported", canon: false,
  basis: "Modeled local leisure trips; excluded from intercity origin/destination matrix.",
}));

// --- Migration (immigrant movement: gross, net, drivers) --------------------
for (const c of measured) {
  const push = [
    ["base churn", P.migrationOutRateBase],
    [`stability: ${c.stabilityClass}`, { stable: 0, strained: 0.003, fragile: 0.006, unrecorded: 0.002 }[c.stabilityClass]],
    ["low vibrancy", c.vibrancy < 30 ? 0.003 : c.vibrancy < 50 ? 0.0015 : 0],
    ["below-realm wage (shrunk)", c.wageIndex < 0.85 ? 0.002 : c.wageIndex < 0.95 ? 0.001 : 0],
    ["recorded displacement signal", c.cityId === "smurf-village" ? 0.01 : 0],
    ["crime/corruption ripple", c.ripples.migrationPushRateAdd],
  ];
  c.pushDrivers = push.map(([driver, rateContribution]) => ({ driver, rateContribution }));
  c.outMigrationRate = +clamp(sum(push.map((d) => d[1])), 0.004, 0.03).toFixed(4);
  c.grossOutMigrants = round(c.populationMid * c.outMigrationRate);
  c.pullIndex = +(
    0.3 * clamp(c.wageIndex, 0.5, 1.5) / 1.5 + 0.25 * (c.vibrancy / 100)
    + 0.2 * c.culture.openness + 0.15 * stabilityScore(c.stability)
    + 0.1 * c.culture.leisure - c.ripples.migrationPullPenalty
  ).toFixed(4);
}
const measuredOutMig = sum(measured.map((c) => c.grossOutMigrants));
const extraInMig = round(measuredOutMig * P.extraRealmMigrationInShare);
const totalMig = measuredOutMig + extraInMig;
const pullWeights = measured.map((c) => Math.pow(c.populationMid, 0.85) * (0.2 + 0.8 * c.pullIndex));
const pullTotal = sum(pullWeights);
measured.forEach((c, i) => {
  c.grossInMigrants = round(totalMig * (1 - P.extraRealmMigrationOutShare) * (pullWeights[i] / pullTotal));
});
const migOriginTotals = Object.fromEntries([
  ...measured.map((c) => [c.cityId, c.grossOutMigrants]), [EXTRA.cityId, extraInMig],
]);
const migDestTotals = Object.fromEntries([
  ...measured.map((c) => [c.cityId, c.grossInMigrants]),
  [EXTRA.cityId, totalMig - sum(measured.map((c) => c.grossInMigrants))],
]);
const migMatrix = ipf(touristIds, migOriginTotals, migDestTotals,
  (a, b) => Math.sqrt(popOf(a) * popOf(b)) * friction(a, b));
const migrationFlows = [];
for (const [key, v] of migMatrix) {
  const [a, b] = key.split("|");
  const reverse = migMatrix.get(`${b}|${a}`) ?? 0;
  migrationFlows.push({
    id: `mig-${a}-${b}`, originCityId: a, origin: nameOf(a),
    destinationCityId: b, destination: nameOf(b),
    grossMigrantsPerYearModeled: round(v),
    netTowardDestinationModeled: round(v - reverse),
    shareOfOriginOutflowPct: pct(round(v), migOriginTotals[a]),
    confidence: "modeled", visibility: "reported", canon: false,
    basis: "Gravity/IPF: origin push rate (stability, vibrancy, shrunk wage, recorded displacement) x destination pull (shrunk wage, vibrancy, openness, stability, leisure); friction = compatibility + trade-corridor proxy.",
  });
}
migrationFlows.sort((x, y) => y.grossMigrantsPerYearModeled - x.grossMigrantsPerYearModeled);

// --- Commuting / where citizens work ----------------------------------------
for (const c of measured) {
  c.workforceModeled = round(c.populationMid * P.laborForceShare);
  c.employmentRateModeled = +clamp(
    0.88 + 0.05 * stabilityScore(c.stability) + 0.03 * (c.vibrancy / 100), 0.85, 0.97,
  ).toFixed(3);
  c.employedResidentsModeled = round(c.workforceModeled * c.employmentRateModeled);
  // Larger cities retain more of their own workers. Cascadia's recorded
  // railway/bedroom-community signal lowers self-containment (magnitude modeled).
  c.selfContainmentPctModeled = +clamp(
    (0.92 + 0.025 * Math.log10(Math.max(1, c.populationMid / 1000))
      - (c.cityId === "cascadia" ? 0.03 : 0)) * 100, 88, 98.5,
  ).toFixed(1);
  c.outCommutersModeled = round(c.employedResidentsModeled * (1 - c.selfContainmentPctModeled / 100));
}
const commutingMatrix = [];
const inCommuters = Object.fromEntries(measured.map((c) => [c.cityId, 0]));
for (const a of measured) {
  const weights = measured.filter((b) => b.cityId !== a.cityId).map((b) => ({
    b, w: Math.pow(b.employedResidentsModeled, 0.7)
      * Math.pow(clamp(b.wageIndex, 0.5, 1.5), 1.5)
      * (0.7 + 0.3 * (b.vibrancy / 100)) * b.ripples.commutingWorkPullMultiplier
      * Math.pow(compat(a.cityId, b.cityId), 3)
      * (tradePair.has([a.cityId, b.cityId].sort().join("|")) ? 1.25 : 1),
  }));
  const wTotal = sum(weights.map((x) => x.w));
  let allocated = 0;
  const rows = weights.map(({ b, w }) => {
    const n = round(a.outCommutersModeled * (w / wTotal));
    allocated += n;
    return { b, n };
  });
  // Rounding residual goes to the largest destination so rows close exactly.
  rows.sort((x, y) => y.n - x.n);
  if (rows.length) rows[0].n += a.outCommutersModeled - allocated;
  for (const { b, n } of rows) {
    inCommuters[b.cityId] += n;
    commutingMatrix.push({
      id: `commute-${a.cityId}-${b.cityId}`,
      residenceCityId: a.cityId, residenceCity: a.city,
      workCityId: b.cityId, workCity: b.city, workersModeled: n,
      shareOfResidenceEmployedPct: pct(n, a.employedResidentsModeled),
      confidence: "modeled", visibility: "reported", canon: false,
      basis: "Gravity allocation of modeled out-commuters by work-city job mass, shrunk wage, vibrancy, compatibility and trade-corridor proxy. No recorded commute distances exist.",
    });
  }
  commutingMatrix.push({
    id: `commute-${a.cityId}-${a.cityId}`,
    residenceCityId: a.cityId, residenceCity: a.city,
    workCityId: a.cityId, workCity: a.city,
    workersModeled: a.employedResidentsModeled - a.outCommutersModeled,
    shareOfResidenceEmployedPct: pct(a.employedResidentsModeled - a.outCommutersModeled, a.employedResidentsModeled),
    confidence: "modeled", visibility: "reported", canon: false,
    basis: "Self-containment modeled from city size (Cascadia adjusted for its recorded railway/bedroom-community signal).",
  });
}
commutingMatrix.sort((x, y) => y.workersModeled - x.workersModeled);
for (const c of measured) {
  c.inCommutersModeled = inCommuters[c.cityId];
  c.daytimeWorkersModeled = c.employedResidentsModeled - c.outCommutersModeled + c.inCommutersModeled;
  c.avgVisitorsPresentModeled = round((c.inboundTrips * c.avgStayNights) / 365);
  c.avgResidentsTravelingModeled = round((c.outboundTrips * 3.5) / 365);
  c.daytimePopulationModeled = c.populationMid - c.outCommutersModeled + c.inCommutersModeled
    + c.avgVisitorsPresentModeled - c.avgResidentsTravelingModeled;
}

// --- Location layers ----------------------------------------------------------
const districtRows = [];
const DISTRICT_WEIGHTS = [
  [/dense|projects|towers|bounded/i, 3, 1.2], [/ruin|swamp|halfway/i, 0.1, 0.2],
  [/airport/i, 0.15, 1.6], [/suburban|villa|suites|neighborhood/i, 1.2, 0.5],
  [/civic|commercial|downtown|northeast/i, 0.8, 2], [/leisure|resort|coast|oceanfront|retreat/i, 0.7, 2],
  [/dock|port|bay/i, 0.8, 1.6], [/bar|cafe|dispensary/i, 0.5, 1.8],
  [/anchor|quiet|surveillance/i, 1.4, 0.7], [/grid|park/i, 1.5, 1],
  [/palace|fortress|tribunal|royal/i, 0.4, 1.4], [/winter/i, 1, 0.8],
];
for (const c of [...measured, ...fogCities]) {
  const entry = registry.cities.find((x) => x.cityId === c.cityId);
  const districts = entry?.districts ?? [];
  const rows = districts.length
    ? districts.map((d) => {
        const hit = DISTRICT_WEIGHTS.find(([re]) => re.test(`${d.name} ${d.note}`));
        return { ...d, popWeight: hit?.[1] ?? 1, activityWeight: hit?.[2] ?? 1 };
      })
    : [{ name: "Citywide (districts unrecorded)", note: "No district split in the building registry.", confidence: "inferred", polygon: null, popWeight: 1, activityWeight: 1 }];
  const wTotal = sum(rows.map((r) => r.popWeight));
  const aTotal = sum(rows.map((r) => r.activityWeight));
  for (const d of rows) {
    districtRows.push({
      cityId: c.cityId, city: c.city, district: d.name, note: d.note,
      existenceConfidence: d.confidence, polygon: null,
      populationSharePctModeled: c.measured ? pct(d.popWeight, wTotal, 1) : null,
      populationModeled: c.measured ? round(c.populationMid * (d.popWeight / wTotal)) : null,
      activitySharePctModeled: c.measured ? pct(d.activityWeight, aTotal, 1) : null,
      confidence: "modeled", visibility: c.measured ? "reported" : "fog", canon: false,
      basis: "District existence/note from building registry; population/activity allocation is a keyword-heuristic model until a world scan supplies blocks or polygons. Polygon stays null — never invented.",
    });
  }
}

const institutionLocations = eco.institutions.map((i) => ({
  institutionId: i.id, name: i.name, cityId: i.cityId, city: i.city,
  sector: i.sector, buildingType: i.buildingType, scale: i.scale,
  employmentRegistered: i.employment,
  touristRevenueRubars: i.touristRevenueRubars, touristRevenuePct: i.touristRevenuePct,
  district: null, coordinates: null,
  locationConfidence: "city-recorded; exact site unknown",
  confidence: i.confidence === "uncertain" ? "inferred" : i.confidence,
  visibility: "reported", canon: i.confidence === "recorded",
  basis: "Building-registry institution; city is recorded/inferred, district and coordinates await a BlueMap/world snapshot.",
}));

const transportNodes = registry.buildings
  .filter((b) => b.type === "port" || b.type === "infrastructure" || /airport|railway|metro|station|pier/i.test(b.name))
  .map((b) => ({
    buildingId: b.id, name: b.name, cityId: b.cityId, city: b.city, type: b.type,
    status: b.status, purpose: b.purpose, coordinates: b.coordinates,
    registryConfidence: b.confidence,
    confidence: b.confidence === "uncertain" ? "inferred" : b.confidence,
    visibility: "reported", canon: b.confidence === "recorded",
  }));

// Corridors: every city pair; quantified only where both ends are measured.
const flowLookup = (rows, a, b, field) =>
  rows.find((r) => r.originCityId === a && r.destinationCityId === b)?.[field] ?? 0;
const commuteLookup = (a, b) =>
  commutingMatrix.find((r) => r.residenceCityId === a && r.workCityId === b)?.workersModeled ?? 0;
const corridors = [];
const allNodes = [...measured, ...fogCities];
for (let i = 0; i < allNodes.length; i++) for (let j = i + 1; j < allNodes.length; j++) {
  const a = allNodes[i], b = allNodes[j];
  const quantified = a.measured && b.measured;
  const route = tradePair.get([a.cityId, b.cityId].sort().join("|")) ?? null;
  const tourist = quantified
    ? flowLookup(touristFlows, a.cityId, b.cityId, "tripsPerYearModeled")
      + flowLookup(touristFlows, b.cityId, a.cityId, "tripsPerYearModeled") : null;
  const migrants = quantified
    ? flowLookup(migrationFlows, a.cityId, b.cityId, "grossMigrantsPerYearModeled")
      + flowLookup(migrationFlows, b.cityId, a.cityId, "grossMigrantsPerYearModeled") : null;
  const commuters = quantified
    ? commuteLookup(a.cityId, b.cityId) + commuteLookup(b.cityId, a.cityId) : null;
  const people = quantified ? tourist + migrants + commuters : null;
  corridors.push({
    id: `corridor-${a.cityId}-${b.cityId}`,
    cityAId: a.cityId, cityA: a.city, cityBId: b.cityId, cityB: b.city,
    compatibility: compat(a.cityId, b.cityId),
    tradeRouteId: route?.id ?? null,
    tradeValueRubarsModeled: route?.annualValueRubarsModeled ?? null,
    tradeGoods: route?.goods ?? null,
    touristTripsBothWaysModeled: tourist,
    grossMigrantsBothWaysModeled: migrants,
    commutersBothWaysModeled: commuters,
    combinedPeopleFlowModeled: people,
    corridorClass: !quantified ? "fog-unquantified"
      : tourist >= migrants + commuters ? "tourist-led"
      : commuters >= migrants ? "commuter-led" : "migration-led",
    geometry: null, mode: "unknown — no recorded route geometry or mode split",
    transportNodesA: transportNodes.filter((t) => t.cityId === a.cityId && t.status === "standing").map((t) => t.name),
    transportNodesB: transportNodes.filter((t) => t.cityId === b.cityId && t.status === "standing").map((t) => t.name),
    confidence: "modeled", visibility: quantified ? "reported" : "fog", canon: false,
    basis: quantified
      ? "Sum of modeled tourist/migrant/commuter flows plus gravity-modeled trade route where one exists. Geometry/mode await world data."
      : "At least one endpoint is a fog city (population/GDP unrecorded); flows are not invented.",
  });
}
corridors.sort((x, y) => (y.combinedPeopleFlowModeled ?? -1) - (x.combinedPeopleFlowModeled ?? -1));
const maxPeople = Math.max(1, ...corridors.map((c) => c.combinedPeopleFlowModeled ?? 0));
for (const c of corridors) {
  c.peopleFlowIndex = c.combinedPeopleFlowModeled == null ? null
    : +(100 * c.combinedPeopleFlowModeled / maxPeople).toFixed(1);
}

// Recorded/inferred displacement & movement signals from lore-seeded data.
// Magnitudes stay null: lore records that these happened, not how many.
const buildingById = Object.fromEntries(registry.buildings.map((b) => [b.id, b]));
const displacementSignals = [
  ["north-end-projects", "inbound-transplants", "Dense towers concentrating most Vif and the poorest human transplants — recorded inbound settlement pattern into Cascadia."],
  ["sector-4-of-the-projects", "war-refugees", "War refugees packed into duplicated towers and stripped of regional status — recorded forced displacement into Cascadia."],
  ["the-halfway-houses", "historic-seclusion", "Walled-off southeast lived in near-silence for centuries — historic immobility/seclusion, now ruined."],
  ["the-docklands", "segregation", "Dock district segregated in the Purple Space collapse — recorded internal sorting."],
  ["displaced-smurf-housing", "displaced-housing", "Housing built for displaced smurfs (produced the Structure Block) — recorded displacement response."],
  ["turtle-shores-villas", "affluent-second-homes", "Exclusive villas for Cowboy City's affluent — recorded Cowboy City -> Turtle Shores second-home/retreat pattern."],
  ["cascadian-railway", "bedroom-community-commuting", "Railway made Cascadia the realm's densest bedroom community — recorded commuting pattern (magnitude modeled)."],
  ["east-cowboy-airport", "air-connectivity", "East Cowboy airport district — recorded air-connectivity node for Cowboy City."],
].map(([buildingId, pattern, note]) => {
  const b = buildingById[buildingId];
  if (!b) throw new Error(`displacement signal building missing: ${buildingId}`);
  return {
    buildingId, name: b.name, cityId: b.cityId, city: b.city, pattern, note,
    magnitudePeople: null, magnitudeNote: "Lore records the pattern, not a count — magnitude is fog until surveyed.",
    confidence: b.confidence === "uncertain" ? "inferred" : b.confidence,
    visibility: "reported", canon: b.confidence === "recorded",
  };
});
displacementSignals.push({
  buildingId: null, name: "Smurf civilization cessation", cityId: "smurf-village", city: "Smurf Village",
  pattern: "civilization-collapse-outflow",
  note: "Organized Smurf civilization effectively ceased ~SY410 per record; modeled as an elevated out-migration push (magnitude modeled, not canon).",
  magnitudePeople: null, magnitudeNote: "Recorded qualitative signal; flow magnitude is modeled in migrationFlows.",
  confidence: "recorded", visibility: "reported", canon: true,
});

// --- City summaries -----------------------------------------------------------
const maxLogPop = Math.max(...measured.map((c) => Math.log10(c.populationMid)));
function citySummary(c) {
  const inst = institutionsByCity(c.cityId);
  const sectorJobs = {};
  for (const i of inst) sectorJobs[i.sector] = (sectorJobs[i.sector] ?? 0) + i.employment;
  const base = {
    cityId: c.cityId, city: c.city, region: c.region,
    populationMid: c.populationMid, populationRange: c.populationRange,
    populationShareRealmPct: c.measured ? pct(c.populationMid, realmPop) : null,
    gdpRubars: c.gdpRubars, gdpDecomposition: gdpDecomposition(c),
    vibrancy: c.vibrancy, stability: c.stability, creditRating: c.creditRating,
    culture: c.culture,
    registeredInstitutions: c.institutionCount, registeredJobs: c.registeredJobs,
    registeredBuildings: c.registeredBuildings, standingBuildings: c.standingBuildings,
    registeredSectorJobs: sectorJobs,
    shadowSectors: c.shadowSectors, crime: c.crime, corruption: c.corruption,
    ripples: c.ripples,
    visibility: c.measured ? "reported" : "fog",
    confidence: "modeled", canon: false,
  };
  if (!c.measured) {
    return {
      ...base,
      note: "Fog city: population/GDP unrecorded, so tourist/migrant/commuter flows and density are null, not invented. Registered institutions/buildings above are the only located facts.",
      tourism: null, migration: null, work: null, densityProxy: null,
    };
  }
  const netMig = c.grossInMigrants - c.grossOutMigrants;
  const topPush = [...c.pushDrivers].sort((x, y) => y.rateContribution - x.rateContribution)[1];
  return {
    ...base,
    wage: {
      avgWageRubarsRegistered: c.avgWageRubars, wageIndexRaw: c.wageIndexRaw,
      wageIndexShrunk: c.wageIndex, reliability: c.wageReliability,
      note: "Registered institutions only; index shrunk toward realm mean by job sample size.",
    },
    tourism: {
      outboundTripsModeled: c.outboundTrips, inboundTripsModeled: c.inboundTrips,
      netTripsModeled: c.inboundTrips - c.outboundTrips,
      tripsPerResidentOutbound: +(c.outboundTrips / c.populationMid).toFixed(3),
      inboundTripsPerResident: +(c.inboundTrips / c.populationMid).toFixed(3),
      spendPerTripRubarsModeled: c.spendPerTripRubars,
      visitorSpendRubarsModeled: c.inboundTrips * c.spendPerTripRubars,
      registeredTouristRevenueRubars: c.registeredTouristRevenueRubars,
      registeredCoverageOfVisitorSpendPct: pct(c.registeredTouristRevenueRubars, c.inboundTrips * c.spendPerTripRubars, 1),
      avgStayNightsModeled: c.avgStayNights,
      avgVisitorsPresentModeled: c.avgVisitorsPresentModeled,
      purposeMixPctModeled: purposeMix(c), seasonalityIndexModeled: seasonality(c),
      attractivenessIndex: c.attractivenessIndex,
    },
    migration: {
      grossInModeled: c.grossInMigrants, grossOutModeled: c.grossOutMigrants,
      netModeled: netMig,
      netPer1000ResidentsModeled: +((1000 * netMig) / c.populationMid).toFixed(2),
      grossChurnPer1000Modeled: +((1000 * (c.grossInMigrants + c.grossOutMigrants)) / c.populationMid).toFixed(2),
      outMigrationRateModeled: c.outMigrationRate, pullIndex: c.pullIndex,
      pushDrivers: c.pushDrivers,
      topPushDriver: topPush?.driver ?? null,
      returnOrCircularSharePctModeled: round(14 + 12 * c.culture.communal),
      inboundCompositionPctModeled: (() => {
        const workers = round(46 + 22 * c.culture.grind);
        const retirees = round(4 + 20 * c.culture.leisure);
        const students = inst.some((i) => i.sector === "education") ? 10 : 5;
        const families = Math.max(5, 100 - workers - retirees - students - 6);
        return { workers, families, students, retirees, other: 100 - workers - retirees - students - families };
      })(),
    },
    work: {
      workforceModeled: c.workforceModeled,
      employmentRateModeled: c.employmentRateModeled,
      employedResidentsModeled: c.employedResidentsModeled,
      selfContainmentPctModeled: c.selfContainmentPctModeled,
      outCommutersModeled: c.outCommutersModeled,
      inCommutersModeled: c.inCommutersModeled,
      netCommutersModeled: c.inCommutersModeled - c.outCommutersModeled,
      daytimeWorkersModeled: c.daytimeWorkersModeled,
      registeredJobsCoverageOfDaytimeWorkersPct: pct(c.registeredJobs, c.daytimeWorkersModeled, 2),
      daytimePopulationModeled: c.daytimePopulationModeled,
      daytimeToResidentRatioModeled: +(c.daytimePopulationModeled / c.populationMid).toFixed(3),
    },
    densityProxy: {
      areaKm2: null, peoplePerKm2: null,
      areaNote: "City area/borders pending BlueMap/world snapshot — true density is not invented.",
      populationPerRegisteredStandingBuilding: c.standingBuildings
        ? round(c.populationMid / c.standingBuildings) : null,
      registeredStandingBuildingsPer10kPop: +((10000 * c.standingBuildings) / c.populationMid).toFixed(2),
      registeredJobsPer1000Pop: c.jobsPer1000Pop,
      densityIndexModeled: round(100 * (0.8 * (Math.log10(c.populationMid) / maxLogPop)
        + 0.2 * clamp(c.jobsPer1000Pop / 10, 0, 1))),
      basis: "Index from log population + registered job intensity. Registry coverage is uneven, so this ranks located activity, not true people/km2.",
    },
  };
}
const citySummaries = [...measured, ...fogCities].map(citySummary);

// --- Assertions: closure, margins, fog discipline -----------------------------
const assert = (cond, msg) => { if (!cond) throw new Error(`movement assertion: ${msg}`); };
for (const s of citySummaries.filter((x) => x.gdpRubars)) {
  assert(s.gdpDecomposition.closes, `GDP decomposition does not close for ${s.cityId}`);
  assert(sum(s.shadowSectors.map((x) => x.gdpRubarsModeled)) === s.gdpDecomposition.shadowGdpRubarsModeled,
    `shadow sectors do not sum to shadow GDP for ${s.cityId}`);
  assert(s.corruption.procurementLeakageRubarsModeled <= s.gdpDecomposition.shadowGdpRubarsModeled,
    `procurement leakage exceeds shadow GDP for ${s.cityId}`);
}
const rowSum = (rows, key, field, id) =>
  sum(rows.filter((r) => r[key] === id).map((r) => r[field]));
for (const id of touristIds) {
  assert(Math.abs(rowSum(touristFlows, "originCityId", "tripsPerYearModeled", id) - touristOriginTotals[id]) <= touristIds.length,
    `tourist origin margin drift ${id}`);
  assert(Math.abs(rowSum(migrationFlows, "originCityId", "grossMigrantsPerYearModeled", id) - migOriginTotals[id]) <= touristIds.length,
    `migration origin margin drift ${id}`);
}
for (const c of measured) {
  assert(rowSum(commutingMatrix, "residenceCityId", "workersModeled", c.cityId) === c.employedResidentsModeled,
    `commuting row does not close for ${c.cityId}`);
}
const netMigRealm = sum(measured.map((c) => c.grossInMigrants - c.grossOutMigrants));
assert(Math.abs(netMigRealm - (extraInMig - migDestTotals[EXTRA.cityId])) <= measured.length,
  "net migration does not reconcile with extra-realm balance");
for (const s of citySummaries.filter((x) => x.visibility === "fog")) {
  assert(s.tourism === null && s.migration === null && s.work === null,
    `fog city quantified: ${s.cityId}`);
}

const confidenceCounts = {};
for (const rows of [touristFlows, migrationFlows, commutingMatrix, corridors, districtRows, institutionLocations, transportNodes, displacementSignals, shadowSectorRows]) {
  for (const r of rows) confidenceCounts[r.confidence] = (confidenceCounts[r.confidence] ?? 0) + 1;
}

const movement = {
  schemaVersion: 1, syNow: world.syNow, gdpAsOfSY: world.gdpAsOfSY,
  note: "Modeled movement seed. Tourist/immigrant/commuter flows are gravity/IPF models seeded from lore, economy, trade and population — modeled is NOT canon. Recorded/inferred rows are located facts from the registries; fog cities and true shadow GDP stay fog. GM/survey/world-scan observations supersede every modeled number.",
  methodology: {
    parameters: P,
    confidenceTaxonomy: {
      recorded: "Named in lore/registry (institution, district, transport node, displacement pattern).",
      inferred: "Implied by recorded data (e.g. citywide district row, uncertain building treated as inferred).",
      modeled: "Gravity/IPF/heuristic estimate. A proposal for adjudication and survey design, never canon.",
    },
    fogRules: [
      "Fog cities (Nether City, Mos Eisley, H-Town): population/GDP unrecorded -> flows and density null, visibility fog.",
      "True shadow/illegal GDP is fog/GM-only; only a modeled band is reported and decomposition closes at its midpoint.",
      "Coordinates, district polygons, city areas, route geometry and commute distances stay null until BlueMap/world data lands.",
      "Private/fog stats from world-state (treasury, debt, military) are never used as movement inputs.",
    ],
    gravityModel: "Origin totals from population x culture/stability/wage rates; destination totals from attractiveness/pull anchored on registered tourist revenue (tourism) or pull index (migration); IPF matches both margins; friction = compatibility^2 x trade-corridor bonus (proxy, not distance). Commuting: size-based self-containment, gravity allocation of out-commuters.",
    gdpClosure: "Per measured city: registered institution revenue + modeled shadow GDP + legal unregistered residual = GDP (SY395) exactly. Visitor spend and wages are subsets/transfers within GDP, never added on top.",
    limitations: [
      "PopulationMid derives from GDP at a near-constant Rubars/capita, so GDP/capita cannot differentiate cities; wages (shrunk by sample size), vibrancy, culture and stability carry the differentiation.",
      "Registered institutions cover ~0.1-7% of most cities' GDP (Smurf Village excepted); registry-anchored shares are coverage-biased and shrunk accordingly.",
      "No recorded distances exist yet; compatibility + trade corridors proxy friction until the world map lands.",
    ],
    determinism: "No dice in this layer: every number is a deterministic function of committed inputs with fixed coefficients, so regeneration is byte-stable and every ripple is auditable. Adjudication dice elsewhere in the sim do not feed these seeds.",
    shadowSectors: "Ten shadow sectors per measured city (smuggling, informal trade, illicit nightlife/gambling, organized crime, corruption rents, fraud, unlicensed labor/housing, illicit extraction, contraband production/distribution, piracy/maritime), weighted by lore-text signals + culture/stability/corruption, integer-allocated to sum exactly to modeled shadow GDP. Fog cities list lore-signaled sectors only, sizes null.",
    crimeCorruption: "Crime rates/indices and corruption indices are simulated (modeled, fog-flagged): reported-crime estimates are visibility=reported, true victimization and all corruption indices are visibility=fog bands/indices only. Procurement leakage is a transfer inside public revenue, never added to GDP.",
    ripples: [
      { from: "crime + corruption index", to: "tourist destination attractiveness", coefficient: "x(1 - 0.20*crime/100 - 0.10*corruption/100)" },
      { from: "crime + corruption index", to: "migration push rate", coefficient: "+0.0016*crime/100 + 0.0012*corruption/100" },
      { from: "crime + corruption index", to: "migration pull index", coefficient: "-0.08*mean(crime,corruption)/100" },
      { from: "corruption index", to: "commuting work-city pull", coefficient: "x(1 - 0.08*corruption/100)" },
      { from: "shadow share + stability", to: "crime index and corruption index", coefficient: "see generator; both feed the ripples above" },
    ],
    overridePath: "Append survey/GM observations to the canonical history store and regenerate; modeled rows carry canon:false so consumers can filter them out.",
  },
  summary: {
    measuredCities: measured.length, fogCities: fogCities.map((c) => c.cityId),
    realmPopulationMidMeasured: realmPop,
    touristTripsIntercityModeled: totalTrips,
    touristTripsExtraRealmInModeled: extraInTrips,
    grossMigrantsModeled: totalMig,
    netMigrationMeasuredRealmModeled: netMigRealm,
    employedResidentsModeled: sum(measured.map((c) => c.employedResidentsModeled)),
    outCommutersModeled: sum(measured.map((c) => c.outCommutersModeled)),
    crimeIndexRealmMeanModeled: round(sum(measured.map((c) => c.crimeIndexModeled * c.populationMid)) / realmPop),
    corruptionIndexRealmMeanModeled: round(sum(measured.map((c) => c.corruptionIndexModeled * c.populationMid)) / realmPop),
    shadowGdpModeledTotalRubars: sum(citySummaries.map((s) => s.gdpDecomposition.shadowGdpRubarsModeled ?? 0)),
    gdpMeasuredTotalRubars: sum(measured.map((c) => c.gdpRubars)),
    counts: {
      citySummaries: citySummaries.length, touristFlows: touristFlows.length,
      domesticTourism: domesticTourism.length, migrationFlows: migrationFlows.length,
      commutingMatrix: commutingMatrix.length, corridors: corridors.length,
      quantifiedCorridors: corridors.filter((c) => c.visibility === "reported").length,
      districtRows: districtRows.length, institutionLocations: institutionLocations.length,
      transportNodes: transportNodes.length, displacementSignals: displacementSignals.length,
      shadowSectorRows: shadowSectorRows.length,
      shadowSectorsPerMeasuredCity: SHADOW_SECTORS.length,
    },
    confidenceCounts,
  },
  citySummaries, touristFlows, domesticTourism, migrationFlows, commutingMatrix,
  corridors, shadowSectorRows,
  locationLayers: { districts: districtRows, institutionLocations, transportNodes },
  displacementSignals,
};

writeFileSync(resolve(process.cwd(), "lib/world/movement.json"), JSON.stringify(movement, null, 1) + "\n");
console.log(
  `movement: cities=${citySummaries.length} (${measured.length} measured, ${fogCities.length} fog) `
  + `touristFlows=${touristFlows.length} trips=${totalTrips} migrationFlows=${migrationFlows.length} grossMig=${totalMig} netRealm=${netMigRealm} `
  + `commuting=${commutingMatrix.length} outCommuters=${movement.summary.outCommutersModeled} `
  + `corridors=${corridors.length} districts=${districtRows.length} institutions=${institutionLocations.length} `
  + `transportNodes=${transportNodes.length} signals=${displacementSignals.length} `
  + `shadowGDP=${movement.summary.shadowGdpModeledTotalRubars} confidence=${JSON.stringify(confidenceCounts)}`,
);
