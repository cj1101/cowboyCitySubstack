"use client";

/** One specialized guidebook (CJ guide phase). Static content; registry
 * actions for its categories listed with consequences. Free-tier. */
import Link from "next/link";
import { useParams } from "next/navigation";
import { GUIDEBOOKS, guidebookBySlug } from "@/lib/guide/guidebooks";
import registry from "@/lib/guide/actions-registry.json";

export default function GuidebookPage() {
  const params = useParams();
  const slug = String(params?.slug ?? "");
  const book = guidebookBySlug(slug);
  if (!book) {
    return (
      <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
        <div className="max-w-3xl mx-auto glass-panel p-6">
          <h1 className="text-2xl font-bold text-accent-gold">No such guidebook</h1>
          <p className="text-text-muted mt-2">
            <Link href="/guide/books" className="underline hover:text-accent-gold">All guidebooks</Link>
          </p>
        </div>
      </div>
    );
  }
  const actions = registry.actions.filter((a) => a.guidebook === book.slug);
  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="glass-panel p-6">
          <h1 className="text-3xl font-bold text-accent-gold">{book.title}</h1>
          <p className="text-text-muted mt-2">{book.blurb}</p>
          <p className="text-text-muted mt-2 text-sm">
            <Link href="/guide/books" className="underline hover:text-accent-gold">All guidebooks</Link> ·{" "}
            <Link href="/guide/story" className="underline hover:text-accent-gold">Immersive manual</Link> ·{" "}
            <Link href="/guide/actions" className="underline hover:text-accent-gold">Confirmed actions</Link> ·{" "}
            <Link href="/play" className="underline hover:text-accent-gold">Prompt shell</Link>
          </p>
          <nav aria-label="Other guidebooks" className="mt-3 flex flex-wrap gap-2">
            {GUIDEBOOKS.filter((g) => g.slug !== book.slug).map((g) => (
              <Link key={g.slug} href={`/guide/books/${g.slug}`} className="btn btn-secondary text-xs px-3 py-1">{g.title}</Link>
            ))}
          </nav>
        </div>

        {book.sections.map((section) => (
          <section key={section.title} className="glass-panel p-6">
            <h2 className="text-xl font-bold text-accent-gold">{section.title}</h2>
            {section.body.map((p) => (
              <p key={p.slice(0, 40)} className="text-text-muted mt-2 leading-relaxed">{p}</p>
            ))}
          </section>
        ))}

        <section className="glass-panel p-6">
          <h2 className="text-xl font-bold text-accent-gold">Watch out</h2>
          <ul className="text-text-muted mt-2 space-y-1 list-disc pl-5">
            {book.watchOuts.map((w) => <li key={w}>{w}</li>)}
          </ul>
        </section>

        <section className="glass-panel p-6">
          <h2 className="text-xl font-bold text-accent-gold">Confirmed actions in this book ({actions.length})</h2>
          <p className="text-text-muted text-sm mt-1">
            Numeric bands are planning magnitudes; the GM adjudicates exact values from state,
            preparation, and decisions. Full detail, data fields, and export in the registry.
          </p>
          <div className="mt-3 space-y-3">
            {actions.map((a) => (
              <article key={a.id} className="border border-black/10 rounded p-3">
                <p className="font-bold text-sm">{a.name}{" "}
                  <span className="text-xs text-text-muted">{a.category} · {a.visibility} · {a.effort}</span></p>
                <p className="text-sm italic mt-1">{a.example}</p>
                <p className="text-xs text-text-muted mt-1"><strong>Numeric:</strong> {a.numericConsequences.join(" ")}</p>
                <p className="text-xs text-text-muted mt-1"><strong>Qualitative:</strong> {a.qualitativeConsequences[0]}</p>
                <p className="text-xs text-text-muted mt-1"><strong>Data that can change:</strong> {a.dataFieldsThatCanChange.join("; ")}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
