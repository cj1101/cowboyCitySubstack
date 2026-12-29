"use client";
/**
 * Data section: intuitive dataset/field/graph selector + data agent.
 * Deterministic stub (no AI key in repo): parses requests into view
 * configs; fabric interface = same config shape, model swaps parser.
 * Agent is REACTIVE ONLY — never proactive. Generated fields/views are
 * private until GM verification (custom_stats queue); public saved
 * views are shareable only once verified. Fog/confidence respected:
 * fog/private rows are excluded server-side before reaching here.
 */
import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { addDoc, collection } from "firebase/firestore";
import { useAuth } from "@/components/auth/AuthProvider";
import { getClientDb } from "@/lib/firebase";

const MasterTimeline = dynamic(() => import("@/components/timeline/MasterTimeline").then(m => m.MasterTimeline), { ssr: false, loading: () => <p className="text-text-muted">Loading timeline…</p> });
const InferredRealmMap = dynamic(() => import("@/components/maps/InferredRealmMap").then(m => m.InferredRealmMap), { ssr: false, loading: () => <p className="text-text-muted">Loading inferred map…</p> });
const LoreGraph = dynamic(() => import("@/app/lore-graph/page"), { ssr: false, loading: () => <p className="text-text-muted">Loading lore graph…</p> });

export type Row = Record<string, string | number | null>;
export interface Dataset { id: string; label: string; category: string; description: string; rows: Row[] }
type Chart = "bar" | "table" | "line";
interface ViewConfig { name: string; datasetId: string; field: string; chart: Chart; query: string; generatedField?: string }

const num = (v: unknown) => (typeof v === "number" ? v : null);
function download(name: string, text: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  URL.revokeObjectURL(a.href);
}
function toCsv(rows: Row[]) {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  return [cols.join(","), ...rows.map(r => cols.map(c => esc(r[c])).join(","))].join("\n");
}

/** Deterministic data-agent stub: request -> view config + explanation. */
function parseRequest(text: string, datasets: Dataset[]): { config: ViewConfig; note: string } {
  const t = text.toLowerCase();
  const ds = datasets.find(d => t.includes(d.id.replaceAll("-", " ")) || t.includes(d.label.toLowerCase().split(" ")[0])) ?? datasets[0];
  const fields = Object.keys(ds.rows[0] ?? {}).filter(f => ds.rows.some(r => num(r[f]) != null));
  const field = fields.find(f => t.includes(f.toLowerCase().replace(/([A-Z])/g, " $1").toLowerCase().trim())) ?? fields[0] ?? "";
  const chart: Chart = t.includes("table") || t.includes("sheet") ? "table" : t.includes("line") || t.includes("trend") ? "line" : "bar";
  const wantsField = /per capita|ratio|share|index|score/.test(t);
  return {
    config: { name: text.slice(0, 60) || "Untitled view", datasetId: ds.id, field, chart, query: "", generatedField: wantsField ? `${field}Derived` : undefined },
    note: `Dataset: ${ds.label}. Field: ${field}. Chart: ${chart}.${wantsField ? " A derived field was generated — it stays private until GM verification; public sharing only after verified." : ""} Fog/private data is never included.`,
  };
}

export function DataHub({ datasets, view }: { datasets: Dataset[]; view: string }) {
  const { user } = useAuth();
  const [datasetId, setDatasetId] = useState(datasets[0]?.id ?? "");
  const [field, setField] = useState("");
  const [chart, setChart] = useState<Chart>("bar");
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [agentText, setAgentText] = useState("");
  const [proposal, setProposal] = useState<{ config: ViewConfig; note: string } | null>(null);
  const [saved, setSaved] = useState<ViewConfig[]>(() => { try { return JSON.parse(localStorage.getItem("cc-data-views") ?? "[]"); } catch { return []; } });
  const [msg, setMsg] = useState("");

  const ds = datasets.find(d => d.id === datasetId) ?? datasets[0];
  const fields = useMemo(() => Object.keys(ds?.rows[0] ?? {}).filter(f => ds.rows.some(r => num(r[f]) != null)), [ds]);
  const activeField = fields.includes(field) ? field : fields[0] ?? "";
  const rows = useMemo(() => (ds?.rows ?? []).filter(r => !query || JSON.stringify(r).toLowerCase().includes(query.toLowerCase())), [ds, query]);
  const sorted = useMemo(() => [...rows].sort((a, b) => (num(b[activeField]) ?? -Infinity) - (num(a[activeField]) ?? -Infinity)), [rows, activeField]);
  const max = Math.max(1, ...sorted.map(r => Math.abs(num(r[activeField]) ?? 0)));
  const labelOf = (r: Row) => String(r.name ?? r.city ?? r.entityId ?? r.id ?? "row");
  const cats = ["all", ...Array.from(new Set(datasets.map(d => d.category)))];

  const apply = (c: ViewConfig) => { setDatasetId(c.datasetId); setField(c.field); setChart(c.chart); setQuery(c.query); };
  const saveView = async (c: ViewConfig, sharePublic: boolean) => {
    const next = [...saved.filter(s => s.name !== c.name), c];
    setSaved(next); localStorage.setItem("cc-data-views", JSON.stringify(next));
    if (sharePublic) {
      try {
        await addDoc(collection(getClientDb(), "custom_stats"), {
          creatorUid: user?.uid ?? "anon", verified: false, visibility: "pending-verification",
          kind: "data-view", config: c, createdAt: new Date().toISOString(),
        });
        setMsg("Saved privately and queued for GM verification — shareable publicly only once verified.");
      } catch { setMsg("Saved locally. Public sharing queue unavailable until Firestore rules deploy."); }
    } else setMsg("View saved (private).");
  };

  return (
    <div className="space-y-4">
      {view === "timeline" && <section className="glass-panel p-4"><h2 className="hud-title">Timeline — settlement posts + master lore, one stream</h2><p className="text-sm text-text-muted mb-2">Compressed/complete toggle inside. Settlement-post chronicle remains at <a className="underline" href="/timeline">/timeline</a>.</p><MasterTimeline /></section>}
      {view === "lore" && <section className="glass-panel p-4"><h2 className="hud-title">Lore graph (data view)</h2><LoreGraph /></section>}
      {view === "map" && <section className="glass-panel p-4"><h2 className="hud-title">Inferred realm map — borders, buildings, occupancy</h2><p className="text-sm text-text-muted mb-2">Hand-drawn inferred borders (dashed = disputed) + every registered building + modeled occupancy at current realm time. Not canon. Editable pin/border map: <a className="underline" href="/maps">Realm Map</a> · <a className="underline" href="/world">World</a>.</p><InferredRealmMap /></section>}

      <section className="glass-panel p-4" aria-label="Data agent">
        <h2 className="hud-title">Data agent</h2>
        <p className="text-sm text-text-muted">Ask for a graph, table, sheet, or generated field. The agent only responds when asked — never proactive. Preview first; nothing public until verified.</p>
        <div className="flex gap-2 mt-2 flex-wrap">
          <input value={agentText} onChange={e => setAgentText(e.target.value)} placeholder="e.g. bar chart of institution revenue, or GDP per capita table" className="flex-1 min-w-56 px-3 py-2 rounded bg-black/20" />
          <button type="button" className="btn px-4 py-2" onClick={() => agentText.trim() && setProposal(parseRequest(agentText, datasets))}>Ask agent</button>
        </div>
        {proposal && (
          <div className="mt-3 border-t border-black/10 pt-3">
            <p className="text-sm">{proposal.note}</p>
            <div className="flex gap-2 mt-2 flex-wrap">
              <button type="button" className="btn px-3 py-1" onClick={() => { apply(proposal.config); setProposal(null); }}>Approve &amp; apply</button>
              <button type="button" className="btn btn-secondary px-3 py-1" onClick={() => void saveView(proposal.config, false)}>Save private view</button>
              <button type="button" className="btn btn-secondary px-3 py-1" onClick={() => void saveView(proposal.config, true)}>Save + request public sharing</button>
              <button type="button" className="btn btn-secondary px-3 py-1" onClick={() => setProposal(null)}>Discard</button>
            </div>
          </div>
        )}
        {msg && <p className="text-sm mt-2">{msg}</p>}
      </section>

      <section className="glass-panel p-4" aria-label="Dataset selector">
        <h2 className="hud-title">Find data</h2>
        <div className="flex gap-2 flex-wrap mt-2">
          <select value={cat} onChange={e => setCat(e.target.value)} className="px-2 py-2 rounded bg-black/20" aria-label="Category">
            {cats.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={datasetId} onChange={e => { setDatasetId(e.target.value); setField(""); }} className="px-2 py-2 rounded bg-black/20" aria-label="Dataset">
            {datasets.filter(d => cat === "all" || d.category === cat).map(d => <option key={d.id} value={d.id}>{d.label} ({d.rows.length})</option>)}
          </select>
          <select value={activeField} onChange={e => setField(e.target.value)} className="px-2 py-2 rounded bg-black/20" aria-label="Field">
            {fields.map(f => <option key={f} value={f}>{f}</option>)}
          </select>
          <select value={chart} onChange={e => setChart(e.target.value as Chart)} className="px-2 py-2 rounded bg-black/20" aria-label="Chart type">
            <option value="bar">Bar chart</option><option value="line">Line / trend</option><option value="table">Table / sheet</option>
          </select>
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Filter rows…" className="px-3 py-2 rounded bg-black/20" />
        </div>
        <p className="text-sm text-text-muted mt-2">{ds?.description} Confidence/visibility columns travel with every export; fog/private excluded.</p>
        <div className="flex gap-2 mt-2 flex-wrap">
          <button type="button" className="btn btn-secondary px-3 py-1" onClick={() => download(`cowboy-city-${ds.id}.csv`, toCsv(rows), "text/csv")}>Export CSV</button>
          <button type="button" className="btn btn-secondary px-3 py-1" onClick={() => download(`cowboy-city-${ds.id}.json`, JSON.stringify(rows, null, 2), "application/json")}>Export JSON</button>
          <button type="button" className="btn btn-secondary px-3 py-1" onClick={() => void saveView({ name: `${ds.label} · ${activeField}`, datasetId: ds.id, field: activeField, chart, query }, false)}>Save view</button>
          <button type="button" className="btn btn-secondary px-3 py-1" onClick={() => void saveView({ name: `${ds.label} · ${activeField}`, datasetId: ds.id, field: activeField, chart, query }, true)}>Save + share publicly (after verification)</button>
        </div>
        {saved.length > 0 && (
          <div className="flex gap-2 mt-3 flex-wrap items-center">
            <span className="text-sm text-text-muted">Saved views:</span>
            {saved.map(s => <button key={s.name} type="button" className="btn btn-secondary px-2 py-1 text-xs" onClick={() => apply(s)}>{s.name}</button>)}
          </div>
        )}
        <div className="mt-4">
          {chart === "table" ? (
            <div className="overflow-x-auto"><table className="text-xs w-full"><thead><tr>{Object.keys(rows[0] ?? {}).slice(0, 8).map(c => <th key={c} className="text-left p-1">{c}</th>)}</tr></thead>
            <tbody>{rows.slice(0, 50).map((r, i) => <tr key={i} className="border-t border-black/5">{Object.keys(rows[0] ?? {}).slice(0, 8).map(c => <td key={c} className="p-1">{String(r[c] ?? "—")}</td>)}</tr>)}</tbody></table></div>
          ) : (
            <div className="space-y-1">{sorted.slice(0, 30).map((r, i) => (
              <div key={i} className="flex items-center gap-2 text-xs">
                <span className="w-36 truncate">{labelOf(r)}</span>
                <div className="flex-1 h-3 bg-black/10 rounded"><div className="h-3 rounded bg-accent-gold" style={{ width: `${Math.round(Math.abs(num(r[activeField]) ?? 0) / max * 100)}%` }} /></div>
                <span className="w-24 text-right">{num(r[activeField])?.toLocaleString() ?? "unknown"}</span>
              </div>))}</div>
          )}
          <p className="text-xs text-text-muted mt-2">Showing {Math.min(rows.length, chart === "table" ? 50 : 30)} of {rows.length} rows. Full data via export or CLI (<code>node scripts/sim-export.mjs all</code>).</p>
        </div>
      </section>
    </div>
  );
}
