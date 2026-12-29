"use client";
/**
 * Interactive INFERRED realm map: SVG borders/pins over /realm-map.jpg.
 * Geometry is inferred/uncertain (lib/maps/inferred.ts) — never canon.
 * Pan (drag), zoom (wheel/pinch/buttons), layer toggles, search, click
 * detail, modeled occupancy at current REALM time, 3D-ish tilt with
 * population bars. Client-only, no libs, no fetches (free tier).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BORDER_DECISIONS, BUILDING_PINS, CITY_STATS, HOUSING_MISMATCH_QUESTIONS, INFERRED_CITIES,
  TYPE_COLOR, TYPE_ICON, UNCERTAIN_QUESTIONS, buildingOccupancy,
  cityById, cityOccupancy, housingCapacity, realmTimeAt,
  type BuildingPin, type InferredCity,
} from "@/lib/maps/inferred";

const fmt = (n: number | null | undefined) => (n == null ? "fog / unset" : Math.round(n).toLocaleString());
type Sel = { kind: "city"; city: InferredCity } | { kind: "building"; pin: BuildingPin } | null;

export function InferredRealmMap() {
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const [layers, setLayers] = useState({ borders: true, buildings: true, labels: true, heat: true });
  const [tilt, setTilt] = useState(false);
  const [sel, setSel] = useState<Sel>(null);
  const [query, setQuery] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [hourOverride, setHourOverride] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const pinch = useRef<{ d: number; k: number } | null>(null);

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(t); }, []);
  const realm = realmTimeAt(now);
  const realmHour = hourOverride ?? realm.hour + realm.minute / 60;

  const occupancy = useMemo(() => new Map(INFERRED_CITIES.map((c) => [c.cityId, cityOccupancy(c.cityId, realmHour)])), [realmHour]);
  const maxActive = Math.max(1, ...[...occupancy.values()].map((o) => o?.active ?? 0));
  const mapCities = INFERRED_CITIES.filter((c) => c.placement === "map");
  const trayPins = BUILDING_PINS.filter((p) => p.placement !== "map");

  const zoomAt = (factor: number, cx = 0.5, cy = 0.5) => setView((v) => {
    const k = Math.min(14, Math.max(0.7, v.k * factor));
    const s = k / v.k;
    return { k, x: cx - (cx - v.x) * s, y: cy - (cy - v.y) * s };
  });
  const focusCity = (c: InferredCity) => {
    setSel({ kind: "city", city: c });
    if (c.center) { const k = 3.2; setView({ k, x: 0.5 - c.center[0] * k, y: 0.5 - c.center[1] * k }); }
  };
  const search = (q: string) => {
    setQuery(q);
    const t = q.trim().toLowerCase(); if (t.length < 2) return;
    const pin = BUILDING_PINS.find((p) => p.name.toLowerCase() === t) ?? BUILDING_PINS.find((p) => p.name.toLowerCase().includes(t));
    const city = INFERRED_CITIES.find((c) => c.name.toLowerCase().includes(t));
    if (pin && (!city || pin.name.toLowerCase().startsWith(t))) {
      setSel({ kind: "building", pin });
      if (pin.x != null && pin.y != null) { const k = 4; setView({ k, x: 0.5 - pin.x * k, y: 0.5 - pin.y * k }); }
    } else if (city) focusCity(city);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), k: view.k };
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !boxRef.current) return;
    const prev = pointers.current.get(e.pointerId)!;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const rect = boxRef.current.getBoundingClientRect();
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      zoomAt((pinch.current.k * (d / Math.max(pinch.current.d, 1))) / view.k,
        ((a.x + b.x) / 2 - rect.left) / rect.width, ((a.y + b.y) / 2 - rect.top) / rect.height);
      if (drag.current) drag.current.moved = true;
      return;
    }
    const dx = (e.clientX - prev.x) / rect.width, dy = (e.clientY - prev.y) / rect.height;
    if (Math.abs(e.clientX - (drag.current?.x ?? 0)) + Math.abs(e.clientY - (drag.current?.y ?? 0)) > 4 && drag.current) drag.current.moved = true;
    setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
  };
  const endPointer = (e: React.PointerEvent) => { pointers.current.delete(e.pointerId); if (pointers.current.size < 2) pinch.current = null; };
  const clickGuard = (fn: () => void) => () => { if (!drag.current?.moved) fn(); };

  const pinR = 5.5 / Math.sqrt(view.k);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-center text-sm">
        <strong>Inferred map — not canon.</strong>
        <span className="text-text-muted">Borders/pins hand-drawn from the map image + region text; dashed = disputed/uncertain. Populations rescaled to housing capacity (beds), modeled; reference popMid shown in details.</span>
      </div>
      <div className="flex flex-wrap gap-2 items-center text-sm">
        <span aria-label="Realm clock">🕰 {realm.label}{hourOverride != null ? ` (previewing realm hour ${hourOverride.toFixed(1)})` : ""}</span>
        <label>Realm hour <input type="range" min={0} max={23.9} step={0.1} value={realmHour}
          onChange={(e) => setHourOverride(Number(e.target.value))} className="align-middle" /></label>
        {hourOverride != null && <button type="button" className="btn btn-secondary px-2 py-1 text-xs" onClick={() => setHourOverride(null)}>Back to now</button>}
        <input list="inferred-search" value={query} onChange={(e) => search(e.target.value)}
          placeholder="Search city or building…" className="px-3 py-1.5 rounded bg-black/20 min-w-52" aria-label="Search city or building" />
        <datalist id="inferred-search">
          {INFERRED_CITIES.map((c) => <option key={c.cityId} value={c.name} />)}
          {BUILDING_PINS.map((p) => <option key={p.id} value={p.name} />)}
        </datalist>
      </div>
      <div className="flex flex-wrap gap-2 items-center text-xs">
        {(Object.keys(layers) as (keyof typeof layers)[]).map((l) => (
          <button key={l} type="button" aria-pressed={layers[l]}
            className={`btn px-2 py-1 ${layers[l] ? "" : "btn-secondary opacity-60"}`}
            onClick={() => setLayers((s) => ({ ...s, [l]: !s[l] }))}>{l}</button>
        ))}
        <button type="button" aria-pressed={tilt} className={`btn px-2 py-1 ${tilt ? "" : "btn-secondary opacity-60"}`} onClick={() => setTilt(!tilt)}>3D tilt + population bars</button>
        <button type="button" className="btn btn-secondary px-2 py-1" onClick={() => zoomAt(1.35)}>＋ zoom</button>
        <button type="button" className="btn btn-secondary px-2 py-1" onClick={() => zoomAt(1 / 1.35)}>－ zoom</button>
        <button type="button" className="btn btn-secondary px-2 py-1" onClick={() => setView({ k: 1, x: 0, y: 0 })}>Reset view</button>
        <span className="text-text-muted">Drag to pan · scroll/pinch to zoom · click a city or pin</span>
      </div>

      <div ref={boxRef} className="relative overflow-hidden rounded-lg border border-black/20 bg-[#0b2a5b] touch-none select-none"
        style={{ aspectRatio: "1 / 1", maxHeight: "78vh", margin: "0 auto", width: "min(100%, 78vh)", perspective: "900px", cursor: "grab" }}
        onWheel={(e) => { const r = boxRef.current!.getBoundingClientRect();
          zoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endPointer} onPointerCancel={endPointer}>
        <div className="absolute inset-0" style={{
          transform: `translate(${view.x * 100}%, ${view.y * 100}%) scale(${view.k}) ${tilt ? "rotateX(38deg)" : ""}`,
          transformOrigin: "0 0", transformStyle: "preserve-3d",
        }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/realm-map.jpg" alt="Realm map (Minecraft top-down)" draggable={false} className="absolute inset-0 w-full h-full" />
          <svg viewBox="0 0 1000 1000" className="absolute inset-0 w-full h-full" role="img" aria-label="Inferred city borders and building pins">
            {layers.heat && mapCities.map((c) => {
              const o = occupancy.get(c.cityId); if (!o || !c.center) return null;
              const r = 26 + 90 * Math.sqrt(o.active / maxActive);
              return <circle key={`heat-${c.cityId}`} cx={c.center[0] * 1000} cy={c.center[1] * 1000} r={r}
                fill="#f97316" opacity={0.10 + 0.22 * (o.active / maxActive)} pointerEvents="none" />;
            })}
            {layers.borders && mapCities.map((c) => c.polygon && (
              <polygon key={c.cityId} points={c.polygon.map(([x, y]) => `${x * 1000},${y * 1000}`).join(" ")}
                fill={c.color} fillOpacity={sel?.kind === "city" && sel.city.cityId === c.cityId ? 0.34 : 0.16}
                stroke={c.color} strokeWidth={2.4 / Math.sqrt(view.k)}
                strokeDasharray={c.disputed || c.confidence === "uncertain" ? `${7 / Math.sqrt(view.k)} ${5 / Math.sqrt(view.k)}` : undefined}
                className="cursor-pointer" onClick={clickGuard(() => setSel({ kind: "city", city: c }))}>
                <title>{c.name} — {c.disputed ? "DISPUTED border" : c.confidence} (inferred, not canon). {c.basis}</title>
              </polygon>
            ))}
            {(tilt || layers.heat) && mapCities.map((c) => {
              if (!c.center) return null;
              const pop = housingCapacity(c.cityId).displayedPopulation;
              const h = pop > 0 ? 14 + 34 * Math.log10(pop + 1) / 3 : 6;
              return (
                <g key={`bar-${c.cityId}`} pointerEvents="none">
                  <rect x={c.center[0] * 1000 - 4} y={c.center[1] * 1000 - h} width={8} height={h}
                    fill={c.color} opacity={0.85} stroke="#fff" strokeWidth={0.7} />
                  <title>{c.name}: capacity population {fmt(pop)} beds (modeled)</title>
                </g>
              );
            })}
            {layers.buildings && BUILDING_PINS.filter((p) => p.x != null && p.y != null).map((p) => (
              <g key={p.id} className="cursor-pointer" onClick={clickGuard(() => setSel({ kind: "building", pin: p }))}>
                <circle cx={p.x! * 1000} cy={p.y! * 1000} r={pinR}
                  fill={TYPE_COLOR[p.type] ?? "#94a3b8"}
                  fillOpacity={p.status === "planned" ? 0.25 : p.status === "ruined" ? 0.45 : 0.95}
                  stroke={p.confidence === "uncertain" ? "#fff" : "#111"} strokeWidth={1.1}
                  strokeDasharray={p.status === "planned" || p.confidence === "uncertain" ? "2 1.6" : undefined} />
                {view.k > 2.2 && <text x={p.x! * 1000} y={p.y! * 1000 + pinR * 0.42} textAnchor="middle"
                  fontSize={pinR * 1.25} fill="#111" pointerEvents="none">{TYPE_ICON[p.type] ?? "•"}</text>}
                <title>{p.name} ({p.city}) — {p.type}, {p.status}, registry confidence {p.confidence}; pin position inferred. Beds/capacity {p.bedsCapacity} (modeled).</title>
              </g>
            ))}
            {layers.labels && mapCities.map((c) => c.center && (
              <text key={`label-${c.cityId}`} x={c.center[0] * 1000} y={c.center[1] * 1000 - 10 / Math.sqrt(view.k)}
                textAnchor="middle" fontSize={15 / Math.sqrt(view.k)} fontWeight={700}
                fill="#fff" stroke="#000" strokeWidth={0.55} className="cursor-pointer"
                onClick={clickGuard(() => setSel({ kind: "city", city: c }))}>
                {c.name}{c.disputed ? " (disputed)" : ""}
              </text>
            ))}
          </svg>
        </div>
        <div className="absolute left-2 bottom-2 text-[11px] bg-black/60 text-white rounded px-2 py-1 pointer-events-none">
          {BUILDING_PINS.length} buildings · {mapCities.length} mapped cities · zoom {view.k.toFixed(1)}× · inferred, not canon
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 text-xs">
        {INFERRED_CITIES.map((c) => (
          <button key={c.cityId} type="button" onClick={() => focusCity(c)}
            className="btn btn-secondary px-2 py-1" style={{ borderLeft: `4px solid ${c.color}` }}>
            {c.name}{c.disputed ? " ⚠ disputed" : ""}{c.placement !== "map" ? ` (${c.placement})` : ""}
          </button>
        ))}
      </div>

      {sel && <Detail sel={sel} realmHour={realmHour} onCity={(c) => focusCity(c)} onPin={(pin) => setSel({ kind: "building", pin })} />}

      <section className="glass-panel p-3" aria-label="Off-map buildings">
        <h3 className="hud-title">Dimension inset + tray ({trayPins.length} buildings, still listed)</h3>
        <div className="grid sm:grid-cols-2 gap-3 mt-2">
          {(["dimension-inset", "tray"] as const).map((kind) => (
            <div key={kind} className="rounded border border-black/15 p-2" style={{ background: kind === "dimension-inset" ? "rgba(88,28,135,.18)" : "rgba(0,0,0,.06)" }}>
              <strong className="text-sm">{kind === "dimension-inset" ? "🔥 Nether dimension inset" : "🧺 Planned / realm tray"}</strong>
              <div className="relative h-28 mt-1">
                {trayPins.filter((p) => p.placement === kind).map((p) => (
                  <button key={p.id} type="button" title={`${p.name} — ${p.type}, ${p.status}, ${p.confidence}`}
                    onClick={() => setSel({ kind: "building", pin: p })}
                    className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/40 text-[10px] w-6 h-6"
                    style={{ left: `${p.trayX * 100}%`, top: `${p.trayY * 100}%`, background: TYPE_COLOR[p.type] ?? "#94a3b8", opacity: p.status === "planned" ? 0.55 : 1 }}>
                    {TYPE_ICON[p.type] ?? "•"}
                  </button>
                ))}
              </div>
              <ul className="text-xs space-y-0.5">
                {trayPins.filter((p) => p.placement === kind).map((p) => (
                  <li key={p.id}><button type="button" className="underline" onClick={() => setSel({ kind: "building", pin: p })}>{p.name}</button>
                    {" "}· {p.city} · {p.type} · {p.status} · {p.confidence}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <details className="glass-panel p-3">
        <summary className="hud-title cursor-pointer">Legend + occupancy formula</summary>
        <div className="text-sm mt-2 space-y-2">
          <p>Border: solid = inferred, dashed = <strong>disputed/uncertain</strong>. Pin: filled = standing, hollow/dashed = planned, faded = ruined, white dashed ring = registry confidence uncertain. Orange glow + bars = modeled occupancy / capacity population.</p>
          <p className="flex flex-wrap gap-x-3 gap-y-1">{Object.entries(TYPE_COLOR).map(([t, col]) => (
            <span key={t}><span className="inline-block w-3 h-3 rounded-full align-middle" style={{ background: col }} /> {TYPE_ICON[t]} {t}</span>))}</p>
          <p>Occupancy (modeled estimate, not canon): realm clock 33 human days = 1 realm year, anchor SY415.0 = 2026-12-28 00:00 PT (confirm — see questions). Displayed population = housing capacity (beds = max(registered-home beds, inferred neighborhood beds from standing-building jobs ×1.6, low confidence), modeled); reference populationMid kept for comparison; occupancy scaling = reference ÷ capacity. Present ≈ capacity population × presence(realm hour) + visitors + net commuters (both scaled vs reference); active ≈ present × activity(realm hour). Building occupancy = city active × 35% at registered buildings × type/scale/status share. Fog/unset population starts fresh from capacity. HARD CAP: 1 bed = 1 person, big bed = 2; population capped at beds; no auto-housing — capacity grows only when a mayor commissions it (builder). Planned beds in city detail are commissioned pipeline only, never auto-grown.</p>
        </div>
      </details>


      <details className="glass-panel p-3" open>
        <summary className="hud-title cursor-pointer">🗺 Border decisions — what we decided, why, who to ask</summary>
        <p className="text-sm mt-2">Every border below is our best guess from the map image + each city&apos;s buildings — inferred, not canon. Beds = max(registered-home beds, inferred neighborhood beds from standing-building jobs ×1.6) so job-center cities aren&apos;t zero just because their homes weren&apos;t registered. Dashed/disputed = needs an owner ruling; tell us where we&apos;re wrong and the border moves.</p>
        <div className="overflow-x-auto mt-2">
          <table className="text-sm w-full">
            <thead><tr className="text-left border-b border-black/20">
              <th className="py-1 pr-2">City</th><th className="py-1 pr-2">Border decision (why)</th>
              <th className="py-1 pr-2">Buildings</th><th className="py-1 pr-2">Beds reg / inferred / total</th>
              <th className="py-1">Status · ask</th></tr></thead>
            <tbody>
              {BORDER_DECISIONS.map((d) => (
                <tr key={d.cityId} className="border-b border-black/10 align-top">
                  <td className="py-1.5 pr-2 font-semibold whitespace-nowrap">{d.city}</td>
                  <td className="py-1.5 pr-2">{d.decision}{d.question ? <><br /><span className="text-text-muted">⚠ {d.question}</span></> : null}</td>
                  <td className="py-1.5 pr-2 whitespace-nowrap">{d.buildingsStanding} standing / {d.buildingsTotal}</td>
                  <td className="py-1.5 pr-2 whitespace-nowrap">{fmt(d.bedsRegistered)} / {fmt(d.bedsInferred)} / <strong>{fmt(d.bedsTotal)}</strong></td>
                  <td className="py-1.5">{d.placement !== "map" ? d.placement : d.disputed ? "⚠ disputed" : d.confidence}<br /><span className="text-text-muted">Ask: {d.askWho}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <details className="glass-panel p-3">
        <summary className="hud-title cursor-pointer">⚠ Disputed / uncertain — who to talk to ({UNCERTAIN_QUESTIONS.length + HOUSING_MISMATCH_QUESTIONS.length})</summary>
        <ul className="text-sm mt-2 space-y-2">
          {[...UNCERTAIN_QUESTIONS, ...HOUSING_MISMATCH_QUESTIONS].map((q, i) => (
            <li key={i} className="border-l-4 pl-2" style={{ borderColor: q.disputed ? "#dc2626" : "#d97706" }}>
              <strong>{q.city}</strong> [{q.kind}{q.disputed ? " · disputed" : " · uncertain"}] — {q.where}<br />
              {q.question}<br /><span className="text-text-muted">Ask: {q.askWho}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function Detail({ sel, realmHour, onCity, onPin }: {
  sel: NonNullable<Sel>; realmHour: number;
  onCity: (c: InferredCity) => void; onPin: (p: BuildingPin) => void;
}) {
  if (sel.kind === "building") {
    const p = sel.pin, city = cityById.get(p.cityId);
    const occ = buildingOccupancy(p, realmHour);
    const h = housingCapacity(p.cityId);
    return (
      <section className="glass-panel p-4" aria-label="Building detail">
        <h3 className="font-bold">{TYPE_ICON[p.type]} {p.name}</h3>
        <p className="text-sm text-text-muted">{p.city} · {p.type} · {p.status} · {p.scale} · registry confidence {p.confidence} · pin position inferred (seeded layout in city polygon{city?.disputed ? ", border disputed" : ""})</p>
        {p.purpose && <p className="text-sm mt-1">{p.purpose}</p>}
        <ul className="text-sm mt-2 space-y-1">
          <li>Beds / housing capacity: <strong>{fmt(p.bedsCapacity)}</strong> (modeled, {p.capacityBasis}){h.occupancyScalingFactor != null && p.bedsCapacity > 0 ? ` · reference-population diagnostic ×${h.occupancyScalingFactor!.toFixed(1)} (hard cap: ${fmt(p.bedsCapacity)} people max here — 1 bed = 1 person, big bed = 2)` : ""}</li>
          <li>People here now (modeled, realm hour {realmHour.toFixed(1)}): <strong>{occ == null ? "fog" : fmt(occ)}</strong>{p.status === "planned" ? " (planned/unbuilt)" : ""}</li>
        </ul>
        {city && <button type="button" className="btn btn-secondary px-2 py-1 text-xs mt-2" onClick={() => onCity(city)}>← {city.name} detail</button>}
      </section>
    );
  }
  const c = sel.city, s = CITY_STATS[c.cityId], o = cityOccupancy(c.cityId, realmHour), h = housingCapacity(c.cityId);
  const pins = BUILDING_PINS.filter((p) => p.cityId === c.cityId);
  return (
    <section className="glass-panel p-4" aria-label="City detail">
      <h3 className="font-bold"><span className="inline-block w-3 h-3 rounded align-middle mr-1" style={{ background: c.color }} />
        {c.name}{c.disputed ? " — disputed border" : ""}</h3>
      <p className="text-sm text-text-muted">{s?.region ?? ""} · geometry {c.confidence} (inferred, not canon) · {c.placement}</p>
      <p className="text-sm mt-1"><strong>Basis:</strong> {c.basis}</p>
      {c.question && <p className="text-sm mt-1">⚠ {c.question}<br /><span className="text-text-muted">Ask: {c.askWho}</span></p>}
      <div className="grid sm:grid-cols-2 gap-x-6 text-sm mt-2">
        <ul className="space-y-1">
          <li>Displayed population (capacity-based, modeled): <strong>{fmt(h.displayedPopulation)}</strong> beds</li>
          <li>Reference populationMid: {fmt(h.referencePopulationMid)}{h.populationMid == null ? " (unset/fog — started fresh from capacity)" : ""}</li>
          <li>Occupancy scaling factor: {h.occupancyScalingFactor == null ? "—" : `×${h.occupancyScalingFactor.toFixed(1)}`} · reference people/home (diagnostic, exceeds hard bed cap): {fmt(h.scaledPeoplePerHome)}</li>
          <li>Homes registered: {h.registeredHomes} ({h.apartments} apartments, {h.houses} houses) · beds {fmt(h.bedsCapacityStanding)} = max({fmt(h.bedsRegisteredStanding)} registered, {fmt(h.bedsInferredNeighborhood)} inferred neighborhood from {fmt(h.standingJobs)} jobs ×1.6) · mayor-commissioned pipeline +{fmt(h.bedsCapacityPlanned)} planned beds (no auto-housing) · ruined {fmt(h.bedsCapacityRuined)}</li>
          <li>Capacity headroom vs reference: {fmt(h.headroomBeds)} beds · shortage {fmt(h.shortageBeds)} · mismatch: {h.mismatch}</li>
          <li className="text-text-muted">{h.note}</li>
        </ul>
        <ul className="space-y-1">
          <li>People present now (modeled): <strong>{o ? fmt(o.present) : "fog"}</strong> · active {o ? fmt(o.active) : "fog"} · visitors {o ? fmt(o.visitors) : "fog"}</li>
          <li>GDP scaled to capacity (modeled): {s?.gdpRubars == null || h.referencePopulationMid == null ? "fog / unset" : `${fmt(s.gdpRubars * (h.displayedPopulation / h.referencePopulationMid))} Rubars`} · reference GDP {s?.gdpRubars == null ? "fog" : `${fmt(s.gdpRubars)} Rubars`} · scaleFactor {h.referencePopulationMid ? (h.displayedPopulation / h.referencePopulationMid).toExponential(2) : "—"} · vibrancy {s?.vibrancy ?? "fog"}</li>
          <li>Buildings: {pins.length} ({pins.filter((p) => p.status === "standing").length} standing, {pins.filter((p) => p.status === "planned").length} planned, {pins.filter((p) => p.status === "ruined").length} ruined)</li>
          {s?.districts?.map((d) => <li key={d.name}>{d.name}: pop share {d.populationSharePctModeled}% · activity share {d.activitySharePctModeled}% (modeled)</li>)}
          {o && <li className="text-text-muted text-xs">{o.formula}</li>}
        </ul>
      </div>
      <p className="text-xs mt-2 flex flex-wrap gap-x-2 gap-y-1">
        {pins.map((p) => <button key={p.id} type="button" className="underline" onClick={() => onPin(p)}>{TYPE_ICON[p.type]} {p.name}</button>)}
      </p>
    </section>
  );
}
