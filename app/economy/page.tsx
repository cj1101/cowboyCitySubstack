/** /economy — institutions, production, trade, history, backtest.
 * Static server page over lib/world/{economy,history,backtest}.json.
 * Modeled seed data, confidence-flagged; exports via sim CLI. */
import Link from "next/link";
import { economy, history, backtest, fmtR } from "@/lib/world/economy";

export default function EconomyPage() {
  const inst = [...economy.institutions].sort((a, b) => b.revenueRubarsPerYearMid - a.revenueRubarsPerYearMid);
  const tourist = economy.institutions.reduce((s, i) => s + i.touristRevenueRubars, 0);
  const local = economy.institutions.reduce((s, i) => s + i.localRevenueRubars, 0);
  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="glass-panel p-6">
          <h1 className="text-3xl font-bold text-accent-gold">Economy &amp; Trade</h1>
          <p className="text-text-muted mt-2">
            Every registered institution&apos;s revenue — boat shop to tech giant — split tourist vs
            local ({fmtR(tourist)} tourist / {fmtR(local)} local Rubars/yr across {inst.length} institutions),
            with costs, surplus and employment. Production workflows, trade routes and material
            flows below. {economy.note}
          </p>
          <p className="text-text-muted mt-2 text-sm">
            Canonical history store: {history.observations.length} timestamped (SY) observations,
            append-only. Backtest SY351–415: replayed {backtest.feedReplayed} feed posts +{" "}
            {backtest.eventsReplayed} timeline events; predicted success{" "}
            {Math.round(backtest.predictedSuccessRateOverall * 100)}% vs recorded 100%
            (survivorship bias — calibration decisions are CJ&apos;s, parameters are proposals only).
            Full data: <code>node scripts/sim-cli.mjs export institutions|trade-routes|material-flows|workflows|history|backtest</code>.
            Movement: <Link href="/movement" className="underline">Tourists, migrants, commuters, shadow GDP</Link> · Buildings: <Link href="/buildings" className="underline">Registry</Link> · Cities:{" "}
            <Link href="/world" className="underline">World</Link>
          </p>
        </div>

        <div className="glass-panel p-6 overflow-x-auto">
          <h2 className="text-xl font-bold text-accent-gold">Institutions by revenue</h2>
          <table className="w-full text-sm mt-3">
            <thead><tr className="text-left text-text-muted"><th>Name</th><th>City</th><th>Sector</th><th>Revenue/yr</th><th>Tourist %</th><th>Surplus</th><th>Jobs</th><th>Conf.</th></tr></thead>
            <tbody>{inst.slice(0, 40).map((i) => (
              <tr key={i.id} className="border-t border-white/10">
                <td className="py-1">{i.name}</td><td>{i.city}</td><td>{i.sector}</td>
                <td>{fmtR(i.revenueRubarsPerYearMid)} R</td><td>{i.touristRevenuePct}%</td>
                <td>{fmtR(i.surplusRubars)} R</td><td>{i.employment}</td><td>{i.confidence}</td>
              </tr>))}</tbody>
          </table>
          <p className="text-text-muted text-sm mt-2">Top 40 of {inst.length}; full registry in export.</p>
        </div>

        <div className="glass-panel p-6 overflow-x-auto">
          <h2 className="text-xl font-bold text-accent-gold">GDP reconciliation (SY{economy.gdpAsOfSY})</h2>
          <table className="w-full text-sm mt-3">
            <thead><tr className="text-left text-text-muted"><th>City</th><th>GDP</th><th>Registered revenue</th><th>Coverage</th></tr></thead>
            <tbody>{economy.residuals.map((r) => (
              <tr key={r.cityId} className="border-t border-white/10">
                <td className="py-1">{r.city}</td><td>{fmtR(r.gdpRubarsSY395)} R</td>
                <td>{fmtR(r.registeredInstitutionRevenueMid)} R</td><td>{r.registeredSharePct}%</td>
              </tr>))}</tbody>
          </table>
          <p className="text-text-muted text-sm mt-2">Residual is households and unregistered firms — coverage grows as the world scan registers more institutions.</p>
        </div>

        <div className="glass-panel p-6 overflow-x-auto">
          <h2 className="text-xl font-bold text-accent-gold">Labor · Housing · Public finance · External trade</h2>
          <p className="text-text-muted text-sm mt-1">Confidence: recorded = named in lore · inferred = implied · low = modeled seed. Nothing modeled is canon.</p>
          <table className="w-full text-sm mt-3">
            <thead><tr className="text-left text-text-muted"><th>City</th><th>Jobs</th><th>Avg wage</th><th>Homes/capacity</th><th>Revenue</th><th>Debt/GDP</th><th>Credit</th><th>Exports</th><th>Imports</th></tr></thead>
            <tbody>{economy.cities.filter((c) => c.gdpRubars).map((c) => (
              <tr key={c.cityId} className="border-t border-white/10">
                <td className="py-1">{c.city}</td><td>{c.labor.registeredJobs}</td>
                <td>{c.labor.avgWageRubars ? `${fmtR(c.labor.avgWageRubars)} R` : "—"}</td>
                <td>{c.housing.registeredHomes}/{c.housing.registeredCapacity}</td>
                <td>{c.publicFinance.annualRevenueMidRubars ? `${fmtR(c.publicFinance.annualRevenueMidRubars)} R` : "—"}</td>
                <td>{c.publicFinance.debtToGdpPct ?? "—"}%</td><td>{c.publicFinance.creditRating ?? "—"}</td>
                <td>{fmtR(c.externalTrade.exportsModeledRubars)} R</td><td>{fmtR(c.externalTrade.importsModeledRubars)} R</td>
              </tr>))}</tbody>
          </table>
        </div>

        <div className="glass-panel p-6">
          <h2 className="text-xl font-bold text-accent-gold">Production workflows</h2>
          <ul className="text-sm mt-3 space-y-2">{economy.workflows.map((w) => (
            <li key={w.id}><b>{w.name}</b> ({w.institutionCount} institutions): {w.inputs.join(" + ")} → {w.outputs.join(", ")}</li>))}
          </ul>
        </div>

        <div className="glass-panel p-6 overflow-x-auto">
          <h2 className="text-xl font-bold text-accent-gold">Trade routes (modeled)</h2>
          <table className="w-full text-sm mt-3">
            <thead><tr className="text-left text-text-muted"><th>Route</th><th>Goods</th><th>Value/yr</th></tr></thead>
            <tbody>{[...economy.tradeRoutes].sort((a, b) => b.annualValueRubarsModeled - a.annualValueRubarsModeled).slice(0, 15).map((r) => (
              <tr key={r.id} className="border-t border-white/10">
                <td className="py-1">{r.origin} ↔ {r.destination}</td><td>{r.goods}</td><td>{fmtR(r.annualValueRubarsModeled)} R</td>
              </tr>))}</tbody>
          </table>
          <p className="text-text-muted text-sm mt-2">{economy.tradeRoutes.length} routes, {economy.materialFlows.length} directional flows; gravity-modeled, low confidence until surveyed.</p>
        </div>
      </div>
    </div>
  );
}
