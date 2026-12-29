/**
 * INFERRED realm geography — hand-drawn by Koda (2026-12-29) from
 * public/realm-map.jpg (1254x1254) + lib/world region text, at CJ's order
 * to "draw borders ourselves from existing map/data".
 *
 * NOT CANON. Every center/polygon/pin here is inferred or uncertain —
 * never "recorded". Building existence/type/status/confidence come from
 * lib/world/buildings.json (coordinates there stay null); pin positions
 * are a seeded layout inside the inferred polygon, not surveyed spots.
 * When the world backup (Google Drive, via Evan Stein / Jacob Rios,
 * unknown format) lands, lib/maps/world-backup.ts defines how scanned
 * coordinates replace these and diff against them for GM review.
 *
 * Coordinates are normalized [x, y] in 0..1 over the map image
 * (x right, y down). Slim modeled stats: lib/maps/inferred-stats.json
 * (scripts/build-inferred-map.mjs; fog populations stay null).
 */
import registry from "@/lib/world/buildings.json";
import statsJson from "./inferred-stats.json";

export type GeometryConfidence = "inferred" | "uncertain";
export type Pt = [number, number];

export interface InferredCity {
  cityId: string;
  name: string;
  /** null = off-map (dimension inset / tray), see `placement`. */
  center: Pt | null;
  polygon: Pt[] | null;
  color: string;
  confidence: GeometryConfidence;
  /** Dashed + "disputed" label: border/placement actively needs an owner ruling. */
  disputed: boolean;
  placement: "map" | "dimension-inset" | "tray";
  /** Why it sits here: visible cluster/biome + region text. */
  basis: string;
  /** Who can fix/confirm it (lore owner/ruler; "unknown" is explicit). */
  askWho: string;
  question?: string;
}

export const INFERRED_CITIES: InferredCity[] = [
  { cityId: "cowboy-city", name: "Cowboy City", center: [0.372, 0.362], color: "#b45309", confidence: "inferred", disputed: false, placement: "map",
    polygon: [[0.328,0.318],[0.395,0.312],[0.42,0.34],[0.418,0.398],[0.378,0.418],[0.333,0.408],[0.322,0.36]],
    basis: "Tightened to the building cluster: densest built mass on the continent (x.33-.42/y.31-.42) holding its 19 standing buildings (towers, stadiums, airport, wall, jail, UR/ICTC seats), directly south of Evan City's green square; West/East/Northeast/Circle C districts inside one contiguous urban mass. Surrounding forest/farmland excluded until owners claim it.",
    askWho: "Keaton (West) + Wes (West) + Evan Stein (East/airport) + CJ (Northeast)",
    question: "Is the central dense cluster Cowboy City, and where do West/East/Northeast/Circle C split inside it? Is the airport the pale strip east of the cluster?" },
  { cityId: "cascadia", name: "Cascadia", center: [0.605, 0.53], color: "#7c3aed", confidence: "uncertain", disputed: true, placement: "map",
    polygon: [[0.578,0.435],[0.612,0.428],[0.632,0.475],[0.63,0.56],[0.612,0.632],[0.585,0.62],[0.572,0.54],[0.57,0.47]],
    basis: "Tightened to the building cluster: region text says southeast coast, and the built white coast strip (x.57-.63/y.43-.63) is where its 33 standing buildings sit (8 Cascade venues, Docklands port, North End Projects housing, metro/railway, bank, government). Deep forest interior west of the strip excluded — Cascadia is the coast city, not the whole southeast forest, until CJ claims inland.",
    askWho: "CJ (Cascadia / CJ City origin)",
    question: "Is Cascadia the east/southeast snow-coast strip, or is that strip Wythria/another city and Cascadia sits elsewhere (e.g. SW coast city)? How far inland does Cascadia run?" },
  { cityId: "evan-city", name: "Evan City", center: [0.375, 0.265], color: "#15803d", confidence: "inferred", disputed: false, placement: "map",
    polygon: [[0.34,0.23],[0.41,0.23],[0.41,0.30],[0.34,0.30]],
    basis: "North green square (x.34-.41/y.23-.30) with inner square = recorded 8x8 Central Park Grid, set in the tan desert (desert oasis, vertical farms).",
    askWho: "Evan Stein",
    question: "Does Evan City stop at the green square, or include desert farmland/iron hubs beyond it?" },
  { cityId: "chess-city", name: "Chess City", center: [0.585, 0.285], color: "#111827", confidence: "inferred", disputed: false, placement: "map",
    polygon: [[0.555,0.255],[0.615,0.255],[0.62,0.315],[0.555,0.315]],
    basis: "NE black/white checker grid (x.56-.61/y.26-.31) = planned Northeast giant-square grid with chess-piece towers. Strongest visual match on the map.",
    askWho: "Keaton (Chess City)",
    question: "Are the bar district/suburbs inside the checker grid or in the green land south of it?" },
  { cityId: "turtle-shores", name: "Turtle Shores", center: [0.09, 0.65], color: "#0e7490", confidence: "uncertain", disputed: true, placement: "map",
    polygon: [[0.045,0.605],[0.13,0.60],[0.145,0.66],[0.115,0.695],[0.055,0.685]],
    basis: "SW coast white built city (x.05-.13/y.61-.69) on a bay = exclusive oceanfront retreat with villas/pier; no other unclaimed oceanfront city cluster of this size.",
    askWho: "unknown owner in data — ask CJ (Trailblazers' owner unnamed in lore)",
    question: "Is the SW coast city Turtle Shores, Cascadia, or Kelpington? Turtle Shores could also be in the southern archipelago." },
  { cityId: "coronado-springs", name: "Coronado Springs", center: [0.215, 0.385], color: "#a16207", confidence: "uncertain", disputed: true, placement: "map",
    polygon: [[0.155,0.32],[0.27,0.315],[0.295,0.39],[0.26,0.455],[0.175,0.45],[0.14,0.39]],
    basis: "Western gray mountain/valley built sprawl (x.16-.30/y.32-.45) = western mountain valley, agricultural/communal. Border follows the gray highland edge.",
    askWho: "unknown owner in data — ask CJ",
    question: "Is the west gray sprawl Coronado, and where does it end vs Birch Springs / Cowboy City's west?" },
  { cityId: "birch-springs", name: "Birch Springs", center: [0.145, 0.555], color: "#65a30d", confidence: "uncertain", disputed: true, placement: "map",
    polygon: [[0.108,0.515],[0.172,0.508],[0.188,0.555],[0.165,0.598],[0.118,0.592],[0.102,0.55]],
    basis: "Tightened to the building cluster: only 2 standing buildings (Retreat Lodges + Bobcats Stadium) = a small western mountain retreat (Evan City planners), so the border wraps the small SW forest clearing builds south of Coronado instead of claiming the whole SW forest.",
    askWho: "Evan Stein (Evan City planners) — confirm owner",
    question: "Is Birch Springs the SW forest, or a small retreat inside/near Coronado or Evan City? Which visible cluster is it?" },
  { cityId: "kelpington", name: "Kelpington", center: [0.165, 0.255], color: "#059669", confidence: "uncertain", disputed: true, placement: "map",
    polygon: [[0.115,0.215],[0.22,0.21],[0.235,0.27],[0.19,0.30],[0.125,0.29]],
    basis: "NW turquoise shallow lagoon/coast (x.12-.22/y.21-.28) reads as kelp beds on a coast = coastal kelp-energy cooperative. No dense city cluster visible, matching a small co-op shore.",
    askWho: "Evan Stein (planted by Evan City); mayor after uprising resigned — current ruler unknown",
    question: "Is Kelpington on the NW lagoon, or on the SW/SE coast near Turtle Shores/Cascadia (Bay Area district hints a bay)?" },
  { cityId: "wythria", name: "Wythria", center: [0.875, 0.515], color: "#38bdf8", confidence: "uncertain", disputed: true, placement: "map",
    polygon: [[0.80,0.435],[0.87,0.41],[0.94,0.45],[0.955,0.55],[0.91,0.615],[0.83,0.60],[0.785,0.53]],
    basis: "Winter Region = the eastern snow island (x.79-.96/y.41-.62), whole-island border on its coast; scattered white builds visible. Alternative was south-center snow (given to Pig Kingdom).",
    askWho: "unknown owner in data — ask CJ",
    question: "Is Wythria the whole east snow island, part of it, or the south-center snow on the main continent? Who else lives on the snow island?" },
  { cityId: "mos-eisley", name: "Mos Eisley", center: [0.295, 0.25], color: "#d97706", confidence: "uncertain", disputed: true, placement: "map",
    polygon: [[0.25,0.205],[0.335,0.20],[0.34,0.285],[0.29,0.315],[0.245,0.27]],
    basis: "Orange mesa/badlands NW of Evan City = barren desert haven; distinct barren biome with a dark crater-like feature. Alternative: tan desert east of Evan City near the teal lake.",
    askWho: "unknown owner in data — ask CJ (population/GDP fog)",
    question: "Is Mos Eisley in the orange mesa, the tan north desert, or off this map section entirely?" },
  { cityId: "heterostine", name: "Heterostine", center: [0.555, 0.845], color: "#be123c", confidence: "uncertain", disputed: true, placement: "map",
    polygon: [[0.515,0.79],[0.60,0.80],[0.605,0.875],[0.535,0.89],[0.505,0.84]],
    basis: "No region text beyond H-Town Tribune state paper. Best-effort: eastern southern archipelago (y.77-.89), paired with H-Town on the same island chain; small red-roof build visible there.",
    askWho: "unknown owner in data — ask CJ",
    question: "Where is Heterostine actually? Is it on the southern archipelago, the main continent, or the same place as H-Town?" },
  { cityId: "h-town", name: "H-Town", center: [0.475, 0.84], color: "#e11d48", confidence: "uncertain", disputed: true, placement: "map",
    polygon: [[0.435,0.795],[0.515,0.79],[0.505,0.84],[0.535,0.89],[0.455,0.885],[0.43,0.84]],
    basis: "No region text; GDP/population fog. Best-effort: central southern archipelago, sharing a disputed border with Heterostine (Tribune link). Samurais Stadium is its only building.",
    askWho: "unknown owner in data — ask CJ",
    question: "Is H-Town a separate city from Heterostine, a district of it, or its capital? Where does it sit?" },
  { cityId: "homosrael", name: "Homosrael", center: [0.465, 0.68], color: "#2563eb", confidence: "uncertain", disputed: true, placement: "map",
    polygon: [[0.443,0.658],[0.487,0.658],[0.492,0.697],[0.448,0.702]],
    basis: "Small state, no region text. Best-effort: the small pie-segment island south of the continent (x.46/y.68) — a tiny island state fits the scale; segments unexplained.",
    askWho: "unknown owner in data — ask CJ",
    question: "Is Homosrael the pie island, part of the southern archipelago, or on the main continent? What is the pie island?" },
  { cityId: "smurf-village", name: "Smurf Village", center: [0.262, 0.625], color: "#0284c7", confidence: "uncertain", disputed: true, placement: "map",
    polygon: [[0.238,0.602],[0.287,0.602],[0.292,0.647],[0.243,0.652]],
    basis: "Tiny neutral village (825 modeled pop). Best-effort: small circular island south of the SW coast (x.25/y.62) — isolated neutral ground fits two Peace Treaties; ring structure unexplained.",
    askWho: "unknown owner in data — ask CJ (organized Smurf civilization ~ceased SY410)",
    question: "Is Smurf Village the circular island, in a forest on the continent, or elsewhere? What is the circular island structure?" },
  { cityId: "pig-kingdom", name: "Pig Kingdom (United)", center: [0.425, 0.565], color: "#db2777", confidence: "uncertain", disputed: true, placement: "map",
    polygon: [[0.355,0.505],[0.485,0.51],[0.50,0.60],[0.44,0.625],[0.365,0.61],[0.34,0.555]],
    basis: "South-center snow/brown land (x.34-.50/y.51-.62); ruined palace/fort/camps fit a faded kingdom. Nether-colonies origin means the overworld seat may not be here at all.",
    askWho: "unknown owner in data (royal swine line, ruined) — ask CJ",
    question: "Is the Pig Kingdom's overworld seat the south-center snow/brown, in the Nether, or split East Warpteau vs Fort Blazemburg across dimensions?" },
  { cityId: "nether-city", name: "Nether City", center: null, color: "#dc2626", confidence: "uncertain", disputed: true, placement: "dimension-inset",
    polygon: null,
    basis: "Nether dimension — cannot sit on the overworld image. Shown in a dimension inset; Blazemburg offset unpinned in lore.",
    askWho: "unknown owner in data — ask CJ / Evan Stein / Jacob Rios (world backup holders)",
    question: "Where is Nether City relative to the overworld portal(s), and is Fort Blazemburg in the Nether or overworld?" },
  { cityId: "planned", name: "Planned / unbuilt", center: null, color: "#6b7280", confidence: "uncertain", disputed: false, placement: "tray",
    polygon: null,
    basis: "Registry bucket for planned cities (Marriott City Downtown, Blackwater, Winter City, Iron Golem Town, Ewok Tree Village) — no site recorded, so tray pins, not map pins.",
    askWho: "CJ (GM) — site each planned city or keep unbuilt",
    question: "Where should Marriott City Downtown, Blackwater, Winter City, Iron Golem Town and Ewok Tree Village be sited, if anywhere?" },
  { cityId: "realm", name: "Realm / unassigned", center: null, color: "#6b7280", confidence: "uncertain", disputed: false, placement: "tray",
    polygon: null,
    basis: "City Requirements Chest on a sandbar at 0,0 — realm origin, not a city; tray pin until the world scan fixes 0,0 on this image.",
    askWho: "CJ (GM) / Evan Stein / Jacob Rios (world backup)",
    question: "Where is world 0,0 on this map image (which sandbar), so the realm origin can be pinned?" },
];

export const cityById = new Map(INFERRED_CITIES.map((c) => [c.cityId, c]));

/** Explicit disputed/uncertain list for CJ + owners (also rendered in-app). */
export interface UncertainQuestion {
  cityId: string; city: string; where: string; disputed: boolean;
  question: string; askWho: string; kind: "border" | "placement" | "building-cluster";
}
export const UNCERTAIN_QUESTIONS: UncertainQuestion[] = [
  ...INFERRED_CITIES.filter((c) => c.question).map((c) => ({
    cityId: c.cityId, city: c.name, disputed: c.disputed, askWho: c.askWho,
    where: c.center ? `map x${c.center[0].toFixed(2)}/y${c.center[1].toFixed(2)} — ${c.basis.split(";")[0]}` : c.placement,
    question: c.question!, kind: (c.placement === "map" ? "border" : "placement") as UncertainQuestion["kind"],
  })),
  { cityId: "cowboy-city", city: "Cowboy City", disputed: true, kind: "building-cluster",
    where: "central cluster x.32-.43/y.31-.42", askWho: "Keaton + Wes + Evan Stein + CJ",
    question: "Building pins inside Cowboy City are seeded layout, not surveyed: which towers/stadiums/airport are West vs East vs Northeast vs Circle C?" },
  { cityId: "cascadia", city: "Cascadia", disputed: true, kind: "building-cluster",
    where: "southeast coast strip x.59-.63/y.43-.63 (38 buildings, most of any city)", askWho: "CJ",
    question: "38 Cascadia buildings are squeezed into the coast strip: are Docklands/North End Projects/Vertical Swamp (CJ City ruins) all on that strip, or spread inland/north?" },
  { cityId: "evan-city", city: "Evan City", disputed: false, kind: "building-cluster",
    where: "green square x.34-.41/y.23-.30", askWho: "Evan Stein",
    question: "Are the vertical farms/iron hubs/portal inside the 8x8 grid square or outside it in the desert?" },
  { cityId: "chess-city", city: "Chess City", disputed: false, kind: "building-cluster",
    where: "checker grid x.56-.61/y.26-.31", askWho: "Keaton",
    question: "Which checker squares are towers vs reserved growth squares vs stadium/bar/suburbs?" },
  { cityId: "realm", city: "Realm clock", disputed: true, kind: "placement",
    where: "occupancy model anchor", askWho: "CJ",
    question: "Realm clock anchor assumed SY415.0 = 2026-12-28 00:00 PT, 33 human days = 1 realm year (365 realm days): confirm anchor + realm days/year so time-of-day occupancy is right." },
];

/* ---------------- building pins (seeded, reproducible) ---------------- */
export interface BuildingPin {
  id: string; name: string; cityId: string; city: string; type: string;
  status: string; confidence: string; scale: string; purpose: string;
  /** Normalized map coords; null for tray/dimension-inset pins. */
  x: number | null; y: number | null;
  /** 0..1 coords inside the tray/inset box when x/y are null. */
  trayX: number; trayY: number;
  placement: InferredCity["placement"];
  /** Modeled beds/housing capacity (simEffects.populationCapacity; type/scale model when null, e.g. planned). */
  bedsCapacity: number;
  capacityBasis: "registry-simEffects" | "type-scale-model";
  /** Modeled jobs supported (registry simEffects.jobs; 0 when null). */
  jobs: number;
}
const TYPE_DIR: Record<string, number> = { // sub-cluster bearing per type (rad)
  stadium: -0.6, landmark: 0.2, government: -1.4, market: 0.9, factory: 2.4,
  port: 1.7, house: 3.0, apartment: -2.6, restaurant: 0.5, temple: -2.0,
  school: 2.9, hospital: -1.0, infrastructure: 2.0, other: 1.2,
};
export const TYPE_COLOR: Record<string, string> = {
  house: "#84cc16", apartment: "#65a30d", restaurant: "#f97316", stadium: "#eab308",
  temple: "#a855f7", government: "#3b82f6", market: "#ec4899", factory: "#78716c",
  port: "#06b6d4", school: "#22c55e", hospital: "#ef4444", landmark: "#f59e0b",
  infrastructure: "#64748b", other: "#94a3b8",
};
export const TYPE_ICON: Record<string, string> = {
  house: "⌂", apartment: "▦", restaurant: "♨", stadium: "◎", temple: "†",
  government: "§", market: "⚖", factory: "⚙", port: "⚓", school: "✎",
  hospital: "+", landmark: "★", infrastructure: "⬢", other: "•",
};
function hashSeed(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed: number) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function inPolygon([x, y]: Pt, poly: Pt[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const TYPE_BEDS: Record<string, number> = { house: 6, apartment: 120 }; // effectModel typeBase; others 0
const SCALE_MULT: Record<string, number> = { small: 0.4, medium: 1, large: 2.5, landmark: 5 };
function bedsOf(b: Record<string, unknown>): number {
  const fx = b.simEffects as { populationCapacity?: number } | null;
  if (fx && typeof fx.populationCapacity === "number") return fx.populationCapacity;
  return Math.round((TYPE_BEDS[String(b.type)] ?? 0) * (SCALE_MULT[String(b.scale)] ?? 1));
}
function bedsBasisOf(b: Record<string, unknown>): BuildingPin["capacityBasis"] {
  const fx = b.simEffects as { populationCapacity?: number } | null;
  return fx && typeof fx.populationCapacity === "number" ? "registry-simEffects" : "type-scale-model";
}
export const BUILDING_PINS: BuildingPin[] = (() => {
  const trayCounters = new Map<string, number>();
  return (registry.buildings as Record<string, unknown>[]).map((b) => {
    const cityId = String(b.cityId);
    const city = cityById.get(cityId);
    const rand = rng(hashSeed(String(b.id)));
    let x: number | null = null, y: number | null = null, trayX = 0.5, trayY = 0.5;
    if (city?.placement === "map" && city.center && city.polygon) {
      const xs = city.polygon.map((p) => p[0]), ys = city.polygon.map((p) => p[1]);
      const rx = (Math.max(...xs) - Math.min(...xs)) / 2, ry = (Math.max(...ys) - Math.min(...ys)) / 2;
      const bearing = (TYPE_DIR[String(b.type)] ?? 0) + (rand() - 0.5) * 1.6;
      for (let attempt = 0; attempt < 60; attempt++) {
        const r = Math.sqrt(rand()) * 0.82;
        const a = bearing + (rand() - 0.5) * (attempt > 20 ? 6.28 : 1.8);
        const px = city.center[0] + Math.cos(a) * r * rx;
        const py = city.center[1] + Math.sin(a) * r * ry;
        if (inPolygon([px, py], city.polygon)) { x = px; y = py; break; }
      }
      if (x === null) { x = city.center[0] + (rand() - 0.5) * 0.008; y = city.center[1] + (rand() - 0.5) * 0.008; }
    } else {
      const n = trayCounters.get(cityId) ?? 0; trayCounters.set(cityId, n + 1);
      trayX = 0.12 + (n % 4) * 0.25; trayY = 0.25 + Math.floor(n / 4) * 0.35;
    }
    return {
      id: String(b.id), name: String(b.name), cityId, city: String(b.city),
      type: String(b.type), status: String(b.status), confidence: String(b.confidence),
      scale: String(b.scale), purpose: String(b.purpose ?? ""),
      x, y, trayX, trayY, placement: city?.placement ?? "tray",
      bedsCapacity: bedsOf(b), capacityBasis: bedsBasisOf(b),
      jobs: ((b.simEffects as { jobs?: number } | null)?.jobs) ?? 0,
    };
  });
})();

/* ---------------- modeled stats + realm clock + occupancy ---------------- */
export interface CityStats {
  name: string; region: string; populationMid: number | null;
  populationRange: [number, number] | null; daytimePopulationModeled: number | null;
  netCommutersModeled: number | null; avgVisitorsPresentModeled: number | null;
  inboundTripsModeled: number | null; outboundTripsModeled: number | null;
  gdpRubars: number | null; vibrancy: number | null;
  districts: { name: string; populationSharePctModeled: number; activitySharePctModeled: number }[];
}
export const CITY_STATS = (statsJson as unknown as { cities: Record<string, CityStats> }).cities;

/**
 * Realm clock: 33 human days = 1 realm year (CJ canon, Dec 28 2026),
 * anchored SY415.0 = 2026-12-28T08:00:00Z (midnight PT, "now ≈ SY415").
 * 365 realm days/year assumed => 1 realm day ≈ 2.17 human hours.
 * Anchor + days/year are flagged in UNCERTAIN_QUESTIONS for CJ to confirm.
 */
export const REALM_ANCHOR = { sy: 415, humanMs: Date.UTC(2026, 11, 28, 8, 0, 0), humanDaysPerRealmYear: 33, realmDaysPerYear: 365 };
export interface RealmTime { sy: number; dayOfYear: number; hour: number; minute: number; label: string }
export function realmTimeAt(nowMs: number): RealmTime {
  const realmYears = (nowMs - REALM_ANCHOR.humanMs) / (REALM_ANCHOR.humanDaysPerRealmYear * 86400000);
  const sy = REALM_ANCHOR.sy + realmYears;
  const dayFloat = (sy - Math.floor(sy)) * REALM_ANCHOR.realmDaysPerYear;
  const dayOfYear = Math.floor(dayFloat) + 1;
  const hourFloat = (dayFloat - Math.floor(dayFloat)) * 24;
  const hour = Math.floor(hourFloat), minute = Math.floor((hourFloat - hour) * 60);
  return { sy, dayOfYear, hour, minute,
    label: `SY${sy.toFixed(2)} · realm day ${dayOfYear}/${REALM_ANCHOR.realmDaysPerYear} · ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} realm time` };
}

/** Awake/active share of residents by realm hour (modeled curve). */
export function activityFactor(realmHour: number): number {
  const h = ((realmHour % 24) + 24) % 24;
  const curve: [number, number][] = [[0,.08],[5,.08],[7,.45],[9,.85],[12,.95],[14,.9],[17,.92],[19,.85],[21,.6],[23,.25],[24,.08]];
  for (let i = 1; i < curve.length; i++) {
    if (h <= curve[i][0]) { const [x0,y0]=curve[i-1],[x1,y1]=curve[i]; return y0 + (y1-y0)*((h-x0)/(x1-x0)); }
  }
  return 0.08;
}
/** Share of residents physically in-city (commuting dip midday). */
export function presenceFactor(realmHour: number): number {
  const a = activityFactor(realmHour);
  return 0.99 - 0.09 * a; // ~0.99 asleep at home, ~0.90 at peak activity
}
/**
 * Inferred neighborhood housing (CJ fix, 2026-12-29): the registry lists
 * mostly landmarks/stadiums/government, so registered homes alone zeroed
 * 10 cities. But every standing building with jobs implies workers, and
 * workers imply homes around it that nobody registered. Inferred beds =
 * standing jobs x 1.6 residents per job (labor force ~62% of residents).
 * Confidence-flagged inferred/modeled, never canon; replaced by the
 * world-backup scan / mayor registration when those land.
 */
export const INFERRED_RESIDENTS_PER_JOB = 1.6;
export function standingJobs(cityId: string): number {
  return BUILDING_PINS.filter((p) => p.cityId === cityId && p.status === "standing")
    .reduce((a, p) => a + p.jobs, 0);
}
export function inferredNeighborhoodBeds(cityId: string): number {
  return Math.round(standingJobs(cityId) * INFERRED_RESIDENTS_PER_JOB);
}
export function registeredBeds(cityId: string): number {
  return BUILDING_PINS.filter((p) => p.cityId === cityId && p.status === "standing")
    .reduce((a, p) => a + p.bedsCapacity, 0);
}
/** Capacity-based displayed population: max(registered beds, inferred neighborhood beds). */
export function capacityPopulation(cityId: string): number {
  return Math.max(registeredBeds(cityId), inferredNeighborhoodBeds(cityId));
}
export interface Occupancy { present: number; active: number; visitors: number; formula: string }
export function cityOccupancy(cityId: string, realmHour: number): Occupancy | null {
  const s = CITY_STATS[cityId];
  if (!s) return null;
  // CJ rule: displayed population is capacity-based (beds); old
  // populationMid is reference only. Fog/unset starts fresh from capacity.
  const displayedPop = capacityPopulation(cityId);
  const scaleVsReference = s.populationMid ? displayedPop / s.populationMid : 0;
  const visitors = Math.round((s.avgVisitorsPresentModeled ?? 0) * scaleVsReference * (0.35 + 0.65 * activityFactor(realmHour)));
  const commuterAdj = Math.round((s.netCommutersModeled ?? 0) * scaleVsReference * activityFactor(realmHour));
  const present = Math.round(displayedPop * presenceFactor(realmHour)) + visitors + commuterAdj;
  const active = Math.round(present * activityFactor(realmHour));
  return { present, active, visitors,
    formula: `present ≈ capacity population ${displayedPop.toLocaleString()} beds (reference popMid ${s.populationMid?.toLocaleString() ?? "unset/fog"}) × presence ${presenceFactor(realmHour).toFixed(2)} + visitors ${visitors.toLocaleString()} + net commuters ${commuterAdj.toLocaleString()}; active ≈ present × activity ${activityFactor(realmHour).toFixed(2)} (realm hour ${realmHour.toFixed(1)}) — modeled estimate, not canon` };
}
const TYPE_ACTIVITY: Record<string, [number, number]> = { // [day weight, night weight]
  house: [.5, 1], apartment: [.5, 1], restaurant: [1, .7], stadium: [.35, .8],
  temple: [.7, .2], government: [1, .1], market: [1, .3], factory: [1, .35],
  port: [.9, .4], school: [1, .05], hospital: [.9, .8], landmark: [.9, .5],
  infrastructure: [.8, .5], other: [.8, .4],
};
const SCALE_W: Record<string, number> = { small: 0.4, medium: 1, large: 2.5, landmark: 5 };
/** Modeled people at one building now: city active × type/scale share. */
export function buildingOccupancy(pin: BuildingPin, realmHour: number): number | null {
  const occ = cityOccupancy(pin.cityId, realmHour);
  if (!occ) return null;
  if (pin.status === "planned") return 0;
  const a = activityFactor(realmHour);
  const w = (p: BuildingPin) => { const [d, n] = TYPE_ACTIVITY[p.type] ?? [.8, .4];
    return (SCALE_W[p.scale] ?? 1) * (d * a + n * (1 - a)) * (p.status === "ruined" ? 0.02 : 1); };
  const siblings = BUILDING_PINS.filter((p) => p.cityId === pin.cityId);
  const total = siblings.reduce((sum, p) => sum + w(p), 0);
  // Only a modeled slice of active people are at registered buildings.
  return Math.round(occ.active * 0.35 * (w(pin) / Math.max(total, 0.0001)));
}

/* ---------------- housing capacity vs population (CJ rules) ----------------
 * HARD CAP: 1 bed = 1 person, big bed = 2 (bedsCapacity counts person-
 * beds). Population is capped at beds — no soft multipliers, no scaled
 * occupants per home. No auto-housing: capacity grows ONLY when a mayor
 * commissions it (builder); planned pipeline below is commissioned
 * projects only and never auto-grows in projections.
 * Count apartments/beds/capacity; if population mismatches capacity,
 * scale population-per-home by the factor; the builder keeps building
 * capacity (planned pipeline); population unset/fog => population
 * starts fresh from housing capacity (flagged, never silently invented).
 * Registered buildings are mostly landmarks, so registered beds are a
 * small sample of true housing stock — the scaling factor exposes that
 * instead of hiding it. All figures modeled, not canon. */
export interface HousingCapacity {
  cityId: string;
  registeredHomes: number;          // standing house+apartment buildings
  apartments: number; houses: number;
  bedsCapacityStanding: number;     // total beds = max(registered, inferred neighborhood)
  bedsRegisteredStanding: number;   // modeled beds in standing registered homes
  bedsInferredNeighborhood: number; // inferred beds from standing-building jobs x1.6 (low confidence)
  standingJobs: number;             // modeled jobs in standing buildings (basis for inferred beds)
  bedsCapacityPlanned: number;      // builder pipeline: planned homes' beds
  bedsCapacityRuined: number;
  populationMid: number | null;     // reference only; null = unset/fog
  displayedPopulation: number;      // capacity-based (standing beds), modeled — THE displayed population
  referencePopulationMid: number | null;
  /** pop / standing beds; >1 = each registered home must scale up. */
  occupancyScalingFactor: number | null;
  /** Reference people per registered home (diagnostic only — hard cap is beds, this occupancy is NOT allowed). */
  scaledPeoplePerHome: number | null;
  headroomBeds: number | null;      // standing+planned beds - population
  shortageBeds: number | null;      // max(0, population - standing beds)
  /** Fog/unset only: fresh-start population = housing capacity. */
  freshStartPopulation: number | null;
  mismatch: "ok" | "large" | "extreme" | "unset-population" | "no-registered-homes";
  note: string;
}
export function housingCapacity(cityId: string): HousingCapacity {
  const pins = BUILDING_PINS.filter((p) => p.cityId === cityId);
  const homes = pins.filter((p) => p.type === "house" || p.type === "apartment");
  const sum = (status: string) => homes.filter((p) => p.status === status).reduce((a, p) => a + p.bedsCapacity, 0);
  const registered = sum("standing"), planned = sum("planned"), ruined = sum("ruined");
  const inferred = inferredNeighborhoodBeds(cityId);
  const standing = Math.max(registered, inferred);
  const pop = CITY_STATS[cityId]?.populationMid ?? null;
  const standingHomes = homes.filter((p) => p.status === "standing").length;
  const factor = pop != null && standing > 0 ? pop / standing : null;
  const mismatch: HousingCapacity["mismatch"] =
    pop == null ? "unset-population" : standing === 0 ? "no-registered-homes"
    : factor! > 50 ? "extreme" : factor! > 3 ? "large" : "ok";
  return {
    cityId, registeredHomes: standingHomes,
    apartments: homes.filter((p) => p.type === "apartment" && p.status === "standing").length,
    houses: homes.filter((p) => p.type === "house" && p.status === "standing").length,
    bedsCapacityStanding: standing, bedsRegisteredStanding: registered,
    bedsInferredNeighborhood: inferred, standingJobs: standingJobs(cityId),
    bedsCapacityPlanned: planned, bedsCapacityRuined: ruined,
    populationMid: pop, displayedPopulation: standing, referencePopulationMid: pop, occupancyScalingFactor: factor,
    scaledPeoplePerHome: pop != null && standingHomes > 0 ? pop / standingHomes : null,
    headroomBeds: pop != null ? standing + planned - pop : null,
    shortageBeds: pop != null ? Math.max(0, pop - standing) : null,
    freshStartPopulation: pop == null ? standing + planned : null,
    mismatch,
    note: pop == null
      ? `Population unset/fog: starts fresh from housing capacity — displayed population ${standing} (standing beds) + builder pipeline ${planned} beds. Capacity grows only when the mayor commissions it (builder) — no auto-housing; population capped at beds, flagged modeled.`
      : standing === 0
        ? `Displayed population rescaled to housing capacity: 0 beds — no standing buildings/jobs registered (reference popMid ${pop.toLocaleString()}). Commissioned pipeline adds ${planned} modeled beds only if/when the mayor commissions it — no auto-housing, population capped at beds.`
        : `Displayed population rescaled to housing capacity: ${standing.toLocaleString()} beds = max(${registered.toLocaleString()} registered-home beds, ${inferred.toLocaleString()} inferred neighborhood beds from ${standingJobs(cityId).toLocaleString()} standing-building jobs ×${INFERRED_RESIDENTS_PER_JOB}, low confidence) vs reference popMid ${pop.toLocaleString()} (occupancy scaling ×${factor!.toFixed(1)}). Commissioned pipeline +${planned} beds (mayor-commissioned only, no auto-housing); population hard-capped at beds.`,
  };
}
export const HOUSING_MISMATCH_QUESTIONS: UncertainQuestion[] = INFERRED_CITIES
  .filter((c) => c.placement !== "tray")
  .map((c) => ({ c, h: housingCapacity(c.cityId) }))
  .filter(({ h }) => h.mismatch === "extreme" || h.mismatch === "large" || h.mismatch === "no-registered-homes" || h.mismatch === "unset-population")
  .map(({ c, h }) => ({
    cityId: c.cityId, city: c.name, disputed: h.mismatch === "extreme" || h.mismatch === "unset-population",
    kind: "building-cluster" as const, askWho: c.askWho,
    where: `housing capacity vs population (${h.mismatch})`,
    question: `${c.name}: ${h.note} Confirm true housing stock / beds, or accept scaled population-per-home?`,
  }));

/** Machine-readable rescale export (also lib/maps/capacity-rescale.json,
 * regenerated by scripts/build-inferred-map.mjs): parent integration
 * multiplies GDP/economy/movement absolutes by scaleFactor. */
export interface CapacityRescale {
  cityId: string; capacityPopulation: number; referencePopulationMid: number | null;
  scaleFactor: number | null; occupancyScalingFactor: number | null;
  bedsPlannedPipeline: number; populationUnset: boolean;
}
export const CAPACITY_RESCALE: CapacityRescale[] = INFERRED_CITIES
  .filter((c) => c.placement !== "tray")
  .map((c) => { const h = housingCapacity(c.cityId); return {
    cityId: c.cityId, capacityPopulation: h.displayedPopulation,
    referencePopulationMid: h.referencePopulationMid,
    scaleFactor: h.referencePopulationMid ? h.displayedPopulation / h.referencePopulationMid : null,
    occupancyScalingFactor: h.occupancyScalingFactor,
    bedsPlannedPipeline: h.bedsCapacityPlanned, populationUnset: h.referencePopulationMid == null,
  }; });

/* ---------------- border decision table (CJ: "show me what you've decided") ---------------- */
export interface BorderDecision {
  cityId: string; city: string; placement: InferredCity["placement"];
  confidence: GeometryConfidence; disputed: boolean;
  /** Short plain-language border decision + why (full basis on the city). */
  decision: string;
  buildingsStanding: number; buildingsTotal: number;
  bedsRegistered: number; bedsInferred: number; bedsTotal: number;
  askWho: string; question?: string;
}
export const BORDER_DECISIONS: BorderDecision[] = INFERRED_CITIES.map((c) => {
  const h = housingCapacity(c.cityId);
  const pins = BUILDING_PINS.filter((p) => p.cityId === c.cityId);
  return {
    cityId: c.cityId, city: c.name, placement: c.placement,
    confidence: c.confidence, disputed: c.disputed,
    decision: c.basis,
    buildingsStanding: pins.filter((p) => p.status === "standing").length,
    buildingsTotal: pins.length,
    bedsRegistered: h.bedsRegisteredStanding, bedsInferred: h.bedsInferredNeighborhood,
    bedsTotal: h.bedsCapacityStanding,
    askWho: c.askWho, question: c.question,
  };
});
