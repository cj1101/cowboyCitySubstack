"use client";

/**
 * Widget dashboard (CJ dashboard phase): realm-first customizable widgets on
 * the home page. Static summary data (12K JSON), lazy marketplace/agent
 * panels, layout in localStorage + Firestore sim_dashboard_prefs merge
 * (one read, debounced merge-writes; local fallback if rules deny).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { doc, getDoc, serverTimestamp, setDoc, addDoc, collection } from "firebase/firestore";
import { useAuth } from "@/components/auth/AuthProvider";
import { getClientDb } from "@/lib/firebase";
import summary from "@/lib/dashboard/widget-summary.json";
import {
  WIDGET_CATALOG, defaultWidgetLayout, normalizeWidgetLayout, instantiate,
  exportPreset, importPreset, generateWidgetConfig, validateCustomStat,
  type WidgetConfig, type WidgetLayout, type AgentResult,
} from "@/lib/dashboard/widgets";

const LS_KEY = "cc.widgetLayout.v1";
const fmtR = (n: number | null | undefined) =>
  n == null ? "fog" : n >= 1e9 ? `${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(0)}M` : `${n}`;

type City = (typeof summary.cities)[number];

function Bars({ rows, max }: { rows: { label: string; value: number; note?: string }[]; max?: number }) {
  const m = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="space-y-1">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2 text-xs">
          <span className="w-32 truncate">{r.label}</span>
          <span className="flex-1 h-3 rounded bg-black/10 overflow-hidden">
            <span className="block h-full bg-accent-gold" style={{ width: `${Math.max(2, (r.value / m) * 100)}%` }} />
          </span>
          <span className="w-20 text-right text-text-muted">{r.note ?? r.value}</span>
        </div>
      ))}
    </div>
  );
}

function WidgetBody({ w, own }: { w: WidgetConfig; own: string[] }) {
  const cities = summary.cities as City[];
  const metric = String(w.params.metric ?? "gdpRubars") as keyof City;
  switch (w.kind) {
    case "realm-clock":
      return <p className="text-sm">Now: <strong>SY{summary.syNow}</strong> · 33 human days ≈ 1 realm year · SB20 uncrowned, Season 20 pivots to war. <Link className="underline" href="/data?view=timeline">Master timeline</Link></p>;
    case "feed-latest":
      return (<ul className="space-y-2 text-sm">{summary.feedLatest.slice(0, Number(w.params.limit ?? 5)).map((f) => (
        <li key={f.url}><span className="text-text-muted">@{f.account} · SY{f.sy}</span><br />{f.summary}</li>))}</ul>);
    case "city-stats": {
      const rows = [...cities].sort((a, b) => Number(b[metric] ?? 0) - Number(a[metric] ?? 0));
      return (<div className="overflow-x-auto"><table className="text-xs w-full"><thead><tr className="text-left text-text-muted"><th>City</th><th>GDP</th><th>Vibrancy</th><th>Credit</th><th>Stability</th></tr></thead>
        <tbody>{rows.map((c) => (<tr key={c.id} className="border-t border-black/5"><td>{own.includes(c.id) ? "★ " : ""}{c.name}</td><td>{fmtR(c.gdpRubars)} R</td><td>{c.vibrancy}</td><td>{c.creditRating ?? "fog"}</td><td>{c.stability}</td></tr>))}</tbody></table>
        <p className="text-xs text-text-muted mt-1">Reported stats only — fog of war. ★ = your city. <Link className="underline" href="/world">Full world</Link></p></div>);
    }
    case "situations":
      return <p className="text-sm">Open situations live in the Situations panel below and <Link className="underline" href="/situations">/situations</Link>. Secret actions never appear here.</p>;
    case "approvals":
      return <p className="text-sm">Outbound posts/DMs and GM clarifications wait for approval — nothing sends itself. <Link className="underline" href="/sheriff">Approval queue</Link> · <Link className="underline" href="/play">Prompt shell</Link></p>;
    case "economy":
      return (<div><p className="text-sm mb-2">Known realm GDP <strong>{fmtR(summary.realmGdpRubarsKnown)} Rubars</strong> (SY395 snapshot; current = fog until re-surveyed).</p>
        <Bars rows={cities.filter((c) => c.gdpRubars).slice(0, 8).map((c) => ({ label: c.name, value: c.gdpRubars!, note: `${fmtR(c.gdpRubars)} R` }))} /></div>);
    case "movement": {
      const mv = summary.movement;
      return (<div><p className="text-sm mb-2">Modeled/yr: <strong>{mv.touristTripsModeled.toLocaleString()}</strong> tourist trips ·{" "}
        {mv.grossMigrantsModeled.toLocaleString()} gross migrants · {mv.outCommutersModeled.toLocaleString()} out-commuters ·
        shadow GDP ≈{mv.shadowSharePctModeled}% (fog band) · crime idx {mv.crimeIndexRealmMeanModeled} · corruption idx {mv.corruptionIndexRealmMeanModeled}.</p>
        <Bars rows={mv.topTouristCorridors.map((c) => ({ label: c.label, value: c.peopleFlow, note: c.peopleFlow.toLocaleString() }))} />
        <p className="text-xs text-text-muted mt-1">Top people corridors. Net migration leader:{" "}
          {mv.netMigration[0]?.city} ({mv.netMigration[0]?.net > 0 ? "+" : ""}{mv.netMigration[0]?.net}/yr modeled).{" "}
          <Link className="underline" href="/movement">Movement &amp; location</Link> — modeled, not canon.</p></div>);
    }
    case "map-mini":
      return (<div><Bars rows={[...cities].sort((a, b) => b.vibrancy - a.vibrancy).slice(0, 10).map((c) => ({ label: `${own.includes(c.id) ? "★ " : ""}${c.name}`, value: c.vibrancy }))} max={100} />
        <p className="text-xs text-text-muted mt-1">Vibrancy map. <Link className="underline" href="/world">Living map / BlueMap</Link> loads on click.</p></div>);
    case "standings":
      return (<ul className="text-sm space-y-1">{summary.standings.map((s) => <li key={s.team}>{s.team} — {s.titles} title{s.titles === 1 ? "" : "s"} <span className="text-text-muted">({s.city})</span></li>)}
        <li className="text-text-muted text-xs">RFL mirrored, never invented. Cascade is in-sim.</li></ul>);
    case "news-day":
      return summary.headlines ? (<div><p className="text-sm font-bold mb-1">{summary.headlines.title}</p>
        <ul className="space-y-1 text-sm">{summary.headlines.items.slice(0, Number(w.params.limit ?? 6)).map((h) => (
          <li key={h.url}><a className="hover:underline" href={h.url} target="_blank" rel="noreferrer">{h.headline}</a>{" "}
            <span className="text-xs text-text-muted">@{h.account} · {h.date}</span></li>))}</ul>
        <p className="text-xs text-text-muted mt-1">GM-written daily from feed/logs. <Link className="underline" href="/instagram">Full feed</Link> · <Link className="underline" href="/news">Weekly journal</Link></p></div>)
        : <p className="text-sm">No headlines yet — run scripts/news-of-day.mjs.</p>;
    case "news":
      return summary.newsLatest ? <p className="text-sm">{summary.newsLatest.title}<br /><Link className="underline" href="/news">Journals archive</Link> · Saturdays</p> : <p className="text-sm">No edition yet.</p>;
    case "buildings":
      return (<div><p className="text-sm mb-2">{summary.buildings.total} registered buildings.</p>
        <Bars rows={Object.entries(summary.buildings.byCity).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ label: k, value: v }))} />
        <Link className="underline text-sm" href="/buildings">Registry</Link></div>);
    case "chart-timeseries":
      return <Bars rows={summary.timeline.byDecade.filter((d) => d.decade >= 300).map((d) => ({ label: `SY${d.decade}s`, value: d.events }))} />;
    case "chart-comparison":
      return <Bars rows={[...cities].sort((a, b) => Number(b[metric] ?? 0) - Number(a[metric] ?? 0)).slice(0, 12).map((c) => ({ label: `${own.includes(c.id) ? "★ " : ""}${c.name}`, value: Number(c[metric] ?? 0), note: metric === "gdpRubars" ? `${fmtR(c.gdpRubars)} R` : String(c[metric] ?? "fog") }))} />;
    case "chart-heatmap":
      return (<div className="overflow-x-auto"><table className="text-xs"><thead><tr><th className="text-left">City</th><th>GDP</th><th>Vibrancy</th><th>Titles</th></tr></thead>
        <tbody>{cities.map((c) => { const heat = (v: number, m: number) => ({ backgroundColor: `rgba(184,134,11,${Math.min(0.75, v / m)})` }); return (
          <tr key={c.id}><td>{own.includes(c.id) ? "★ " : ""}{c.name}</td>
          <td style={heat(c.gdpRubars ?? 0, 3.7e9)}>{fmtR(c.gdpRubars)}</td>
          <td style={heat(c.vibrancy, 100)}>{c.vibrancy}</td><td style={heat(c.titles, 5)}>{c.titles}</td></tr>); })}</tbody></table></div>);
    case "chatter":
      return (<ul className="text-sm space-y-2">{summary.chatter.slice(0, 4).map((c, i) => <li key={i} className="italic">“{c.text}”</li>)}</ul>);
    case "custom-stat":
      return <p className="text-sm">{String(w.params.definition ?? "Custom stat")} <span className="text-text-muted">({String(w.params.unit ?? "")}) — private until GM-verified.</span></p>;
    default:
      return <p className="text-sm text-text-muted">Custom widget request: {String(w.params.request ?? w.title)} — dashboard agent/GM builds this out; config saved with your layout.</p>;
  }
}

export default function WidgetDashboard() {
  const { user, profile } = useAuth();
  const [layout, setLayout] = useState<WidgetLayout>(() => defaultWidgetLayout());
  const [panel, setPanel] = useState<"none" | "market" | "agent" | "stat" | "preset">("none");
  const [note, setNote] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const [agentReq, setAgentReq] = useState("");
  const [agentResult, setAgentResult] = useState<AgentResult | null>(null);
  const [presetText, setPresetText] = useState("");
  const [stat, setStat] = useState({ name: "", definition: "", unit: "", formula: "", scope: "city" as const });
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const local = window.localStorage.getItem(LS_KEY);
      if (local) setLayout(normalizeWidgetLayout(JSON.parse(local)));
    } catch { /* defaults */ }
    if (!user) return;
    getDoc(doc(getClientDb(), "sim_dashboard_prefs", user.uid))
      .then((snap) => { const wl = snap.data()?.widgetLayout; if (wl) setLayout(normalizeWidgetLayout(wl)); })
      .catch(() => { /* local fallback */ });
  }, [user]);

  const persist = useCallback((next: WidgetLayout) => {
    setLayout(next);
    try { window.localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    if (!user) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      setDoc(doc(getClientDb(), "sim_dashboard_prefs", user.uid),
        { widgetLayout: next, updatedAt: serverTimestamp() }, { merge: true })
        .catch(() => setNote("Saved on this device; account sync needs the updated Firestore rules deployed."));
    }, 600);
  }, [user]);

  const move = (id: string, delta: number) => {
    const widgets = [...layout.widgets]; const i = widgets.findIndex((w) => w.id === id);
    const j = i + delta; if (i < 0 || j < 0 || j >= widgets.length) return;
    [widgets[i], widgets[j]] = [widgets[j], widgets[i]]; persist({ ...layout, widgets });
  };
  const dropOn = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const widgets = [...layout.widgets];
    const from = widgets.findIndex((w) => w.id === dragId), to = widgets.findIndex((w) => w.id === targetId);
    const [item] = widgets.splice(from, 1); widgets.splice(to, 0, item);
    persist({ ...layout, widgets }); setDragId(null);
  };
  const installedKinds = useMemo(() => new Set(layout.widgets.map((w) => w.kind)), [layout]);

  const submitStat = async () => {
    const errors = validateCustomStat(stat);
    if (errors.length) { setNote(errors.join(" ")); return; }
    const record = { ...stat, creatorUid: user?.uid ?? "anon", creatorName: profile?.displayName ?? "Member",
      visibility: "pending-verification", verified: false, gmNote: null, createdAt: serverTimestamp() };
    try { await addDoc(collection(getClientDb(), "custom_stats"), record); }
    catch { /* queue rules may be undeployed; widget still saved privately */ }
    persist({ ...layout, widgets: [...layout.widgets, { id: `custom-stat-${Date.now()}`, kind: "custom-stat", title: stat.name, params: { definition: stat.definition, unit: stat.unit }, size: "m" }] });
    setNote("Custom stat saved privately and queued for GM fairness verification — nothing goes public until verified.");
    setPanel("none");
  };

  const shareWidget = async (w: WidgetConfig) => {
    try {
      await addDoc(collection(getClientDb(), "shared_widgets"), { config: w, authorUid: user?.uid ?? "anon",
        authorName: profile?.displayName ?? "Member", rating: null, ratingCount: 0, installs: 0,
        verified: false, curated: false, createdAt: serverTimestamp() });
      setNote("Widget shared for curation — public in the marketplace only after verification.");
    } catch { setNote("Sharing needs the updated Firestore rules deployed; config is in your preset export meanwhile."); }
  };

  return (
    <section aria-label="Widget dashboard" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="hud-title mr-2">Realm dashboard</h2>
        {(["market", "agent", "stat", "preset"] as const).map((p) => (
          <button key={p} type="button" className="btn btn-secondary text-xs px-3 py-1"
            aria-pressed={panel === p} onClick={() => setPanel(panel === p ? "none" : p)}>
            {p === "market" ? "Widget marketplace" : p === "agent" ? "Dashboard agent" : p === "stat" ? "Create a stat" : "Layout presets"}
          </button>
        ))}
        <label className="text-xs ml-auto">★ my city{" "}
          <select className="form-input text-xs w-auto" value="" aria-label="Mark my city"
            onChange={(e) => { const id = e.target.value; if (!id) return;
              persist({ ...layout, ownCityIds: layout.ownCityIds.includes(id) ? layout.ownCityIds.filter((x) => x !== id) : [...layout.ownCityIds, id] }); }}>
            <option value="">toggle…</option>
            {(summary.cities as City[]).map((c) => <option key={c.id} value={c.id}>{layout.ownCityIds.includes(c.id) ? "★ " : ""}{c.name}</option>)}
          </select></label>
      </div>
      {note ? <p className="text-xs text-text-muted" role="status">{note}</p> : null}

      {panel === "market" && (
        <div className="glass-panel p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {WIDGET_CATALOG.map((entry) => (
            <div key={entry.kind} className="border border-black/10 rounded p-3">
              <p className="font-bold text-sm">{entry.title} <span className="text-xs text-text-muted">{entry.category} · by {entry.author}{entry.verified ? " · verified" : ""}{entry.rating ? ` · ★${entry.rating}` : ""}</span></p>
              <p className="text-xs text-text-muted mt-1">{entry.blurb}</p>
              <button type="button" className="btn btn-secondary text-xs px-3 py-1 mt-2"
                onClick={() => persist({ ...layout, widgets: [...layout.widgets, instantiate(entry)] })}>
                {installedKinds.has(entry.kind) ? "Add another" : "Install"}
              </button>
            </div>
          ))}
          <p className="text-xs text-text-muted sm:col-span-2 lg:col-span-3">User-shared widgets appear here after verification + curation (ratings shown once rated). Share any of your widgets with its Share button — fairness first, nothing public until verified.</p>
        </div>
      )}

      {panel === "agent" && (
        <div className="glass-panel p-4 space-y-2">
          <p className="text-sm">Ask the dashboard agent for a widget — e.g. “compare Cascadia trade vs Kelpington”, “heatmap of vibrancy”, “latest feed”.</p>
          <div className="flex gap-2 flex-wrap">
            <input className="form-input flex-1 min-w-56" value={agentReq} onChange={(e) => setAgentReq(e.target.value)}
              placeholder="Describe the widget you want…" aria-label="Widget request" />
            <button type="button" className="btn btn-primary text-sm px-4 py-2" onClick={() => setAgentResult(generateWidgetConfig(agentReq))}>Preview</button>
          </div>
          {agentResult && (
            <div className="border border-black/10 rounded p-3 space-y-2">
              <p className="text-sm"><strong>{agentResult.config.title}</strong> ({agentResult.config.kind}) — {agentResult.explanation}</p>
              {agentResult.needsClarification ? <p className="text-sm text-text-muted">Agent asks: {agentResult.needsClarification}</p> : null}
              <div className="flex gap-2">
                <button type="button" className="btn btn-primary text-xs px-3 py-1"
                  onClick={() => { persist({ ...layout, widgets: [...layout.widgets, agentResult.config] }); setAgentResult(null); setNote("Widget added to your dashboard."); }}>
                  Approve &amp; add
                </button>
                <button type="button" className="btn btn-secondary text-xs px-3 py-1" onClick={() => setAgentResult(null)}>Discard</button>
              </div>
            </div>
          )}
        </div>
      )}

      {panel === "stat" && (
        <div className="glass-panel p-4 space-y-2">
          <p className="text-sm">Create your own stat. It stays <strong>private</strong> until the GM verifies it is fair and viable in realm logic — nothing public until verified.</p>
          {(["name", "unit", "definition", "formula"] as const).map((f) => (
            <input key={f} className="form-input w-full" placeholder={f === "definition" ? "Definition — what it measures, how observed in-world" : f === "formula" ? "Formula / inputs (reported stats or records)" : f[0].toUpperCase() + f.slice(1)}
              value={stat[f]} onChange={(e) => setStat({ ...stat, [f]: e.target.value })} aria-label={f} />
          ))}
          <button type="button" className="btn btn-primary text-sm px-4 py-2" onClick={submitStat}>Save privately + queue GM verification</button>
        </div>
      )}

      {panel === "preset" && (
        <div className="glass-panel p-4 space-y-2">
          <p className="text-sm">Shareable layout preset (JSON). Export yours, import someone else&apos;s.</p>
          <textarea className="form-input w-full" rows={5} value={presetText} onChange={(e) => setPresetText(e.target.value)} aria-label="Layout preset JSON" />
          <div className="flex gap-2 flex-wrap">
            <button type="button" className="btn btn-secondary text-xs px-3 py-1" onClick={() => setPresetText(exportPreset(layout, "My realm dashboard"))}>Export my layout</button>
            <button type="button" className="btn btn-primary text-xs px-3 py-1" onClick={() => { try { persist(importPreset(presetText)); setNote("Preset imported."); } catch { setNote("That preset JSON did not parse."); } }}>Import preset</button>
            <button type="button" className="btn btn-secondary text-xs px-3 py-1" onClick={() => persist(defaultWidgetLayout())}>Reset to base dashboard</button>
          </div>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {layout.widgets.map((w) => (
          <article key={w.id} draggable onDragStart={() => setDragId(w.id)} onDragOver={(e) => e.preventDefault()} onDrop={() => dropOn(w.id)}
            className={`glass-panel p-4 ${w.size === "l" ? "md:col-span-2 xl:col-span-2" : ""}`} aria-label={w.title}>
            <div className="flex items-center gap-1 mb-2">
              <h3 className="font-bold text-sm flex-1 cursor-grab" title="Drag to reorder">{w.title}</h3>
              <button type="button" className="btn btn-secondary text-xs px-2 py-0.5" aria-label={`Move ${w.title} earlier`} onClick={() => move(w.id, -1)}>←</button>
              <button type="button" className="btn btn-secondary text-xs px-2 py-0.5" aria-label={`Move ${w.title} later`} onClick={() => move(w.id, 1)}>→</button>
              <button type="button" className="btn btn-secondary text-xs px-2 py-0.5" onClick={() => shareWidget(w)}>Share</button>
              <button type="button" className="btn btn-secondary text-xs px-2 py-0.5" aria-label={`Remove ${w.title}`}
                onClick={() => persist({ ...layout, widgets: layout.widgets.filter((x) => x.id !== w.id) })}>✕</button>
            </div>
            <WidgetBody w={w} own={layout.ownCityIds} />
          </article>
        ))}
      </div>
    </section>
  );
}
