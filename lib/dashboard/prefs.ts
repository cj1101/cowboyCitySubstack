/**
 * Dashboard prefs: read / validate / normalize (Phase 3 brief §2.2/§5).
 *
 * `sim_dashboard_prefs/{uid}` is presentation state — Dana A.5's one
 * deliberate browser-writable sim-prefixed doc. It carries no world
 * state, is never read by the resolver/committer/snapshot writer, and
 * never appears in the Log. The normalization here is pure and total:
 * ANY stored doc — including docs written by future layout versions —
 * yields a renderable layout (§2.2 client obligations):
 *
 * - unknown panelIds are ignored (registry forward-compatibility),
 * - unknown variants fall back to the panel default,
 * - duplicate panel entries: the first wins,
 * - order is normalized deterministically (stable sort by stored order,
 *   ties broken by registry default order) and re-sequenced 0..n-1,
 * - panels missing from the doc render at their registry defaults,
 * - a non-string defaultCityId is treated as absent (the §5.3 fallback
 *   chain validates the faction reference at resolve time, not here).
 *
 * No prefs doc ⇒ the shipped default layout — byte-identical to a
 * reset-to-defaults render (brief §5.1; P3-G5).
 */

import { doc, serverTimestamp, setDoc, type Firestore } from "firebase/firestore";
import { PANEL_BY_ID, PANEL_REGISTRY, type PanelId } from "./registry";

/**
 * Registry lookup by stored panelId string. Integration reconciliation
 * (Build Lead): the panels module's registry (June) governs — it keys
 * entries by the PanelId union in PANEL_BY_ID rather than the lead
 * draft's getPanel() helper. Unknown ids resolve to undefined, which
 * normalization already treats as "ignore, never an error".
 */
function getPanel(panelId: string) {
  return PANEL_BY_ID[panelId as PanelId];
}

export const PREFS_LAYOUT_VERSION = 1;

export interface ResolvedPanel {
  panelId: string;
  visible: boolean;
  /** Normalized sequential order (0..n-1) after resolution. */
  order: number;
  variant: string | null;
}

export interface DashboardLayout {
  layoutVersion: number;
  panels: ResolvedPanel[];
  defaultCityId: string | null;
  /** Section-level layout (CJ fully-editable dashboard): EVERY block on
   *  the home page — the commons tile strip, the widget dashboard, and
   *  each registry panel (incl. take-action) — is a movable / removable /
   *  resizable section. Authoritative for block order, visibility and
   *  width; `panels` above stays authoritative for panel variants and is
   *  kept in sync (visible/order) for older readers. Persisted as the
   *  `sectionLayout` merge field on sim_dashboard_prefs + localStorage. */
  sectionLayout: SectionLayoutEntry[];
}

export type SectionSize = "s" | "m" | "l" | "full";
/** "commons" = realm-commons tile strip, "widgets" = widget dashboard,
 *  otherwise a registry PanelId. */
export type SectionId = "commons" | "widgets" | PanelId;

export interface SectionLayoutEntry {
  id: SectionId;
  visible: boolean;
  /** Normalized sequential order (0..n-1) after resolution. */
  order: number;
  size: SectionSize;
}

const SECTION_SIZES: ReadonlySet<string> = new Set(["s", "m", "l", "full"]);

/** Shipped block widths on the 6-column dashboard grid. */
const DEFAULT_SECTION_SIZE: Record<string, SectionSize> = {
  commons: "full",
  widgets: "full",
  "world-strip": "full",
  "my-city": "l",
  "action-box": "s",
  digest: "m",
  "situations-peek": "m",
  "city-grid": "full",
  "town-hall": "m",
  contests: "m",
  "npc-team": "m",
  sports: "m",
  "lore-highlights": "m",
};

/** Panels that render as dashboard sections (reserve panels never do). */
const SECTION_PANEL_IDS: PanelId[] = PANEL_REGISTRY.filter(
  (p) => !p.reserve && p.shipsInPhase <= 3
).map((p) => p.panelId);

/** Cleaner shipped block order: commons, widgets, world, my city,
 *  take-action up top, then the rest in registry order. */
const DEFAULT_SECTION_ORDER: SectionId[] = [
  "commons",
  "widgets",
  "world-strip",
  "my-city",
  "action-box",
  ...SECTION_PANEL_IDS.filter(
    (id) => !["world-strip", "my-city", "action-box"].includes(id)
  ),
];

function defaultSectionVisible(id: SectionId): boolean {
  if (id === "commons" || id === "widgets") return true;
  return PANEL_BY_ID[id]?.defaultVisible ?? false;
}

/**
 * The shipped section layout. When `panels` is given (a member's stored
 * panel layout with no sectionLayout yet), sections synthesize from it —
 * commons + widgets first, then panels in their stored order/visibility —
 * so existing users keep exactly the dashboard they had.
 */
export function defaultSectionLayout(
  panels?: ResolvedPanel[]
): SectionLayoutEntry[] {
  if (panels) {
    const byId = new Map(panels.map((p) => [p.panelId, p]));
    const ids: SectionId[] = [
      "commons",
      "widgets",
      ...[...panels]
        .sort((a, b) => a.order - b.order)
        .map((p) => p.panelId as PanelId)
        .filter((id) => SECTION_PANEL_IDS.includes(id)),
    ];
    return ids.map((id, order) => ({
      id,
      visible:
        id === "commons" || id === "widgets"
          ? true
          : (byId.get(id)?.visible ?? defaultSectionVisible(id)),
      order,
      size: DEFAULT_SECTION_SIZE[id] ?? "m",
    }));
  }
  return DEFAULT_SECTION_ORDER.map((id, order) => ({
    id,
    visible: defaultSectionVisible(id),
    order,
    size: DEFAULT_SECTION_SIZE[id] ?? "m",
  }));
}

/** Total normalization of a stored sectionLayout; missing/unknown entries
 *  resolve to shipped defaults appended in default order. */
export function normalizeSectionLayout(
  raw: unknown,
  panels: ResolvedPanel[]
): SectionLayoutEntry[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return defaultSectionLayout(panels);
  }
  const valid = new Set<string>(["commons", "widgets", ...SECTION_PANEL_IDS]);
  const panelVisible = new Map(panels.map((p) => [p.panelId, p.visible]));
  const seen = new Map<string, { entry: SectionLayoutEntry; rawOrder: number }>();
  raw.forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    const e = item as Record<string, unknown>;
    if (typeof e.id !== "string" || !valid.has(e.id) || seen.has(e.id)) return;
    const id = e.id as SectionId;
    seen.set(id, {
      rawOrder:
        typeof e.order === "number" && Number.isFinite(e.order) ? e.order : index,
      entry: {
        id,
        visible:
          typeof e.visible === "boolean"
            ? e.visible
            : id === "commons" || id === "widgets"
              ? true
              : (panelVisible.get(id) ?? defaultSectionVisible(id)),
        order: 0,
        size:
          typeof e.size === "string" && SECTION_SIZES.has(e.size)
            ? (e.size as SectionSize)
            : (DEFAULT_SECTION_SIZE[id] ?? "m"),
      },
    });
  });
  if (seen.size === 0) return defaultSectionLayout(panels);
  // Sections missing from the doc (e.g. shipped after it was saved) are
  // appended at their defaults so they are always restorable in Customize.
  DEFAULT_SECTION_ORDER.forEach((id, i) => {
    if (!seen.has(id)) {
      seen.set(id, {
        rawOrder: 1000 + i,
        entry: {
          id,
          visible:
            id === "commons" || id === "widgets"
              ? true
              : (panelVisible.get(id) ?? defaultSectionVisible(id)),
          order: 0,
          size: DEFAULT_SECTION_SIZE[id] ?? "m",
        },
      });
    }
  });
  const defaultIndex = new Map(DEFAULT_SECTION_ORDER.map((id, i) => [id, i]));
  return [...seen.values()]
    .sort(
      (a, b) =>
        a.rawOrder - b.rawOrder ||
        (defaultIndex.get(a.entry.id) ?? 99) - (defaultIndex.get(b.entry.id) ?? 99)
    )
    .map(({ entry }, order) => ({ ...entry, order }));
}

/** The shipped default layout, from the registry alone. */
export function defaultLayout(): DashboardLayout {
  return {
    layoutVersion: PREFS_LAYOUT_VERSION,
    panels: PANEL_REGISTRY.map((p) => ({
      panelId: p.panelId,
      visible: p.defaultVisible,
      order: p.defaultOrder,
      variant: p.defaultVariant,
    })).sort((a, b) => a.order - b.order),
    defaultCityId: null,
    sectionLayout: defaultSectionLayout(),
  };
}

interface StoredPanel {
  panelId: string;
  visible: boolean;
  order: number;
  variant: string | null;
  registryOrder: number;
}

/** Pure normalization of a raw stored prefs doc (or null/garbage). */
export function normalizePrefs(raw: unknown): DashboardLayout {
  const defaults = defaultLayout();
  if (!raw || typeof raw !== "object") return defaults;
  const data = raw as Record<string, unknown>;

  const stored = new Map<string, StoredPanel>();
  if (Array.isArray(data.panels)) {
    for (const entry of data.panels) {
      if (!entry || typeof entry !== "object") continue;
      const e = entry as Record<string, unknown>;
      if (typeof e.panelId !== "string") continue;
      const def = getPanel(e.panelId);
      if (!def) continue; // unknown panelId: ignored, never an error
      if (stored.has(def.panelId)) continue; // first occurrence wins
      const variant =
        typeof e.variant === "string" &&
        def.variants.some((variant) => variant.id === e.variant)
          ? e.variant
          : def.defaultVariant;
      stored.set(def.panelId, {
        panelId: def.panelId,
        visible: typeof e.visible === "boolean" ? e.visible : def.defaultVisible,
        order: typeof e.order === "number" && Number.isFinite(e.order) ? e.order : def.defaultOrder,
        variant,
        registryOrder: def.defaultOrder,
      });
    }
  }

  const merged: StoredPanel[] = PANEL_REGISTRY.map((def) => {
    const s = stored.get(def.panelId);
    if (s) return s;
    return {
      panelId: def.panelId,
      visible: def.defaultVisible,
      order: def.defaultOrder,
      variant: def.defaultVariant,
      registryOrder: def.defaultOrder,
    };
  });

  // Deterministic order normalization: stable sort by (stored order,
  // registry order), then re-sequence. Duplicate stored orders therefore
  // resolve identically on every client (brief §2.2).
  merged.sort((a, b) => a.order - b.order || a.registryOrder - b.registryOrder);
  let panels: ResolvedPanel[] = merged.map((p, index) => ({
    panelId: p.panelId,
    visible: p.visible,
    order: index,
    variant: p.variant,
  }));

  // Section layout: stored sectionLayout wins; absent (pre-section doc,
  // or a localStorage fallback injected by the caller) it synthesizes
  // from the stored panel order/visibility so nothing moves for
  // existing users. Panel visible/order then mirror their section.
  const sectionLayout = normalizeSectionLayout(data.sectionLayout, panels);
  const sectionById = new Map(sectionLayout.map((s) => [s.id, s]));
  panels = panels.map((p) => {
    const section = sectionById.get(p.panelId as SectionId);
    return section
      ? { ...p, visible: section.visible, order: section.order }
      : p;
  });

  return {
    layoutVersion:
      typeof data.layoutVersion === "number" && data.layoutVersion >= 1
        ? Math.floor(data.layoutVersion)
        : PREFS_LAYOUT_VERSION,
    panels,
    defaultCityId: typeof data.defaultCityId === "string" ? data.defaultCityId : null,
    sectionLayout,
  };
}

/** The stored-doc shape for a resolved layout (what the writer saves). */
export function buildPrefsDoc(layout: DashboardLayout): Record<string, unknown> {
  return {
    layoutVersion: layout.layoutVersion,
    panels: layout.panels.map((p) => {
      const entry: Record<string, unknown> = {
        panelId: p.panelId,
        visible: p.visible,
        order: p.order,
      };
      if (p.variant !== null) entry.variant = p.variant;
      return entry;
    }),
    defaultCityId: layout.defaultCityId,
    sectionLayout: layout.sectionLayout.map((s) => ({
      id: s.id,
      visible: s.visible,
      order: s.order,
      size: s.size,
    })),
  };
}

/**
 * The owning member's write helper — the ONLY write in this module, and
 * it writes presentation state only, as the member's own session, under
 * the §11.2 rules fence (full member, own uid, shape-validated).
 */
export async function saveDashboardPrefs(
  db: Firestore,
  uid: string,
  layout: DashboardLayout
): Promise<void> {
  // Merge, never replace: the same doc carries the widget dashboard's
  // `widgetLayout` field, which this writer must not wipe.
  await setDoc(
    doc(db, "sim_dashboard_prefs", uid),
    { ...buildPrefsDoc(layout), updatedAt: serverTimestamp() },
    { merge: true }
  );
}

/** Merge-write only the sectionLayout field (debounced by the caller;
 *  localStorage is the fallback if rules deny the write). */
export async function saveSectionLayout(
  db: Firestore,
  uid: string,
  sectionLayout: SectionLayoutEntry[]
): Promise<void> {
  await setDoc(
    doc(db, "sim_dashboard_prefs", uid),
    {
      sectionLayout: sectionLayout.map((s) => ({
        id: s.id,
        visible: s.visible,
        order: s.order,
        size: s.size,
      })),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/**
 * Default-city fallback chain (brief §5.3): prefs defaultCityId if it
 * references a viewable faction → the member's own first claimed city →
 * the shared city → the alphabetically first live faction. Guests enter
 * at step (3) (the Featured-city form). No step ever defaults to any
 * particular city by name — the shared city comes from sim_world, and
 * TC-D05 parity holds by construction.
 */
export function resolveDefaultCity(args: {
  layout: DashboardLayout | null;
  /** Faction ids the viewer may view, with ownership + slug facts. */
  factions: { id: string; slug: string; ownerUids: string[] }[];
  viewerUid: string | null;
  sharedCityId: string | null;
}): { cityId: string; source: "prefs" | "own" | "shared" | "first" } | null {
  const { layout, factions, viewerUid, sharedCityId } = args;
  const byId = new Map(factions.map((f) => [f.id, f]));
  if (layout?.defaultCityId && byId.has(layout.defaultCityId)) {
    return { cityId: layout.defaultCityId, source: "prefs" };
  }
  if (viewerUid) {
    const own = factions
      .filter((f) => f.ownerUids.includes(viewerUid))
      .sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
    if (own.length > 0) return { cityId: own[0].id, source: "own" };
  }
  if (sharedCityId && byId.has(sharedCityId)) {
    return { cityId: sharedCityId, source: "shared" };
  }
  const first = [...factions].sort((a, b) =>
    a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0
  );
  return first.length > 0 ? { cityId: first[0].id, source: "first" } : null;
}
