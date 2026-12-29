"use client";

/** Confirmed-actions registry browser (CJ guide phase): search/filter,
 * numeric+qualitative consequences, exact data fields, CSV/JSON export.
 * Static JSON import, client-side only — free-tier. */
import { useMemo, useState } from "react";
import Link from "next/link";
import registry from "@/lib/guide/actions-registry.json";

type Action = (typeof registry.actions)[number];

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}
const csvCell = (v: unknown) => {
  const s = v == null ? "" : Array.isArray(v) ? v.join("; ") : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
function toCsv(rows: Action[]) {
  const cols = ["id", "name", "category", "guidebook", "status", "visibility", "effort", "example",
    "numericConsequences", "qualitativeConsequences", "dataFieldsThatCanChange", "resolution", "feedRule"] as const;
  return [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\n") + "\n";
}

export default function ActionsRegistry() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const categories = useMemo(() => [...new Set(registry.actions.map((a) => a.category))], []);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return registry.actions.filter((a) => {
      if (category !== "All" && a.category !== category) return false;
      if (!q) return true;
      return [a.name, a.category, a.how, a.example, a.visibility,
        ...a.numericConsequences, ...a.qualitativeConsequences, ...a.dataFieldsThatCanChange]
        .join(" ").toLowerCase().includes(q);
    });
  }, [query, category]);

  return (
    <div className="space-y-4">
      <section className="glass-panel p-6">
        <h1 className="text-3xl font-bold text-accent-gold">Confirmed actions &amp; consequences</h1>
        <p className="text-text-muted mt-2">{registry.note}</p>
        <p className="text-text-muted mt-2 text-sm">
          {registry.count} confirmed actions · machine-readable at{" "}
          <code>lib/guide/actions-registry.json</code> · CLI{" "}
          <code>node scripts/sim-cli.mjs actions registry</code> · export below.
        </p>
        <div className="mt-4 space-y-3">
          <input className="form-input w-full" type="search" value={query}
            onChange={(e) => setQuery(e.target.value)} aria-label="Search confirmed actions"
            placeholder="Search actions, consequences, data fields… (try “debt”, “secret”, “tourist”)" />
          <div className="flex flex-wrap gap-2">
            {["All", ...categories].map((c) => (
              <button key={c} type="button" onClick={() => setCategory(c)} aria-pressed={category === c}
                className={`btn text-sm px-3 py-1 ${category === c ? "" : "btn-secondary"}`}>{c}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <p className="text-text-muted text-sm mr-2">{filtered.length} of {registry.count} actions</p>
            <button type="button" className="btn btn-secondary text-xs px-3 py-1"
              onClick={() => download("cowboy-city-actions-registry.json", JSON.stringify({ ...registry, actions: filtered }, null, 1), "application/json")}>
              Export JSON
            </button>
            <button type="button" className="btn btn-secondary text-xs px-3 py-1"
              onClick={() => download("cowboy-city-actions-registry.csv", toCsv(filtered), "text/csv")}>
              Export CSV
            </button>
          </div>
        </div>
      </section>

      <section className="glass-panel p-6">
        <h2 className="text-xl font-bold text-accent-gold">Adding a new action</h2>
        <ol className="text-text-muted mt-2 space-y-1 list-decimal pl-5">
          <li><strong>Propose:</strong> {registry.process.propose}</li>
          <li><strong>Verify:</strong> {registry.process.verify}</li>
          <li><strong>Publish:</strong> {registry.process.publish}</li>
          <li><strong>Add:</strong> {registry.process.add}</li>
        </ol>
        <p className="text-text-muted text-sm mt-2">
          Fairness is paramount: nothing brainstormed goes public as confirmed until verified.
          Until then it stays proposed/private — you can still attempt it in the{" "}
          <Link href="/play" className="underline hover:text-accent-gold">prompt shell</Link>;
          the GM prices unlisted actions the same way.
        </p>
      </section>

      {filtered.map((a) => (
        <article key={a.id} className="glass-panel p-5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="text-lg font-bold">{a.name}</h3>
            <span className="text-xs uppercase tracking-wide text-accent-gold">{a.category}</span>
            <span className="text-xs text-text-muted">{a.status} · {a.visibility} · {a.effort}</span>
            {a.guidebook ? (
              <Link href={`/guide/books/${a.guidebook}`} className="text-xs underline hover:text-accent-gold">guidebook</Link>
            ) : null}
          </div>
          <p className="text-text-muted mt-2">{a.how}</p>
          <p className="mt-2 text-sm italic">Prompt: {a.example}</p>
          <p className="text-sm mt-2"><strong className="text-accent-gold">Numeric consequences:</strong></p>
          <ul className="text-text-muted text-sm list-disc pl-5">
            {a.numericConsequences.map((n) => <li key={n}>{n}</li>)}
          </ul>
          <p className="text-sm mt-2"><strong className="text-accent-gold">Qualitative consequences:</strong></p>
          <ul className="text-text-muted text-sm list-disc pl-5">
            {a.qualitativeConsequences.map((n) => <li key={n}>{n}</li>)}
          </ul>
          <p className="text-text-muted text-sm mt-2">
            <strong className="text-accent-gold">Data that can change:</strong> {a.dataFieldsThatCanChange.join("; ")}
          </p>
          <p className="text-text-muted text-xs mt-2">{a.resolution} {a.feedRule}</p>
        </article>
      ))}
      {filtered.length === 0 && (
        <section className="glass-panel p-6">
          <p className="text-text-muted">No confirmed action matches — that does not mean it cannot be attempted. Describe it in the prompt shell; if it verifies fair and goes public, it joins this registry.</p>
        </section>
      )}
    </div>
  );
}
