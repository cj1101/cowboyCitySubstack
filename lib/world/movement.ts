/**
 * Movement & location layer — types + accessors over
 * lib/world/movement.json (built by scripts/build-movement.mjs from
 * world-state + economy + buildings; regenerate, never hand-edit).
 *
 * Tourist origin/destination flows, immigrant movement (gross/net/
 * drivers), residence x work commuting matrix, corridors, district
 * allocation, institution locations, transport nodes, displacement
 * signals, and a GDP decomposition that closes exactly with a
 * modeled, fog-banded shadow/illegal component.
 *
 * Confidence: recorded = named in lore/registry, inferred = implied,
 * modeled = gravity/IPF estimate. Modeled is NOT canon (canon:false).
 * Fog cities (population/GDP unrecorded) carry null flows — never
 * invented. Static data only: zero Firestore reads (free tier).
 */
import movementJson from "./movement.json";

export type MovementConfidence = "recorded" | "inferred" | "modeled";

export interface GdpDecomposition {
  gdpRubarsSY395: number | null;
  registeredInstitutionRevenueRubars: number;
  registeredSharePct?: number;
  shadowGdpRubarsModeled: number | null;
  shadowSharePctModeled: number | null;
  shadowBandRubars: [number, number] | null;
  legalUnregisteredResidualRubars: number | null;
  legalUnregisteredSharePct?: number;
  componentsSumRubars: number | null;
  closes: boolean | null;
  shadowDrivers?: { driver: string; shareContribution: number }[];
  confidence: MovementConfidence;
  visibility: "reported" | "fog";
  note: string;
}

export interface CityMovement {
  cityId: string; city: string; region: string;
  populationMid: number | null;
  populationRange: [number, number] | null;
  populationShareRealmPct: number | null;
  gdpRubars: number | null;
  gdpDecomposition: GdpDecomposition;
  vibrancy: number; stability: string; creditRating: string | null;
  registeredInstitutions: number; registeredJobs: number;
  registeredBuildings: number; standingBuildings: number;
  registeredSectorJobs: Record<string, number>;
  shadowSectors: ShadowSector[];
  crime: CrimeStats | null;
  corruption: CorruptionStats | null;
  ripples: {
    tourismAttractivenessMultiplier: number; migrationPushRateAdd: number;
    migrationPullPenalty: number; commutingWorkPullMultiplier: number;
  } | null;
  visibility: "reported" | "fog";
  confidence: MovementConfidence; canon: boolean;
  note?: string;
  wage?: { avgWageRubarsRegistered: number | null; wageIndexShrunk: number; reliability: number };
  tourism: {
    outboundTripsModeled: number; inboundTripsModeled: number; netTripsModeled: number;
    inboundTripsPerResident: number; spendPerTripRubarsModeled: number;
    visitorSpendRubarsModeled: number; registeredTouristRevenueRubars: number;
    registeredCoverageOfVisitorSpendPct: number | null;
    avgStayNightsModeled: number; avgVisitorsPresentModeled: number;
    purposeMixPctModeled: Record<string, number>;
    seasonalityIndexModeled: { q1Index: number; q2Index: number; q3Index: number; q4Index: number };
    attractivenessIndex: number;
  } | null;
  migration: {
    grossInModeled: number; grossOutModeled: number; netModeled: number;
    netPer1000ResidentsModeled: number; grossChurnPer1000Modeled: number;
    outMigrationRateModeled: number; pullIndex: number;
    pushDrivers: { driver: string; rateContribution: number }[];
    topPushDriver: string | null;
    returnOrCircularSharePctModeled: number;
    inboundCompositionPctModeled: Record<string, number>;
  } | null;
  work: {
    workforceModeled: number; employedResidentsModeled: number;
    selfContainmentPctModeled: number;
    outCommutersModeled: number; inCommutersModeled: number; netCommutersModeled: number;
    daytimeWorkersModeled: number;
    registeredJobsCoverageOfDaytimeWorkersPct: number | null;
    daytimePopulationModeled: number; daytimeToResidentRatioModeled: number;
  } | null;
  densityProxy: {
    areaKm2: null; peoplePerKm2: null; areaNote: string;
    populationPerRegisteredStandingBuilding: number | null;
    registeredStandingBuildingsPer10kPop: number;
    registeredJobsPer1000Pop: number; densityIndexModeled: number; basis: string;
  } | null;
}

export interface ShadowSector {
  sectorId: string; sector: string;
  gdpRubarsModeled: number | null;
  shareOfShadowPctModeled: number | null;
  shareOfGdpPctModeled: number | null;
  loreSignalPresent: boolean;
  confidence: MovementConfidence; visibility: string; canon: boolean; basis: string;
}
export interface CrimeStats {
  crimeIndexModeled: number;
  reportedCrimePer1000ResidentsModeled: number;
  violentCrimePer1000Modeled: number; propertyCrimePer1000Modeled: number;
  organizedCrimeIncidentsPer100kModeled: number;
  smugglingSeizuresPer100kModeled: number; fraudCasesPer100kModeled: number;
  contrabandCasesPer100kModeled: number; corruptionCasesPer100kModeled: number;
  clearanceRatePctModeled: number; policePer1000ResidentsModeled: number;
  incarcerationPer100kModeled: number; reportingRatePctModeled: number;
  trueVictimizationPer1000BandFog: [number, number];
  confidence: MovementConfidence; visibility: string; canon: boolean; fogNote: string;
}
export interface CorruptionStats {
  corruptionIndexModeled: number;
  bribeIncidencePctTransactionsModeled: number;
  procurementLeakagePctPublicRevenueModeled: number;
  procurementLeakageRubarsModeled: number | null;
  judicialIndependenceIndexModeled: number; policeIntegrityIndexModeled: number;
  regulatoryCaptureIndexModeled: number; nepotismIndexModeled: number;
  confidence: MovementConfidence; visibility: string; canon: boolean; fogNote: string;
}
export interface TouristFlow {
  id: string; originCityId: string; origin: string;
  destinationCityId: string; destination: string;
  tripsPerYearModeled: number;
  shareOfOriginOutboundPct: number | null;
  shareOfDestinationInboundPct: number | null;
  visitorSpendRubarsModeled: number | null;
  confidence: MovementConfidence; visibility: string; canon: boolean;
}
export interface MigrationFlow {
  id: string; originCityId: string; origin: string;
  destinationCityId: string; destination: string;
  grossMigrantsPerYearModeled: number; netTowardDestinationModeled: number;
  shareOfOriginOutflowPct: number | null;
  confidence: MovementConfidence; visibility: string; canon: boolean;
}
export interface CommutingCell {
  id: string; residenceCityId: string; residenceCity: string;
  workCityId: string; workCity: string; workersModeled: number;
  shareOfResidenceEmployedPct: number | null;
  confidence: MovementConfidence; visibility: string; canon: boolean;
}
export interface Corridor {
  id: string; cityAId: string; cityA: string; cityBId: string; cityB: string;
  compatibility: number; tradeRouteId: string | null;
  tradeValueRubarsModeled: number | null; tradeGoods: string | null;
  touristTripsBothWaysModeled: number | null;
  grossMigrantsBothWaysModeled: number | null;
  commutersBothWaysModeled: number | null;
  combinedPeopleFlowModeled: number | null; peopleFlowIndex: number | null;
  corridorClass: string; geometry: null; mode: string;
  transportNodesA: string[]; transportNodesB: string[];
  confidence: MovementConfidence; visibility: string; canon: boolean;
}
export interface DistrictRow {
  cityId: string; city: string; district: string; note: string;
  existenceConfidence: string; polygon: null;
  populationSharePctModeled: number | null; populationModeled: number | null;
  activitySharePctModeled: number | null;
  confidence: MovementConfidence; visibility: string; canon: boolean;
}
export interface InstitutionLocation {
  institutionId: string; name: string; cityId: string; city: string;
  sector: string; buildingType: string; scale: string;
  employmentRegistered: number; touristRevenueRubars: number; touristRevenuePct: number;
  district: null; coordinates: null; locationConfidence: string;
  confidence: MovementConfidence; visibility: string; canon: boolean;
}

export const movement = movementJson as unknown as {
  schemaVersion: number; syNow: number; gdpAsOfSY: number; note: string;
  methodology: {
    parameters: Record<string, number>;
    confidenceTaxonomy: Record<string, string>;
    fogRules: string[]; gravityModel: string; gdpClosure: string;
    determinism: string; shadowSectors: string; crimeCorruption: string;
    ripples: { from: string; to: string; coefficient: string }[];
    limitations: string[]; overridePath: string;
  };
  summary: {
    measuredCities: number; fogCities: string[];
    realmPopulationMidMeasured: number;
    touristTripsIntercityModeled: number; grossMigrantsModeled: number;
    netMigrationMeasuredRealmModeled: number;
    employedResidentsModeled: number; outCommutersModeled: number;
    shadowGdpModeledTotalRubars: number; gdpMeasuredTotalRubars: number;
    crimeIndexRealmMeanModeled: number; corruptionIndexRealmMeanModeled: number;
    counts: Record<string, number>; confidenceCounts: Record<string, number>;
  };
  citySummaries: CityMovement[];
  touristFlows: TouristFlow[];
  domesticTourism: { cityId: string; city: string; localTripsPerYearModeled: number }[];
  migrationFlows: MigrationFlow[];
  commutingMatrix: CommutingCell[];
  corridors: Corridor[];
  shadowSectorRows: (ShadowSector & { cityId: string; city: string })[];
  locationLayers: {
    districts: DistrictRow[];
    institutionLocations: InstitutionLocation[];
    transportNodes: {
      buildingId: string; name: string; cityId: string; city: string;
      type: string; status: string; purpose: string;
      confidence: MovementConfidence; visibility: string; canon: boolean;
    }[];
  };
  displacementSignals: {
    buildingId: string | null; name: string; cityId: string; city: string;
    pattern: string; note: string; magnitudePeople: null;
    confidence: MovementConfidence; visibility: string; canon: boolean;
  }[];
};

export const measuredCities = movement.citySummaries.filter((c) => c.tourism !== null);
export const fogCities = movement.citySummaries.filter((c) => c.tourism === null);

/** Flat rows for CSV/JSON export parity with the sim CLI datasets. */
export function movementCityExportRows(): Record<string, unknown>[] {
  return movement.citySummaries.map((c) => ({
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
  }));
}
