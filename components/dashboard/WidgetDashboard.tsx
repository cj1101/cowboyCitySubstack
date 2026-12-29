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
  WIDGET_CATALOG, defaultWidgetLayout, normalizeWidgetLayout, instantiate, cycleWidgetSize,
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
      return (
        <div>
          <p className="leading-none"><span className="text-6xl font-black text-accent-gold">SY{summary.syNow}</span></p>
          <p className="text-xs text-text-muted mt-2">33 human days ≈ 1 realm year · SB20 uncrowned</p>
          <Link className="inline-block mt-2 text-xs font-bold underline" href="/data?view=timeline">Master timeline →</Link>
        </div>
      );
    case "feed-latest":
      return (
        <ul className="space-y-2">
          {summary.feedLatest.slice(0, Number(w.params.limit ?? 5)).map((f) => (
            <li key={f.url}>
              <Link href="/feed?source=instagram" className="flex gap-2 items-start rounded-lg border border-black/10 p-2 hover:border-accent-gold">
                <span aria-hidden className="shrink-0 w-8 h-8 rounded-full bg-accent-gold text-black font-black flex items-center justify-center uppercase">{f.account.replace(/^@/, "").charAt(0)}</span>
                <span className="min-w-0">
                  <span className="flex gap-2 items-center text-xs">
                    <strong className="truncate">@{f.account}</strong>
                    <span className="shrink-0 rounded-full bg-black/10 px-2 py-0.5 font-bold">SY{f.sy}</span>
                  </span>
                  <span className="block text-sm leading-snug line-clamp-2 mt-0.5">{f.summary}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      );
    case "city-stats": {
      const rows = [...cities].sort((a, b) => Number(b[metric] ?? 0) - Number(a[metric] ?? 0));
      return (<div className="overflow-x-auto"><table className="text-xs w-full"><thead><tr className="text-left text-text-muted"><th>City</th><th>GDP</th><th>Vibrancy</th><th>Credit</th><th>Stability</th></tr></thead>
        <tbody>{rows.map((c) => (<tr key={c.id} className="border-t border-black/5"><td>{own.includes(c.id) ? "★ " : ""}{c.name}</td><td>{fmtR(c.gdpRubars)} R</td><td>{c.vibrancy}</td><td>{c.creditRating ?? "fog"}</td><td>{c.stability}</td></tr>))}</tbody></table>
        <p className="text-xs text-text-muted mt-1">Reported stats only — fog of war. ★ = your city. <Link className="underline" href="/world">Full world</Link></p></div>);
    }
    case "situations":
      return (
        <div className="text-center py-2">
          <p aria-hidden className="text-5xl leading-none">⚑</p>
          <p className="text-xs text-text-muted mt-2">Decisions waiting on you. Secrets never show here.</p>
          <Link href="/situations" className="btn btn-primary inline-block text-sm px-4 py-2 mt-3">Open situations</Link>
        </div>
      );
    case "approvals":
      return (
        <div className="text-center py-2">
          <p aria-hidden className="text-5xl leading-none">✋</p>
          <p className="text-xs text-text-muted mt-2">Posts, DMs &amp; GM questions — nothing sends itself.</p>
          <div className="flex gap-2 justify-center mt-3 flex-wrap">
            <Link href="/sheriff" className="btn btn-primary text-sm px-4 py-2">Approval queue</Link>
            <Link href="/play" className="btn btn-secondary text-sm px-4 py-2">Prompt shell</Link>
          </div>
        </div>
      );
    case "economy":
      return (
        <div>
          <p className="leading-none"><span className="text-4xl font-black text-accent-gold">{fmtR(summary.realmGdpRubarsKnown)}</span>{" "}
            <span className="text-xs text-text-muted">Rubars known GDP · SY395, current = fog</span></p>
          <div className="mt-3"><Bars rows={cities.filter((c) => c.gdpRubars).slice(0, 6).map((c) => ({ label: c.name, value: c.gdpRubars!, note: `${fmtR(c.gdpRubars)} R` }))} /></div>
        </div>
      );
    case "movement": {
      const mv = summary.movement;
      return (<div>
        <div className="grid grid-cols-3 gap-2 text-center mb-3">
          {[[mv.touristTripsModeled.toLocaleString(), "tourist trips/yr"], [mv.grossMigrantsModeled.toLocaleString(), "migrants/yr"], [`≈${mv.shadowSharePctModeled}%`, "shadow GDP"]].map(([v, label]) => (
            <div key={label} className="rounded-lg bg-black/5 py-2"><p className="text-lg font-black text-accent-gold leading-none">{v}</p><p className="text-[11px] text-text-muted mt-1">{label}</p></div>
          ))}
        </div>
        <Bars rows={mv.topTouristCorridors.slice(0, 5).map((c) => ({ label: c.label, value: c.peopleFlow, note: c.peopleFlow.toLocaleString() }))} />
        <p className="text-xs text-text-muted mt-2">Modeled, not canon. <Link className="underline font-bold" href="/movement">Movement →</Link></p></div>);
    }
    case "map-mini":
      return (
        <div>
          <Link href="/data?view=map" className="block overflow-hidden rounded-lg border border-black/10 hover:border-accent-gold">
            {/* Static realm map thumbnail; the living map loads on click (free-tier lazy). */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/realm-map.jpg" alt="Map of the realm" loading="lazy" className="w-full h-44 object-cover" />
          </Link>
          <div className="mt-3"><Bars rows={[...cities].sort((a, b) => b.vibrancy - a.vibrancy).slice(0, 6).map((c) => ({ label: `${own.includes(c.id) ? "★ " : ""}${c.name}`, value: c.vibrancy }))} max={100} /></div>
          <p className="text-xs text-text-muted mt-2">Vibrancy by city. <Link className="underline font-bold" href="/data?view=map">Map &amp; World →</Link></p>
        </div>
      );
    case "standings": {
      const ranked = [...summary.standings].sort((a, b) => b.titles - a.titles).filter((s) => s.titles > 0).slice(0, 8);
      return (
        <div>
          <Bars rows={ranked.map((s, i) => ({ label: `${i === 0 ? "🏆 " : ""}${s.team}`, value: s.titles, note: `${"🏆".repeat(Math.min(5, s.titles))} ${s.titles}` }))} />
          <p className="text-xs text-text-muted mt-2">RFL titles, mirrored — never invented.</p>
        </div>
      );
    }
    case "news-day": {
      if (!summary.headlines) return <p className="text-sm">No headlines yet — run scripts/news-of-day.mjs.</p>;
      const items = summary.headlines.items.slice(0, Number(w.params.limit ?? 6));
      return (
        <div>
          <p className="text-xs text-text-muted mb-2">{summary.headlines.title}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {items.map((h, i) => {
              const split = h.headline.match(/^([A-Z][A-Z /&-]{2,24}):\s*(.*)$/);
              const category = split ? split[1].trim() : "Realm";
              const headline = split ? split[2] : h.headline;
              return (
                <Link key={h.url} href="/feed?source=instagram"
                  className={`block rounded-lg border border-black/10 p-3 hover:border-accent-gold ${i === 0 ? "sm:col-span-2 bg-black/5" : ""}`}>
                  <span className="inline-block rounded-full bg-accent-gold text-black text-[11px] font-black uppercase tracking-wide px-2 py-0.5">{category}</span>
                  <span className={`block font-bold leading-snug mt-2 ${i === 0 ? "text-xl" : "text-base"}`}>{headline}</span>
                  <span className="block text-xs text-text-muted mt-2">@{h.account} · {h.date}</span>
                </Link>
              );
            })}
          </div>
          <p className="text-xs text-text-muted mt-2">
            <Link className="underline font-bold" href="/feed?source=instagram">Full feed →</Link>{" · "}
            <Link className="underline" href="/news">Weekly journal</Link>
          </p>
        </div>
      );
    }
    case "news":
      return summary.newsLatest ? (
        <div className="text-center py-1">
          <p aria-hidden className="text-4xl leading-none">📰</p>
          <p className="font-bold text-sm mt-2 leading-snug">{summary.newsLatest.title}</p>
          <Link className="inline-block mt-2 text-xs font-bold underline" href="/news">Journals archive →</Link>
        </div>
      ) : <p className="text-sm">No edition yet.</p>;
    case "buildings":
      return (
        <div>
          <p className="leading-none"><span className="text-4xl font-black text-accent-gold">{summary.buildings.total}</span>{" "}
            <span className="text-xs text-text-muted">registered buildings</span></p>
          <div className="mt-3"><Bars rows={Object.entries(summary.buildings.byCity).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => ({ label: k, value: v }))} /></div>
          <Link className="inline-block mt-2 text-xs font-bold underline" href="/buildings">Registry →</Link>
        </div>
      );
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

/** Grid span per widget size on the 6-column dashboard grid. */
const SIZE_SPAN: Record<WidgetConfig["size"], string> = {
  s: "sm:col-span-1 lg:col-span-2",
  m: "sm:col-span-1 lg:col-span-3",
  l: "sm:col-span-2 lg:col-span-4",
};

/**
 * `editing` is owned by DashboardHome's Customize toggle: widget chrome
 * (drag, arrows, resize, share, remove) shows only in edit mode, so the
 * resting dashboard is visuals, not controls. The marketplace / agent /
 * stat / preset buttons stay available either way.
 */
export default function WidgetDashboard({ editing = false }: { editing?: boolean }) {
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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 items-start">
        {layout.widgets.map((w) => (
          <article key={w.id} draggable={editing}
            onDragStart={() => setDragId(w.id)} onDragOver={(e) => e.preventDefault()} onDrop={() => dropOn(w.id)}
            className={`glass-panel p-4 min-w-0 ${SIZE_SPAN[w.size]} ${editing ? "ring-1 ring-accent-gold/50" : ""}`} aria-label={w.title}>
            <div className="flex items-center gap-1 mb-2">
              <h3 className={`flex-1 text-xs font-black uppercase tracking-wide text-text-muted ${editing ? "cursor-grab" : ""}`}
                title={editing ? "Drag to reorder" : undefined}>{w.title}</h3>
              {editing ? (<>
                <button type="button" className="btn btn-secondary text-xs px-2 py-0.5" aria-label={`Move ${w.title} earlier`} onClick={() => move(w.id, -1)}>←</button>
                <button type="button" className="btn btn-secondary text-xs px-2 py-0.5" aria-label={`Move ${w.title} later`} onClick={() => move(w.id, 1)}>→</button>
                <button type="button" className="btn btn-secondary text-xs px-2 py-0.5"
                  aria-label={`Resize ${w.title}, currently ${w.size.toUpperCase()}`}
                  title="Resize: S → M → L"
                  onClick={() => persist({ ...layout, widgets: layout.widgets.map((x) => x.id === w.id ? { ...x, size: cycleWidgetSize(x.size) } : x) })}>
                  ⇔ {w.size.toUpperCase()}
                </button>
                <button type="button" className="btn btn-secondary text-xs px-2 py-0.5" onClick={() => shareWidget(w)}>Share</button>
                <button type="button" className="btn btn-secondary text-xs px-2 py-0.5" aria-label={`Remove ${w.title}`}
                  onClick={() => persist({ ...layout, widgets: layout.widgets.filter((x) => x.id !== w.id) })}>✕</button>
              </>) : null}
            </div>
            <WidgetBody w={w} own={layout.ownCityIds} />
          </article>
        ))}
      </div>
    </section>
  );
}
