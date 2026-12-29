/** /movement — tourist origin/destination, immigrant movement,
 * where citizens work (residence x work matrix), corridors and
 * location layers. Static server page over lib/world/movement.json
 * (scripts/build-movement.mjs). CSS visuals only, zero client JS,
 * zero Firestore reads (free tier).
 *
 * Confidence: recorded = named in lore/registry · inferred = implied ·
 * modeled = gravity/IPF estimate, NOT canon. Fog cities carry nulls.
 * GDP decomposition closes exactly, incl. modeled fog-banded shadow GDP. */
import Link from "next/link";
import { movement, measuredCities, fogCities } from "@/lib/world/movement";
import { fmtR } from "@/lib/world/economy";

const fmtN = (n: number | null | undefined) =>
  n == null ? "fog" : n.toLocaleString("en-US");
const signed = (n: number) => `${n > 0 ? "+" : ""}${n.toLocaleString("en-US")}`;

function Bars({ rows }: { rows: { label: string; value: number; note: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  return (
    <div className="space-y-1 mt-3">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2 text-xs">
          <span className="w-56 shrink-0 truncate">{r.label}</span>
          <span className="flex-1 h-3 rounded bg-black/10 overflow-hidden">
            <span className="block h-full bg-accent-gold"
              style={{ width: `${Math.max(1.5, (Math.abs(r.value) / max) * 100)}%` }} />
          </span>
          <span className="w-28 text-right text-text-muted">{r.note}</span>
        </div>
      ))}
    </div>
  );
}

export default function MovementPage() {
  const s = movement.summary;
  const byNet = [...measuredCities].sort(
    (a, b) => (b.migration?.netModeled ?? 0) - (a.migration?.netModeled ?? 0));
  const maxNet = Math.max(1, ...byNet.map((c) => Math.abs(c.migration?.netModeled ?? 0)));
  const commute = new Map(movement.commutingMatrix.map(
    (c) => [`${c.residenceCityId}|${c.workCityId}`, c.workersModeled]));
  const maxOffDiag = Math.max(1, ...movement.commutingMatrix
    .filter((c) => c.residenceCityId !== c.workCityId).map((c) => c.workersModeled));
  const shadowShare = (100 * s.shadowGdpModeledTotalRubars) / s.gdpMeasuredTotalRubars;
  const instByCity = measuredCities.concat(fogCities).map((c) => ({
    city: c.city,
    rows: movement.locationLayers.institutionLocations.filter((i) => i.cityId === c.cityId),
  })).filter((x) => x.rows.length);

  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="glass-panel p-6">
          <h1 className="text-3xl font-bold text-accent-gold">Movement &amp; Location</h1>
          <p className="text-text-muted mt-2">
            Where tourists come from and go, how immigrants move, and where citizens
            work — seeded from lore, the economy and trade data, and population.
            Modeled (gravity/IPF): <strong>{fmtN(s.touristTripsIntercityModeled)}</strong> intercity
            tourist trips/yr, <strong>{fmtN(s.grossMigrantsModeled)}</strong> gross migrants/yr
            (net {signed(s.netMigrationMeasuredRealmModeled)} for the measured realm vs extra-realm),{" "}
            <strong>{fmtN(s.outCommutersModeled)}</strong> out-commuters of{" "}
            {fmtN(s.employedResidentsModeled)} employed residents, across {s.measuredCities} measured
            cities ({fmtN(s.realmPopulationMidMeasured)} residents).
          </p>
          <p className="text-text-muted mt-2 text-sm">
            Confidence: <b>recorded</b> = named in lore/registry · <b>inferred</b> = implied ·{" "}
            <b>modeled</b> = estimate, <b>not canon</b> — GM/survey/world-scan data supersedes it.
            Fog cities ({fogCities.map((c) => c.city).join(", ")}) have unrecorded population/GDP,
            so their flows are null, never invented. No coordinates, distances or areas exist yet;
            corridor friction proxies on compatibility + trade routes until BlueMap lands.
            Full data: <code>node scripts/sim-cli.mjs movement tourists|migration|commuting|corridors|locations|shadow|crime</code>{" "}
            · <code>node scripts/sim-cli.mjs export tourist-flows|migration-flows|commuting-matrix|movement-cities</code>.
            See also <Link href="/economy" className="underline">Economy</Link> ·{" "}
            <Link href="/world" className="underline">World</Link> ·{" "}
            <Link href="/buildings" className="underline">Buildings</Link>.
          </p>
        </div>

        <div className="glass-panel p-6 overflow-x-auto">
          <h2 className="text-xl font-bold text-accent-gold">
            GDP decomposition — closes exactly (SY{movement.gdpAsOfSY})
          </h2>
          <p className="text-text-muted text-sm mt-1">
            Registered institution revenue + <b>modeled shadow/illegal GDP</b> (fog band ±35%;
            true shadow economy is fog/GM-only, only the band is reported) + legal unregistered
            residual = GDP, per city. Realm shadow midpoint {fmtR(s.shadowGdpModeledTotalRubars)} R
            ≈ {shadowShare.toFixed(1)}% of measured GDP. Visitor spend and wages below are subsets
            or transfers inside GDP — never added on top.
          </p>
          <div className="space-y-2 mt-3">
            {measuredCities.map((c) => {
              const d = c.gdpDecomposition;
              const reg = d.registeredSharePct ?? 0;
              const shadow = d.shadowSharePctModeled ?? 0;
              return (
                <div key={c.cityId} className="flex items-center gap-2 text-xs">
                  <span className="w-36 shrink-0 truncate">{c.city}</span>
                  <span className="flex-1 h-4 rounded overflow-hidden flex bg-black/10"
                    title={`registered ${reg}% · shadow modeled ${shadow}% (band ${fmtR(d.shadowBandRubars?.[0] ?? 0)}–${fmtR(d.shadowBandRubars?.[1] ?? 0)} R) · legal residual ${d.legalUnregisteredSharePct}%`}>
                    <span className="h-full bg-accent-gold" style={{ width: `${Math.max(reg, 0.6)}%` }} />
                    <span className="h-full bg-red-900/70" style={{ width: `${shadow}%` }} />
                    <span className="h-full bg-stone-400/50" style={{ width: `${100 - reg - shadow}%` }} />
                  </span>
                  <span className="w-52 text-right text-text-muted">
                    {fmtR(c.gdpRubars ?? 0)} R · shadow {shadow}% · reg {reg}%
                  </span>
                </div>
              );
            })}
          </div>
          <p className="text-text-muted text-xs mt-2">
            Gold = registered institutions · dark red = modeled shadow/illegal (fog) · grey = legal
            unregistered residual (households, informal firms). Fog cities: no GDP, no decomposition invented.
          </p>
        </div>

        <div className="glass-panel p-6 overflow-x-auto">
          <h2 className="text-xl font-bold text-accent-gold">Shadow sectors by city lore (modeled, fog)</h2>
          <p className="text-text-muted text-sm mt-1">
            Ten shadow sectors per measured city, weighted by lore signals (government, factions,
            commodities, buildings, institutions) plus culture/stability/corruption, and
            integer-allocated to sum <b>exactly</b> to each city&apos;s modeled shadow GDP.
            True sizes are fog/GM-only. Fog cities list lore-signaled sectors only, sizes null:{" "}
            {fogCities.map((c) => `${c.city} (${c.shadowSectors.map((x) => x.sector).join(", ") || "none signaled"})`).join(" · ")}.
          </p>
          <div className="space-y-2 mt-3">
            {measuredCities.map((c) => (
              <div key={c.cityId} className="flex items-center gap-2 text-xs">
                <span className="w-36 shrink-0 truncate">{c.city}</span>
                <span className="flex-1 h-4 rounded overflow-hidden flex bg-black/10">
                  {c.shadowSectors.map((x, i) => (
                    <span key={x.sectorId} className="h-full"
                      title={`${x.sector}: ${x.shareOfShadowPctModeled}% of shadow (${fmtR(x.gdpRubarsModeled ?? 0)} R)${x.loreSignalPresent ? " · lore signal" : ""}`}
                      style={{
                        width: `${x.shareOfShadowPctModeled ?? 0}%`,
                        backgroundColor: ["#7f1d1d", "#92400e", "#713f12", "#581c87", "#831843",
                          "#164e63", "#365314", "#134e4a", "#7c2d12", "#1e3a5f"][i % 10],
                        opacity: x.loreSignalPresent ? 0.95 : 0.45,
                      }} />
                  ))}
                </span>
                <span className="w-64 text-right text-text-muted truncate">
                  top: {c.shadowSectors.slice(0, 2).map((x) => `${x.sector} ${x.shareOfShadowPctModeled}%`).join(" · ")}
                </span>
              </div>
            ))}
          </div>
          <p className="text-text-muted text-xs mt-2">
            Sectors: smuggling &amp; contraband · unreported informal trade · illicit nightlife &amp;
            gambling · organized crime &amp; extortion · corruption rents &amp; bribes · fraud &amp;
            financial crime · unlicensed labor &amp; housing · illicit resource extraction ·
            contraband production &amp; distribution · piracy &amp; maritime crime.
            Full city × sector table: <code>node scripts/sim-cli.mjs movement shadow</code>.
          </p>
        </div>

        <div className="glass-panel p-6 overflow-x-auto">
          <h2 className="text-xl font-bold text-accent-gold">Crime &amp; corruption — simulated, deterministic, fog-flagged</h2>
          <p className="text-text-muted text-sm mt-1">
            No dice: fixed-coefficient functions of shadow share, stability, culture and vibrancy —
            regeneration is byte-stable and every ripple below is auditable. Realm means (population-
            weighted, modeled): crime index {s.crimeIndexRealmMeanModeled}, corruption index{" "}
            {s.corruptionIndexRealmMeanModeled}. Reported-crime rates are modeled estimates; true
            victimization and all corruption indices are fog — bands/indices only, never canon.
          </p>
          <table className="w-full text-sm mt-3">
            <thead><tr className="text-left text-text-muted">
              <th>City</th><th>Crime idx</th><th>Reported /1k</th><th>Violent /1k</th>
              <th>Clearance</th><th>Police /1k</th><th>Incarc. /100k</th>
              <th>Victimization band (fog)</th><th>Corruption idx</th><th>Bribe %</th>
              <th>Leakage</th><th>Judicial indep.</th>
            </tr></thead>
            <tbody>{[...measuredCities]
              .sort((a, b) => (b.crime?.crimeIndexModeled ?? 0) - (a.crime?.crimeIndexModeled ?? 0))
              .map((c) => (
                <tr key={c.cityId} className="border-t border-white/10">
                  <td className="py-1">{c.city}</td>
                  <td>{c.crime?.crimeIndexModeled}</td>
                  <td>{c.crime?.reportedCrimePer1000ResidentsModeled}</td>
                  <td>{c.crime?.violentCrimePer1000Modeled}</td>
                  <td>{c.crime?.clearanceRatePctModeled}%</td>
                  <td>{c.crime?.policePer1000ResidentsModeled}</td>
                  <td>{c.crime?.incarcerationPer100kModeled}</td>
                  <td>{c.crime?.trueVictimizationPer1000BandFog.join("–")}/1k</td>
                  <td>{c.corruption?.corruptionIndexModeled}</td>
                  <td>{c.corruption?.bribeIncidencePctTransactionsModeled}%</td>
                  <td>{c.corruption?.procurementLeakagePctPublicRevenueModeled}% rev
                    ({fmtR(c.corruption?.procurementLeakageRubarsModeled ?? 0)} R)</td>
                  <td>{c.corruption?.judicialIndependenceIndexModeled}</td>
                </tr>
              ))}</tbody>
          </table>
          <p className="text-text-muted text-sm mt-2">
            Also modeled per city in export: property/organized/smuggling/fraud/contraband/corruption
            case rates, reporting rate, police integrity, regulatory capture, nepotism
            (<code>node scripts/sim-cli.mjs movement crime</code>). Procurement leakage is a transfer
            inside public revenue, never added to GDP. Fog cities: crime/corruption null, not invented.
          </p>
          <h3 className="font-bold mt-4">Deterministic ripples (maximal, no dice)</h3>
          <ul className="text-sm mt-2 space-y-1">
            {movement.methodology.ripples.map((r) => (
              <li key={`${r.from}-${r.to}`}><b>{r.from}</b> → {r.to}: <code>{r.coefficient}</code></li>
            ))}
          </ul>
          <p className="text-text-muted text-sm mt-2">{movement.methodology.determinism}</p>
        </div>

        <div className="glass-panel p-6 overflow-x-auto">
          <h2 className="text-xl font-bold text-accent-gold">Tourist origin → destination (modeled)</h2>
          <Bars rows={movement.touristFlows.slice(0, 12).map((f) => ({
            label: `${f.origin} → ${f.destination}`,
            value: f.tripsPerYearModeled,
            note: `${fmtN(f.tripsPerYearModeled)} trips/yr`,
          }))} />
          <table className="w-full text-sm mt-4">
            <thead><tr className="text-left text-text-muted">
              <th>Destination</th><th>Inbound</th><th>Outbound</th><th>In / resident</th>
              <th>Spend/trip</th><th>Visitor spend</th><th>Top purpose</th><th>Peak qtr</th>
            </tr></thead>
            <tbody>{[...measuredCities]
              .sort((a, b) => (b.tourism?.inboundTripsModeled ?? 0) - (a.tourism?.inboundTripsModeled ?? 0))
              .map((c) => {
                const purpose = Object.entries(c.tourism?.purposeMixPctModeled ?? {})
                  .sort((a, b) => b[1] - a[1])[0];
                const season = c.tourism?.seasonalityIndexModeled;
                const peak = season
                  ? ["Q1", "Q2", "Q3", "Q4"][ [season.q1Index, season.q2Index, season.q3Index, season.q4Index]
                      .indexOf(Math.max(season.q1Index, season.q2Index, season.q3Index, season.q4Index)) ]
                  : "—";
                return (
                  <tr key={c.cityId} className="border-t border-white/10">
                    <td className="py-1">{c.city}</td>
                    <td>{fmtN(c.tourism?.inboundTripsModeled)}</td>
                    <td>{fmtN(c.tourism?.outboundTripsModeled)}</td>
                    <td>{c.tourism?.inboundTripsPerResident}</td>
                    <td>{fmtN(c.tourism?.spendPerTripRubarsModeled)} R</td>
                    <td>{fmtR(c.tourism?.visitorSpendRubarsModeled ?? 0)} R</td>
                    <td>{purpose ? `${purpose[0]} ${purpose[1]}%` : "—"}</td>
                    <td>{peak}</td>
                  </tr>
                );
              })}</tbody>
          </table>
          <p className="text-text-muted text-sm mt-2">
            {movement.touristFlows.length} origin/destination flows incl. extra-realm; destination
            attractiveness anchored on registered tourist revenue (shrunk by institution count, so one
            stadium cannot dominate). Purpose mix is sector-derived and shrunk toward the realm mix —
            the registry is stadium-heavy, so sport shares run high until surveyed.
          </p>
        </div>

        <div className="glass-panel p-6 overflow-x-auto">
          <h2 className="text-xl font-bold text-accent-gold">Immigrant movement — gross, net, drivers (modeled)</h2>
          <div className="space-y-1 mt-3">
            {byNet.map((c) => {
              const net = c.migration?.netModeled ?? 0;
              return (
                <div key={c.cityId} className="flex items-center gap-2 text-xs">
                  <span className="w-36 shrink-0 truncate">{c.city}</span>
                  <span className="flex-1 flex h-3">
                    <span className="flex-1 flex justify-end">
                      {net < 0 && <span className="h-full bg-red-900/70 rounded-l"
                        style={{ width: `${(Math.abs(net) / maxNet) * 100}%` }} />}
                    </span>
                    <span className="w-px bg-black/30" />
                    <span className="flex-1">
                      {net > 0 && <span className="block h-full bg-accent-gold rounded-r"
                        style={{ width: `${(net / maxNet) * 100}%` }} />}
                    </span>
                  </span>
                  <span className="w-24 text-right text-text-muted">net {signed(net)}/yr</span>
                </div>
              );
            })}
          </div>
          <table className="w-full text-sm mt-4">
            <thead><tr className="text-left text-text-muted">
              <th>City</th><th>Gross in</th><th>Gross out</th><th>Net /1k</th><th>Churn /1k</th>
              <th>Top push driver</th><th>Pull idx</th><th>Inbound mix</th>
            </tr></thead>
            <tbody>{byNet.map((c) => (
              <tr key={c.cityId} className="border-t border-white/10">
                <td className="py-1">{c.city}</td>
                <td>{fmtN(c.migration?.grossInModeled)}</td>
                <td>{fmtN(c.migration?.grossOutModeled)}</td>
                <td>{c.migration?.netPer1000ResidentsModeled}</td>
                <td>{c.migration?.grossChurnPer1000Modeled}</td>
                <td>{c.migration?.topPushDriver}</td>
                <td>{c.migration?.pullIndex}</td>
                <td>{Object.entries(c.migration?.inboundCompositionPctModeled ?? {})
                  .map(([k, v]) => `${k} ${v}%`).join(" · ")}</td>
              </tr>
            ))}</tbody>
          </table>
          <p className="text-text-muted text-sm mt-2">
            Top gross corridors: {movement.migrationFlows.slice(0, 5)
              .map((f) => `${f.origin} → ${f.destination} ${fmtN(f.grossMigrantsPerYearModeled)}`).join(" · ")}.
            Push = stability, vibrancy, shrunk wage, recorded displacement; pull = wage, vibrancy,
            openness, stability, leisure. Recorded displacement patterns (magnitudes fog) are listed below.
          </p>
        </div>

        <div className="glass-panel p-6 overflow-x-auto">
          <h2 className="text-xl font-bold text-accent-gold">Where citizens work — residence × work city (modeled)</h2>
          <p className="text-text-muted text-sm mt-1">
            Workers by residence (rows) and work city (columns). Diagonal = work at home city
            (self-containment {Math.min(...measuredCities.map((c) => c.work?.selfContainmentPctModeled ?? 0))}–
            {Math.max(...measuredCities.map((c) => c.work?.selfContainmentPctModeled ?? 0))}%).
            Cascadia runs the largest net out-commute — its railway/bedroom-community pattern is recorded,
            the magnitude modeled.
          </p>
          <table className="text-[10px] mt-3 border-collapse">
            <thead><tr>
              <th className="text-left pr-1">residence ↓ \ work →</th>
              {measuredCities.map((c) => (
                <th key={c.cityId} className="px-1 font-normal text-text-muted" title={c.city}>
                  {c.city.split(" ").map((w) => w[0]).join("")}
                </th>
              ))}
              <th className="px-1 text-left">self %</th><th className="px-1 text-left">net commute</th>
            </tr></thead>
            <tbody>{measuredCities.map((a) => (
              <tr key={a.cityId}>
                <td className="pr-1 whitespace-nowrap">{a.city}</td>
                {measuredCities.map((b) => {
                  const v = commute.get(`${a.cityId}|${b.cityId}`) ?? 0;
                  const diag = a.cityId === b.cityId;
                  return (
                    <td key={b.cityId} className="px-1 text-right"
                      title={`${a.city} → ${b.city}: ${fmtN(v)} workers`}
                      style={diag
                        ? { backgroundColor: "rgba(16,124,124,0.35)", fontWeight: 700 }
                        : { backgroundColor: `rgba(184,134,11,${Math.min(0.8, v / maxOffDiag)})` }}>
                      {diag ? `${Math.round(v / 1000)}k` : v >= 100 ? v : v > 0 ? "·" : ""}
                    </td>
                  );
                })}
                <td className="px-1">{a.work?.selfContainmentPctModeled}%</td>
                <td className="px-1">{signed(a.work?.netCommutersModeled ?? 0)}</td>
              </tr>
            ))}</tbody>
          </table>
          <p className="text-text-muted text-xs mt-2">
            Daytime population (residents − out-commuters + in-commuters + visitors present − residents
            traveling) ranges {Math.min(...measuredCities.map((c) => c.work?.daytimeToResidentRatioModeled ?? 0))}–
            {Math.max(...measuredCities.map((c) => c.work?.daytimeToResidentRatioModeled ?? 0))}× resident
            population. Registered jobs cover under 1% of modeled daytime workers in most cities —
            the rest is the unregistered residual economy.
          </p>
        </div>

        <div className="glass-panel p-6 overflow-x-auto">
          <h2 className="text-xl font-bold text-accent-gold">Corridors — trade + people (modeled)</h2>
          <table className="w-full text-sm mt-3">
            <thead><tr className="text-left text-text-muted">
              <th>Corridor</th><th>Class</th><th>People flow/yr</th><th>Tourists</th>
              <th>Migrants (gross)</th><th>Commuters</th><th>Trade value</th><th>Goods</th>
            </tr></thead>
            <tbody>{movement.corridors.filter((c) => c.visibility === "reported").slice(0, 12).map((c) => (
              <tr key={c.id} className="border-t border-white/10">
                <td className="py-1">{c.cityA} ↔ {c.cityB}</td><td>{c.corridorClass}</td>
                <td>{fmtN(c.combinedPeopleFlowModeled)}</td>
                <td>{fmtN(c.touristTripsBothWaysModeled)}</td>
                <td>{fmtN(c.grossMigrantsBothWaysModeled)}</td>
                <td>{fmtN(c.commutersBothWaysModeled)}</td>
                <td>{c.tradeValueRubarsModeled ? `${fmtR(c.tradeValueRubarsModeled)} R` : "—"}</td>
                <td className="text-text-muted">{c.tradeGoods ?? "no modeled trade route"}</td>
              </tr>
            ))}</tbody>
          </table>
          <p className="text-text-muted text-sm mt-2">
            {s.counts.quantifiedCorridors} quantified corridors of {s.counts.corridors} city pairs;
            the rest touch a fog city and stay unquantified. Route geometry and mode split are unknown
            until world data lands — recorded transport nodes:{" "}
            {movement.locationLayers.transportNodes.filter((t) => t.status === "standing")
              .map((t) => `${t.name} (${t.city}, ${t.confidence})`).join(" · ")}.
          </p>
        </div>

        <div className="glass-panel p-6 overflow-x-auto">
          <h2 className="text-xl font-bold text-accent-gold">Location layers — density proxy &amp; districts</h2>
          <p className="text-text-muted text-sm mt-1">
            True density needs city areas (pending BlueMap), so this is a located-activity proxy:
            log population + registered job intensity. District existence is recorded/inferred;
            population allocation across districts is modeled; polygons stay null.
          </p>
          <Bars rows={[...measuredCities]
            .sort((a, b) => (b.densityProxy?.densityIndexModeled ?? 0) - (a.densityProxy?.densityIndexModeled ?? 0))
            .map((c) => ({
              label: c.city, value: c.densityProxy?.densityIndexModeled ?? 0,
              note: `idx ${c.densityProxy?.densityIndexModeled} · pop ${fmtN(c.populationMid)}`,
            }))} />
          <ul className="text-sm mt-4 space-y-1">
            {movement.locationLayers.districts.filter((d) => d.populationModeled != null).map((d) => (
              <li key={`${d.cityId}-${d.district}`}>
                <b>{d.city} — {d.district}</b> ({d.existenceConfidence}):{" "}
                {fmtN(d.populationModeled)} residents modeled ({d.populationSharePctModeled}%),{" "}
                activity {d.activitySharePctModeled}%. <span className="text-text-muted">{d.note}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="glass-panel p-6">
          <h2 className="text-xl font-bold text-accent-gold">Institution locations &amp; recorded movement signals</h2>
          <p className="text-text-muted text-sm mt-1">
            {movement.locationLayers.institutionLocations.length} located institutions
            ({movement.summary.confidenceCounts.recorded ?? 0} recorded rows across all layers,
            {" "}{movement.summary.confidenceCounts.inferred ?? 0} inferred,
            {" "}{movement.summary.confidenceCounts.modeled ?? 0} modeled).
            City is recorded/inferred; district and coordinates await the world scan.
          </p>
          <ul className="text-sm mt-3 space-y-1">
            {instByCity.map(({ city, rows }) => (
              <li key={city}><b>{city}</b> ({rows.length}):{" "}
                {rows.slice(0, 6).map((i) => `${i.name} [${i.sector}, ${i.employmentRegistered} jobs]`).join(" · ")}
                {rows.length > 6 ? ` · +${rows.length - 6} more in export` : ""}</li>
            ))}
          </ul>
          <h3 className="font-bold mt-4">Recorded displacement / movement patterns (magnitudes fog)</h3>
          <ul className="text-sm mt-2 space-y-1">
            {movement.displacementSignals.map((d) => (
              <li key={`${d.cityId}-${d.pattern}`}>
                <b>{d.name}</b> ({d.city}, {d.confidence}): {d.note}
              </li>
            ))}
          </ul>
          <p className="text-text-muted text-sm mt-4">
            Method: {movement.methodology.gravityModel} {movement.methodology.gdpClosure}{" "}
            Limits: {movement.methodology.limitations.join(" ")} {movement.methodology.overridePath}
          </p>
        </div>
      </div>
    </div>
  );
}
