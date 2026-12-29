/**
 * Widget dashboard layer (CJ dashboard phase): catalog, layout, marketplace
 * configs, dashboard-agent generator, custom-stat fairness gate.
 * Pure data + functions: no I/O, no React. Persistence lives in the component
 * (localStorage first, Firestore sim_dashboard_prefs merge when signed in).
 * Fairness rule (CJ): nothing user-created goes public until verified —
 * shared widgets/custom stats carry `verified:false` until GM/CJ review.
 */

export type WidgetKind =
  | "realm-clock" | "feed-latest" | "city-stats" | "situations" | "approvals"
  | "economy" | "movement" | "map-mini" | "standings" | "news" | "news-day" | "buildings"
  | "chart-timeseries" | "chart-comparison" | "chart-heatmap" | "chatter"
  | "custom-stat" | "custom";

export interface WidgetConfig {
  /** Instance id (unique in a layout). */
  id: string;
  kind: WidgetKind;
  title: string;
  /** Free-form, validated per kind by the renderer (cityId, metric, limit…). */
  params: Record<string, string | number | boolean>;
  size: "s" | "m" | "l";
}

export interface CatalogEntry {
  kind: WidgetKind;
  title: string;
  blurb: string;
  category: string;
  defaultSize: WidgetConfig["size"];
  defaultParams: WidgetConfig["params"];
  /** Marketplace curation fields. Starter widgets are verified by definition. */
  author: string;
  rating: number | null;
  installs: number;
  verified: boolean;
}

export const WIDGET_CATALOG: CatalogEntry[] = [
  { kind: "realm-clock", title: "Realm clock", blurb: "Settlement Year now, season, Super Block anchor.", category: "Realm", defaultSize: "s", defaultParams: {}, author: "Realm", rating: null, installs: 0, verified: true },
  { kind: "feed-latest", title: "Feed latest", blurb: "Newest mirrored Instagram actions.", category: "Realm", defaultSize: "m", defaultParams: { limit: 5 }, author: "Realm", rating: null, installs: 0, verified: true },
  { kind: "city-stats", title: "City stats", blurb: "Every city, realm-first; your cities marked ★.", category: "Cities", defaultSize: "l", defaultParams: { metric: "gdpRubars" }, author: "Realm", rating: null, installs: 0, verified: true },
  { kind: "situations", title: "Situations", blurb: "Open situations needing a decision.", category: "Play", defaultSize: "m", defaultParams: {}, author: "Realm", rating: null, installs: 0, verified: true },
  { kind: "approvals", title: "Approvals & clarifications", blurb: "Outbound posts/DMs and GM questions awaiting you.", category: "Play", defaultSize: "m", defaultParams: {}, author: "Realm", rating: null, installs: 0, verified: true },
  { kind: "economy", title: "Economy snapshot", blurb: "Realm GDP, treasuries, credit ratings.", category: "Economy", defaultSize: "m", defaultParams: {}, author: "Realm", rating: null, installs: 0, verified: true },
  { kind: "movement", title: "Movement", blurb: "Tourist flows, net migration, commuters, shadow GDP (modeled).", category: "World", defaultSize: "m", defaultParams: {}, author: "Realm", rating: null, installs: 0, verified: true },
  { kind: "map-mini", title: "Map mini", blurb: "City vibrancy at a glance; BlueMap on click.", category: "World", defaultSize: "m", defaultParams: {}, author: "Realm", rating: null, installs: 0, verified: true },
  { kind: "standings", title: "Standings", blurb: "RFL titles (mirrored) and Cascade.", category: "Sport", defaultSize: "m", defaultParams: {}, author: "Realm", rating: null, installs: 0, verified: true },
  { kind: "news-day", title: "News of the Day", blurb: "GM-written daily headlines from feed/logs; feed unchanged.", category: "Realm", defaultSize: "m", defaultParams: { limit: 6 }, author: "Realm", rating: null, installs: 0, verified: true },
  { kind: "news", title: "News of the Week", blurb: "Latest Saturday journal edition.", category: "Realm", defaultSize: "s", defaultParams: {}, author: "Realm", rating: null, installs: 0, verified: true },
  { kind: "buildings", title: "Buildings", blurb: "Registry counts by city and type.", category: "World", defaultSize: "m", defaultParams: {}, author: "Realm", rating: null, installs: 0, verified: true },
  { kind: "chart-timeseries", title: "Timeline density", blurb: "Recorded events per decade, SY-15 → SY415.", category: "Charts", defaultSize: "l", defaultParams: {}, author: "Realm", rating: null, installs: 0, verified: true },
  { kind: "chart-comparison", title: "City comparison", blurb: "GDP / vibrancy / titles side by side.", category: "Charts", defaultSize: "l", defaultParams: { metric: "vibrancy" }, author: "Realm", rating: null, installs: 0, verified: true },
  { kind: "chart-heatmap", title: "Vibrancy heatmap", blurb: "City × metric heat grid.", category: "Charts", defaultSize: "l", defaultParams: {}, author: "Realm", rating: null, installs: 0, verified: true },
  { kind: "chatter", title: "Villager chatter", blurb: "Ambient talk from the cities.", category: "World", defaultSize: "m", defaultParams: {}, author: "Realm", rating: null, installs: 0, verified: true },
];

export interface WidgetLayout {
  version: 1;
  widgets: WidgetConfig[];
  /** City ids the user marks as theirs (★ in realm-first views). */
  ownCityIds: string[];
}

let counter = 0;
export function newWidgetId(kind: string): string {
  counter += 1;
  return `${kind}-${Date.now().toString(36)}-${counter}`;
}

export function instantiate(entry: CatalogEntry): WidgetConfig {
  return { id: newWidgetId(entry.kind), kind: entry.kind, title: entry.title, params: { ...entry.defaultParams }, size: entry.defaultSize };
}

/**
 * Clear, easy base dashboard (CJ, visuals first): clock + News of the
 * Day headline boxes on row one, feed + economy on row two, map +
 * standings on row three (6-column grid: s=2, m=3, l=4). Everything
 * else is one marketplace install away. This only seeds NEW layouts —
 * normalizeWidgetLayout preserves a stored layout's widgets/sizes
 * exactly, so existing users are never wiped or rearranged.
 */
export function defaultWidgetLayout(): WidgetLayout {
  const pick = (kind: WidgetKind, size: WidgetConfig["size"]) => ({
    ...instantiate(WIDGET_CATALOG.find((c) => c.kind === kind)!),
    size,
  });
  return {
    version: 1,
    ownCityIds: [],
    widgets: [
      pick("realm-clock", "s"),
      pick("news-day", "l"),
      pick("feed-latest", "m"),
      pick("economy", "m"),
      pick("map-mini", "l"),
      pick("standings", "s"),
    ],
  };
}

/** Resize cycle for the edit-mode size button: s → m → l → s. */
export function cycleWidgetSize(size: WidgetConfig["size"]): WidgetConfig["size"] {
  return size === "s" ? "m" : size === "m" ? "l" : "s";
}

const KINDS = new Set(WIDGET_CATALOG.map((c) => c.kind).concat(["custom-stat", "custom"]));

/** Total normalization: any stored/imported garbage yields a renderable layout. */
export function normalizeWidgetLayout(raw: unknown): WidgetLayout {
  if (!raw || typeof raw !== "object") return defaultWidgetLayout();
  const d = raw as Record<string, unknown>;
  const widgets: WidgetConfig[] = [];
  if (Array.isArray(d.widgets)) {
    for (const w of d.widgets.slice(0, 60)) {
      if (!w || typeof w !== "object") continue;
      const e = w as Record<string, unknown>;
      if (typeof e.kind !== "string" || !KINDS.has(e.kind as WidgetKind)) continue;
      widgets.push({
        id: typeof e.id === "string" && e.id ? e.id : newWidgetId(e.kind),
        kind: e.kind as WidgetKind,
        title: typeof e.title === "string" && e.title ? e.title.slice(0, 80) : e.kind,
        params: e.params && typeof e.params === "object" ? (e.params as WidgetConfig["params"]) : {},
        size: e.size === "s" || e.size === "l" ? e.size : "m",
      });
    }
  }
  return {
    version: 1,
    widgets: widgets.length ? widgets : defaultWidgetLayout().widgets,
    ownCityIds: Array.isArray(d.ownCityIds) ? d.ownCityIds.filter((x): x is string => typeof x === "string").slice(0, 32) : [],
  };
}

export function exportPreset(layout: WidgetLayout, name: string): string {
  return JSON.stringify({ preset: name.slice(0, 80), exportedFrom: "cowboy-city-dashboard", layout }, null, 1);
}
export function importPreset(text: string): WidgetLayout {
  const parsed = JSON.parse(text) as Record<string, unknown>;
  return normalizeWidgetLayout(parsed.layout ?? parsed);
}

// ---------------------------------------------------------------------------
// Dashboard agent: natural-language request -> widget config preview.
// Deterministic generator stub (no AI key in repo). Fabric interface: a
// fabric dashboard-agent may replace `generateWidgetConfig` with a model call
// returning the same {config, explanation, needsClarification} shape; the UI
// approval step (preview -> user approves -> save) stays identical.
// ---------------------------------------------------------------------------

export interface AgentResult {
  config: WidgetConfig;
  explanation: string;
  needsClarification: string | null;
}

const CITY_WORDS: Record<string, string> = {
  cascadia: "cascadia", "cowboy city": "cowboy-city", kelpington: "kelpington",
  "evan city": "evan-city", "chess city": "chess-city", "turtle shores": "turtle-shores",
  "coronado springs": "coronado-springs", heterostine: "heterostine", homosrael: "homosrael",
  "birch springs": "birch-springs", "pig kingdom": "pig-kingdom", wythria: "wythria",
  "smurf village": "smurf-village", "nether city": "nether-city", "mos eisley": "mos-eisley", "h-town": "h-town",
};

export function generateWidgetConfig(request: string): AgentResult {
  const q = request.toLowerCase();
  const cityId = Object.entries(CITY_WORDS).find(([w]) => q.includes(w))?.[1];
  const metric = /vibran/.test(q) ? "vibrancy" : /title|champion|super block/.test(q) ? "titles" : "gdpRubars";
  const mk = (kind: WidgetKind, title: string, params: WidgetConfig["params"], explanation: string, size: WidgetConfig["size"] = "m"): AgentResult => ({
    config: { id: newWidgetId(kind), kind, title, params, size },
    explanation,
    needsClarification: null,
  });
  if (/heat/.test(q)) return mk("chart-heatmap", "Vibrancy heatmap", {}, "Heat grid of every city × metric from reported stats.", "l");
  if (/chart|graph|compare|versus|vs\.?\b|trend|over time|history/.test(q))
    return mk(/over time|trend|history|timeline/.test(q) ? "chart-timeseries" : "chart-comparison",
      cityId ? `Comparison — ${metric}` : "City comparison", { metric, ...(cityId ? { cityId } : {}) },
      `Bar comparison by ${metric}${cityId ? `, highlighting ${cityId}` : ""}, from reported stats only (fog of war applies).`, "l");
  if (/feed|post|instagram|latest|happening/.test(q)) return mk("feed-latest", "Feed latest", { limit: 8 }, "Newest mirrored Instagram actions.");
  if (/movement|tourist|migrat|immigr|commut|shadow|where.*work/.test(q)) return mk("movement", "Movement", {}, "Modeled tourist origin/destination, net migration, commuting and shadow-GDP share — confidence-flagged, not canon.");
  if (/econom|gdp|treasury|debt|credit|rubar|money/.test(q)) return mk("economy", "Economy snapshot", {}, "Realm GDP and per-city credit/stability from reported figures.");
  if (/map|where|border|territor/.test(q)) return mk("map-mini", "Map mini", {}, "City vibrancy map; full BlueMap loads on click (free-tier).");
  if (/standing|league|rfl|cascade|sport/.test(q)) return mk("standings", "Standings", {}, "RFL titles mirrored from Instagram; Cascade is in-sim.");
  if (/headline|news of the day|today|daily news/.test(q)) return mk("news-day", "News of the Day", { limit: 6 }, "GM-written daily headlines from the feed and logs; the feed itself is unchanged.");
  if (/news|journal|week/.test(q)) return mk("news", "News of the Week", {}, "Latest Saturday journal edition.", "s");
  if (/building|restaurant|house|apartment|registry/.test(q)) return mk("buildings", "Buildings", cityId ? { cityId } : {}, "Building registry counts by city/type.");
  if (/situation|decision|pending|approval|clarif/.test(q)) return mk("approvals", "Approvals & clarifications", {}, "Things awaiting your decision.");
  if (/chatter|villager|talk|rumou?r/.test(q)) return mk("chatter", "Villager chatter", {}, "Ambient city talk (non-canon flavor).");
  if (/clock|year|date|season|when/.test(q)) return mk("realm-clock", "Realm clock", {}, "Current Settlement Year and anchors.", "s");
  if (cityId || /stat|city|cities/.test(q))
    return mk("city-stats", cityId ? `City stats — ${cityId}` : "City stats", { metric, ...(cityId ? { cityId } : {}) },
      "Realm-first city table; your cities marked ★. Reported stats only.", "l");
  return {
    ...mk("custom", request.slice(0, 60) || "Custom widget", { request: request.slice(0, 300) },
      "No starter widget matches exactly — saved as a custom widget request for the dashboard agent/GM to build out."),
    needsClarification: "Which data should this show — a city, a metric (GDP/vibrancy/titles), the feed, or something new?",
  };
}

// ---------------------------------------------------------------------------
// Custom stats: user-created, fairness/viability gate (CJ: nothing public
// until verified). Private to creator until GM verification flips `verified`.
// ---------------------------------------------------------------------------

export interface CustomStat {
  id: string;
  name: string;
  definition: string;
  unit: string;
  scope: "city" | "realm" | "team";
  formula: string;
  creatorUid: string;
  creatorName: string;
  visibility: "private" | "pending-verification" | "public";
  verified: boolean;
  gmNote: string | null;
}

export function validateCustomStat(input: Partial<CustomStat>): string[] {
  const errors: string[] = [];
  if (!input.name?.trim()) errors.push("Name is required.");
  if ((input.name?.length ?? 0) > 60) errors.push("Name must be ≤60 characters.");
  if (!input.definition?.trim() || input.definition.trim().length < 20)
    errors.push("Definition must explain, in ≥20 characters, what the stat measures and how it is observed in-world.");
  if (!input.unit?.trim()) errors.push("Unit is required (e.g. Rubars, %, index 0–100).");
  if (!input.formula?.trim()) errors.push("Formula/inputs are required — which reported stats or records feed it?");
  if (/secret|private stat|fog|true (military|treasury|debt)/i.test(`${input.definition} ${input.formula}`))
    errors.push("Fairness: a public stat cannot be defined over fog/private data. Use reported stats, or keep it private.");
  return errors;
}

/** Shared marketplace widget config (user-published). Public only if verified. */
export interface SharedWidget {
  id: string;
  config: WidgetConfig;
  authorUid: string;
  authorName: string;
  rating: number | null;
  ratingCount: number;
  installs: number;
  verified: boolean;
  curated: boolean;
}
