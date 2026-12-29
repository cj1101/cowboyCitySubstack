/**
 * Building registry (Phase 2b) — types + map-overlay export over
 * lib/world/buildings.json (seeded from lore; coordinates/borders null
 * until a BlueMap/world snapshot supplies them — never invented).
 * Design + ingestion pipeline: sim-build/BUILDING-REGISTRY.md.
 * Static data only: zero Firestore reads, zero fetches (free tier).
 */
import registry from "@/lib/world/buildings.json";

export type BuildingType =
  | "house" | "apartment" | "restaurant" | "stadium" | "temple"
  | "government" | "market" | "factory" | "port" | "school"
  | "hospital" | "landmark" | "infrastructure" | "other";
export type BuildingStatus = "standing" | "ruined" | "planned";
export type Confidence = "recorded" | "inferred" | "uncertain";

export interface SimEffects {
  populationCapacity: number;
  jobs: number;
  gdpRubarsPerYear: [number, number];
  food: number;
  happiness: number;
  stability: number;
  vibrancy: number;
}

export interface Building {
  id: string;
  name: string;
  cityId: string;
  city: string;
  type: BuildingType;
  purpose: string;
  signs: string[];
  loreRefs: { eventIndex: number; title: string; sy: number; dateLabel: string }[];
  status: BuildingStatus;
  confidence: Confidence;
  scale: "small" | "medium" | "large" | "landmark";
  coordinates: { x: number; y: number | null; z: number; source: string } | null;
  simEffects: SimEffects | null;
  source: string;
}

export interface CityBorder {
  cityId: string;
  name: string;
  border: { polygon: [number, number][] | null; basis: string; confidence: Confidence };
  districts: { name: string; note: string; confidence: Confidence; polygon: [number, number][] | null }[];
}

export const buildings = registry.buildings as Building[];
export const cityBorders = registry.cities as CityBorder[];
export const effectModel = registry.effectModel;
export const registryNote = registry.note;

export const buildingCountsByCity = (): { cityId: string; city: string; total: number; standing: number }[] =>
  cityBorders.map((c) => {
    const rows = buildings.filter((b) => b.cityId === c.cityId);
    return { cityId: c.cityId, city: c.name, total: rows.length, standing: rows.filter((b) => b.status === "standing").length };
  }).filter((c) => c.total > 0);

/**
 * Map overlay export shape (consumed by /world today as counts, by the
 * BlueMap layer when coordinates land): pins carry nullable
 * coordinates — a pin with null coordinates is listed, never placed.
 */
export interface BuildingOverlay {
  schemaVersion: 1;
  pins: {
    buildingId: string; name: string; cityId: string; type: BuildingType;
    status: BuildingStatus; confidence: Confidence;
    coordinates: Building["coordinates"]; simEffects: SimEffects | null;
  }[];
  borders: { cityId: string; polygon: [number, number][] | null }[];
}

export function buildingOverlay(): BuildingOverlay {
  return {
    schemaVersion: 1,
    pins: buildings.map((b) => ({
      buildingId: b.id, name: b.name, cityId: b.cityId, type: b.type,
      status: b.status, confidence: b.confidence,
      coordinates: b.coordinates, simEffects: b.simEffects,
    })),
    borders: cityBorders.map((c) => ({ cityId: c.cityId, polygon: c.border.polygon })),
  };
}

/** Flat rows for CSV/JSON export (in-app button + CLI dataset parity). */
export function buildingExportRows(): Record<string, unknown>[] {
  return buildings.map((b) => ({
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
  }));
}
