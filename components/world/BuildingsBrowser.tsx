"use client";

/**
 * Registry browser island for /buildings (Phase 2b). Static seed data
 * (lib/world/buildings.json) filtered client-side — no fetches, no
 * Firestore. Confidence badges keep recorded / inferred / uncertain
 * visibly distinct; sim effects are modeled bands, labeled as such.
 */
import { useMemo, useState } from "react";
import { buildings, buildingCountsByCity, buildingExportRows, type Building } from "@/lib/world/buildings";

const BADGE: Record<Building["confidence"], string> = {
  recorded: "bg-accent-gold/20 text-accent-gold",
  inferred: "bg-white/10 text-text-muted",
  uncertain: "bg-red-500/20 text-red-300",
};
const fmtBand = (b: Building) =>
  b.simEffects
    ? `${(b.simEffects.gdpRubarsPerYear[0] / 1e6).toFixed(2)}–${(b.simEffects.gdpRubarsPerYear[1] / 1e6).toFixed(1)}M Rubars/yr`
    : "no effect until standing";

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}
function exportBuildings(format: "csv" | "json") {
  const rows = buildingExportRows();
  if (format === "json") return download("cowboy-city-buildings.json", JSON.stringify(rows, null, 1) + "\n", "application/json");
  const cols = Object.keys(rows[0] ?? {});
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  download("cowboy-city-buildings.csv", [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n") + "\n", "text/csv");
}

export function BuildingsBrowser() {
  const [city, setCity] = useState("all");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const cities = useMemo(() => [...new Map(buildings.map((b) => [b.cityId, b.city])).entries()], []);
  const types = useMemo(() => [...new Set(buildings.map((b) => b.type))].sort(), []);
  const counts = useMemo(buildingCountsByCity, []);
  const rows = buildings.filter((b) =>
    (city === "all" || b.cityId === city) &&
    (type === "all" || b.type === type) &&
    (status === "all" || b.status === status) &&
    (!query || `${b.name} ${b.purpose} ${b.signs.join(" ")} ${b.city}`.toLowerCase().includes(query.toLowerCase())));
  const select = (label: string, value: string, set: (v: string) => void, options: [string, string][]) => (
    <label className="text-sm text-text-muted">{label}{" "}
      <select className="form-input" value={value} onChange={(e) => set(e.target.value)} aria-label={label}>
        <option value="all">All</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  return (
    <div className="space-y-4">
      <section className="glass-panel p-5" aria-label="Per-city counts">
        <h2 className="text-lg font-bold text-accent-gold">Registry by city</h2>
        <div className="flex flex-wrap gap-2 mt-2">
          {counts.map((c) => (
            <button key={c.cityId} type="button" onClick={() => setCity(city === c.cityId ? "all" : c.cityId)}
              className={`btn btn-secondary text-sm px-3 py-1 ${city === c.cityId ? "font-bold text-accent-gold" : ""}`}>
              {c.city}: {c.total} ({c.standing} standing)
            </button>
          ))}
        </div>
      </section>
      <section className="glass-panel p-5 space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          {select("City", city, setCity, cities)}
          {select("Type", type, setType, types.map((t) => [t, t]))}
          {select("Status", status, setStatus, [["standing", "standing"], ["ruined", "ruined"], ["planned", "planned"]])}
          <label className="text-sm text-text-muted">Search{" "}
            <input className="form-input" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="name, sign, purpose…" aria-label="Search buildings" />
          </label>
          <span className="text-sm text-text-muted">{rows.length} of {buildings.length} buildings</span>
          {(["csv", "json"] as const).map((f) => (
            <button key={f} type="button" className="btn btn-secondary text-sm px-3 py-1" onClick={() => exportBuildings(f)}>
              Export {f.toUpperCase()}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {rows.map((b) => (
            <article key={b.id} className="border border-white/10 rounded p-4">
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="font-bold">{b.name}</h3>
                <span className={`text-xs px-2 py-0.5 rounded ${BADGE[b.confidence]}`}>{b.confidence}</span>
                <span className="text-xs uppercase tracking-wide text-text-muted">{b.city} · {b.type} · {b.status}</span>
              </div>
              <p className="text-sm text-text-muted mt-1">{b.purpose}</p>
              <dl className="text-xs mt-2 space-y-0.5">
                <div><dt className="inline text-text-muted">Signs/identifiers: </dt><dd className="inline">{b.signs.join(" · ") || "none recorded"}</dd></div>
                <div><dt className="inline text-text-muted">Coordinates: </dt><dd className="inline">{b.coordinates ? `${b.coordinates.x}, ${b.coordinates.z} (${b.coordinates.source})` : "unrecorded — pending world snapshot"}</dd></div>
                <div><dt className="inline text-text-muted">Sim effects (modeled): </dt>
                  <dd className="inline">{b.simEffects
                    ? `pop cap ${b.simEffects.populationCapacity}, jobs ${b.simEffects.jobs}, GDP ${fmtBand(b)}, food ${b.simEffects.food}, happiness ${b.simEffects.happiness}, stability ${b.simEffects.stability}, vibrancy ${b.simEffects.vibrancy}`
                    : fmtBand(b)}</dd></div>
                {b.loreRefs.length > 0 && (
                  <div><dt className="inline text-text-muted">Lore: </dt>
                    <dd className="inline">{b.loreRefs.map((r) => `${r.title} (SY${r.sy})`).join("; ")}</dd></div>
                )}
                <div><dt className="inline text-text-muted">Source: </dt><dd className="inline">{b.source}</dd></div>
              </dl>
            </article>
          ))}
        </div>
        {rows.length === 0 && <p className="text-text-muted text-sm">No buildings match — widen the filters.</p>}
      </section>
    </div>
  );
}
