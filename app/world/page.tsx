/**
 * /world — world & city state, 2D stat map (sim build Phase D).
 * Static server component over lib/world/world-state.json (regenerated
 * by scripts/refresh-world-state.mjs): zero Firestore reads, zero
 * fetches. Simplified overlay first (headline stats per city), maximal
 * stats in expandable <details> — no JS needed to read everything.
 * Fog of war: every stat is labeled public / reported / private / fog
 * with source + confidence; unknown is shown as unknown, never filled.
 * Client JS is only the three islands in components/world/WorldIslands.
 */
import Link from "next/link";
import world from "@/lib/world/world-state.json";
import { BlueMapEmbed, CompareCities, ExportPanel, type SlimCity } from "@/components/world/WorldIslands";
import { buildingCountsByCity, buildingOverlay } from "@/lib/world/buildings";

const fmt = (n: number | null) =>
  n == null ? "unknown" : n >= 1e9 ? `${(n / 1e9).toFixed(2)}B Rubars` : `${Math.round(n / 1e6)}M Rubars`;
const show = (v: unknown): string =>
  v == null ? "unknown" : Array.isArray(v) ? v.map(show).join(" – ") : typeof v === "object" ? JSON.stringify(v) : String(v);

export default function WorldPage() {
  const slim: SlimCity[] = world.cities.map((c) => ({
    id: c.id, name: c.name, gdpRubars: c.simple.gdpRubars, team: c.simple.team,
    titles: c.simple.titles, stability: c.simple.stability,
    creditRating: c.simple.creditRating, vibrancy: c.simple.vibrancy,
  }));
  const maxGdp = Math.max(...world.cities.map((c) => c.simple.gdpRubars ?? 0));
  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="glass-panel p-6">
          <h1 className="text-3xl font-bold text-accent-gold">World &amp; Cities — SY{world.syNow}</h1>
          <p className="text-text-muted mt-2">
            The living stat map. Known realm GDP ≈ {fmt(world.realmGdpRubarsKnown)} (snapshot
            ~SY{world.gdpAsOfSY}, pre-collapse; Nether City, Mos Eisley and H-Town are blank in
            the source and stay unknown — fog, not zero). Actions are unlimited, the sandbox is
            endless, unassigned cities are static NPCs until a ruler claims them, and tech is
            realm-wide: {world.tech.level}. Act in the <Link href="/play" className="underline hover:text-accent-gold">prompt shell</Link>;
            rules in the <Link href="/guide" className="underline hover:text-accent-gold">GM guide</Link>;
            pins and borders on the <Link href="/maps" className="underline hover:text-accent-gold">Realm Map</Link>.
          </p>
          <p className="text-text-muted mt-2 text-sm">
            Fog of war: <strong>reported</strong> is what the realm believes, <strong>private</strong> exacts
            belong to the owner + GM, <strong>fog</strong> is genuinely unknown until espionage or paid
            research verifies it. Modeled figures say so and name their formula.
          </p>
        </div>

        <section className="glass-panel p-6" aria-label="2D stat map">
          <h2 className="text-xl font-bold text-accent-gold">2D stat map — GDP at a glance</h2>
          <div className="mt-3 space-y-1">
            {world.cities.map((c) => (
              <div key={c.id} className="flex items-center gap-3 text-sm">
                <span className="w-44 shrink-0 truncate">{c.name}</span>
                {c.simple.gdpRubars ? (
                  <>
                    <span className="h-3 bg-accent-gold/70 rounded-sm" style={{ width: `${Math.max(1, (c.simple.gdpRubars / maxGdp) * 55)}%` }} />
                    <span className="text-text-muted">{fmt(c.simple.gdpRubars)}</span>
                  </>
                ) : <span className="text-text-muted italic">GDP unknown (fog)</span>}
              </div>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-label="City cards">
          {world.cities.map((c) => (
            <article key={c.id} className="glass-panel p-5">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <h3 className="text-lg font-bold">{c.name}</h3>
                <span className="text-xs uppercase tracking-wide text-text-muted">
                  {c.control} · NPC-static until claimed
                </span>
              </div>
              <p className="text-text-muted text-sm mt-1">{c.region}</p>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 mt-3 text-sm">
                <dt className="text-text-muted">GDP (reported)</dt><dd className="font-bold text-accent-gold">{fmt(c.simple.gdpRubars)}</dd>
                <dt className="text-text-muted">RFL team (mirrored)</dt><dd>{c.simple.team ?? "unrecorded"} · {c.simple.titles} titles</dd>
                <dt className="text-text-muted">Stability</dt><dd>{c.simple.stability}</dd>
                <dt className="text-text-muted">Credit (modeled)</dt><dd>{c.simple.creditRating ?? "unknown"}</dd>
                <dt className="text-text-muted">Vibrancy</dt><dd>{c.simple.vibrancy}/100</dd>
              </dl>
              <details className="mt-3">
                <summary className="cursor-pointer text-sm text-accent-gold">All stats (maximal, with visibility + source)</summary>
                <table className="w-full text-xs mt-2">
                  <tbody>
                    {Object.entries(c.stats).map(([name, s]) => (
                      <tr key={name} className="align-top">
                        <td className="text-text-muted pr-2 py-0.5">{name}</td>
                        <td className="pr-2 py-0.5">{show(s.value)}</td>
                        <td className="text-text-muted py-0.5">{s.visibility} · {s.confidence} · {s.source}{"note" in s && s.note ? ` — ${s.note}` : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </article>
          ))}
        </section>

        <section className="glass-panel p-6">
          <h2 className="text-xl font-bold text-accent-gold">Compare cities</h2>
          <div className="mt-3"><CompareCities cities={slim} compatibility={world.compatibility} /></div>
          <p className="text-text-muted text-sm mt-2">
            Culture compatibility is modeled from trait vectors (grind, communal, tradition,
            openness, militarism, leisure) — personality fit between peoples, not an alliance
            prediction. Diplomacy still decides.
          </p>
        </section>

        <section className="glass-panel p-6">
          <h2 className="text-xl font-bold text-accent-gold">Villager chatter (sample)</h2>
          <p className="text-text-muted text-sm mt-1">
            Ambient color from public state only, batch-generated — never canon, never secrets,
            never invented results.
          </p>
          <ul className="mt-3 space-y-1 text-sm text-text-muted">
            {world.chatter.filter((_, i) => i % 4 === 0).map((line) => (
              <li key={line.cityId + line.text}>“{line.text}”</li>
            ))}
          </ul>
        </section>

        <section className="glass-panel p-6" aria-label="Building registry">
          <h2 className="text-xl font-bold text-accent-gold">Building registry</h2>
          <p className="text-text-muted text-sm mt-1">
            {buildingOverlay().pins.length} lore-seeded buildings ({buildingOverlay().pins.filter((p) => p.coordinates).length} with
            recorded coordinates — the rest wait for a world snapshot, never invented) across{" "}
            {buildingCountsByCity().length} cities; border polygons pending BlueMap. Browse,
            filter and export in the{" "}
            <Link href="/buildings" className="underline hover:text-accent-gold">Building Registry</Link> —
            when coordinates land, these pins become the interactive map overlay.
          </p>
          <p className="text-text-muted text-sm mt-2">
            {buildingCountsByCity().map((c) => `${c.city} ${c.total}`).join(" · ")}
          </p>
        </section>

        <section className="glass-panel p-6">
          <h2 className="text-xl font-bold text-accent-gold">3D world (BlueMap)</h2>
          <div className="mt-2"><BlueMapEmbed /></div>
        </section>

        <section className="glass-panel p-6">
          <h2 className="text-xl font-bold text-accent-gold">Export the realm</h2>
          <div className="mt-2"><ExportPanel /></div>
        </section>
      </div>
    </div>
  );
}
