"use client";

/**
 * Client islands for /world (Phase D). The page itself is a static
 * server component; these three small islands are its only JS:
 * city comparison, the click-to-load BlueMap placeholder, and export
 * downloads (datasets lazy-imported on click, so the 478-post feed and
 * 318-event timeline never ride the /world first load).
 */
import { useMemo, useState } from "react";
import { BLUEMAP_URL } from "@/lib/world/config";

export interface SlimCity {
  id: string;
  name: string;
  gdpRubars: number | null;
  team: string | null;
  titles: number;
  stability: string;
  creditRating: string | null;
  vibrancy: number;
}

const fmtGdp = (n: number | null) =>
  n == null ? "unknown (fog)" : n >= 1e9 ? `${(n / 1e9).toFixed(2)}B` : `${Math.round(n / 1e6)}M`;

export function CompareCities({ cities, compatibility }: {
  cities: SlimCity[];
  compatibility: Record<string, Record<string, number>>;
}) {
  const [a, setA] = useState(cities[0]?.id ?? "");
  const [b, setB] = useState(cities[1]?.id ?? "");
  const ca = cities.find((c) => c.id === a);
  const cb = cities.find((c) => c.id === b);
  const rows: [string, (c: SlimCity) => string][] = [
    ["GDP (Rubars, reported ~SY395)", (c) => fmtGdp(c.gdpRubars)],
    ["RFL team (mirrored)", (c) => c.team ?? "unrecorded"],
    ["Super Block titles", (c) => String(c.titles)],
    ["Stability (reported)", (c) => c.stability],
    ["Credit rating (modeled)", (c) => c.creditRating ?? "unknown"],
    ["Vibrancy index", (c) => String(c.vibrancy)],
  ];
  const select = (value: string, set: (v: string) => void, label: string) => (
    <select className="form-input" value={value} onChange={(e) => set(e.target.value)} aria-label={label}>
      {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  );
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {select(a, setA, "First city")}{select(b, setB, "Second city")}
      </div>
      {ca && cb && (
        <table className="w-full text-sm">
          <thead><tr><th className="text-left text-text-muted">Stat</th><th className="text-left">{ca.name}</th><th className="text-left">{cb.name}</th></tr></thead>
          <tbody>
            {rows.map(([label, get]) => (
              <tr key={label}><td className="text-text-muted pr-3">{label}</td><td className="pr-3">{get(ca)}</td><td>{get(cb)}</td></tr>
            ))}
            <tr>
              <td className="text-text-muted pr-3">Culture compatibility (modeled)</td>
              <td colSpan={2}>{a === b ? "—" : `${Math.round((compatibility[a]?.[b] ?? 0) * 100)}% trait alignment`}</td>
            </tr>
          </tbody>
        </table>
      )}
    </div>
  );
}

export function BlueMapEmbed() {
  const [loaded, setLoaded] = useState(false);
  if (!BLUEMAP_URL) {
    return (
      <div className="space-y-2">
        <p className="text-text-muted text-sm">
          BlueMap 3D world view: <strong>URL pending</strong> (server/world details with CJ).
          When it lands it loads only on click, as pre-rendered tiles/snapshots — never live
          3D through the free Vercel tier. Until then the 2D stat map above is the living map,
          and <a className="underline hover:text-accent-gold" href="/maps">Realm Map</a> holds the
          hand-placed pins and borders.
        </p>
        <button type="button" className="btn btn-secondary text-sm" disabled>Load BlueMap (pending URL)</button>
      </div>
    );
  }
  return loaded ? (
    <iframe title="BlueMap" src={BLUEMAP_URL} className="w-full h-[70vh] border-0" loading="lazy" />
  ) : (
    <button type="button" className="btn text-sm" onClick={() => setLoaded(true)}>Load BlueMap 3D map</button>
  );
}

type Row = Record<string, unknown>;
function toCsv(rows: Row[]): string {
  if (!rows.length) return "";
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const esc = (v: unknown) => {
    const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n") + "\n";
}
function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

const DATASETS: { id: string; label: string; load: () => Promise<Row[]> }[] = [
  { id: "feed", label: "Feed (478 IG posts)", load: async () => (await import("@/lib/instagram/feed-items.json")).default as Row[] },
  { id: "timeline", label: "Timeline (318 events)", load: async () => (await import("@/lib/timeline/master-events.json")).default as Row[] },
  {
    id: "cities", label: "Cities (simple overlay)",
    load: async () => ((await import("@/lib/world/world-state.json")).default.cities as Row[]).map(
      (c) => ({ id: c.id, name: c.name, region: c.region, control: c.control, ...(c.simple as Row) })),
  },
  {
    id: "stats", label: "City stats (maximal, long format)",
    load: async () => ((await import("@/lib/world/world-state.json")).default.cities as Row[]).flatMap((c) =>
      Object.entries(c.stats as Record<string, Row>).map(([stat, s]) => ({
        cityId: c.id, city: c.name, stat,
        value: typeof s.value === "object" && s.value !== null ? JSON.stringify(s.value) : s.value,
        visibility: s.visibility, source: s.source, confidence: s.confidence, note: s.note ?? "",
      }))),
  },
  { id: "actions-schema", label: "Actions schema (guide catalog)", load: async () => (await import("@/lib/world/actions-schema.json")).default.actions as Row[] },
  {
    id: "buildings", label: "Building registry (lore-seeded)",
    load: async () => (await import("@/lib/world/buildings")).buildingExportRows() as Row[],
  },
];

export function ExportPanel() {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const run = useMemo(() => async (d: (typeof DATASETS)[number], format: "csv" | "json") => {
    setBusy(`${d.id}-${format}`); setError("");
    try {
      const rows = await d.load();
      download(`cowboy-city-${d.id}.${format}`,
        format === "csv" ? toCsv(rows) : JSON.stringify(rows, null, 1) + "\n",
        format === "csv" ? "text/csv" : "application/json");
    } catch { setError(`Could not build the ${d.label} export.`); }
    setBusy("");
  }, []);
  return (
    <div className="space-y-2">
      <p className="text-text-muted text-sm">
        Maximal data export, generated in your browser from the same static data the app
        renders — no server, no Firestore reads. Unknown stays blank in the files, exactly
        as in the stats. CLI equivalents: <code>scripts/sim-export.mjs</code>.
      </p>
      {DATASETS.map((d) => (
        <div key={d.id} className="flex flex-wrap items-center gap-2 text-sm">
          <span className="min-w-56">{d.label}</span>
          {(["csv", "json"] as const).map((f) => (
            <button key={f} type="button" className="btn btn-secondary text-sm px-3 py-1"
              disabled={busy !== ""} onClick={() => run(d, f)}>
              {busy === `${d.id}-${f}` ? "Building…" : f.toUpperCase()}
            </button>
          ))}
        </div>
      ))}
      {error && <p role="alert" className="text-sm font-bold">{error}</p>}
    </div>
  );
}
