"use client";

/** Story-like simple guide (CJ guide phase): narrative city management.
 * Static content from lib/guide/guidebooks.ts — no fetches, free-tier. */
import Link from "next/link";
import { STORY_GUIDE, GUIDEBOOKS } from "@/lib/guide/guidebooks";

export default function StoryGuidePage() {
  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="glass-panel p-6">
          <h1 className="text-3xl font-bold text-accent-gold">{STORY_GUIDE.title}</h1>
          <p className="text-text-muted mt-2">{STORY_GUIDE.intro}</p>
          <p className="text-text-muted mt-2 text-sm">
            Prefer the manual? <Link href="/guide" className="underline hover:text-accent-gold">GM Guide</Link> ·{" "}
            <Link href="/guide/actions" className="underline hover:text-accent-gold">Confirmed actions &amp; consequences</Link> ·{" "}
            <Link href="/play" className="underline hover:text-accent-gold">Prompt shell</Link>
          </p>
          <nav aria-label="Chapters" className="mt-3 flex flex-wrap gap-2">
            {STORY_GUIDE.chapters.map((c, i) => (
              <a key={c.title} href={`#chapter-${i + 1}`} className="btn btn-secondary text-xs px-3 py-1">{i + 1}</a>
            ))}
          </nav>
        </div>

        {STORY_GUIDE.chapters.map((chapter, i) => (
          <section key={chapter.title} id={`chapter-${i + 1}`} className="glass-panel p-6">
            <h2 className="text-xl font-bold text-accent-gold">{chapter.title}</h2>
            {chapter.paragraphs.map((p) => (
              <p key={p.slice(0, 40)} className="text-text-muted mt-3 leading-relaxed">{p}</p>
            ))}
            <div className="mt-4 border border-black/10 rounded p-3">
              <p className="text-sm font-bold">Try it in the prompt shell:</p>
              <ul className="mt-1 space-y-1">
                {chapter.tryIt.map((t) => <li key={t} className="text-sm italic">{t}</li>)}
              </ul>
              <p className="text-sm font-bold mt-3">Detailed examples — what actually happens:</p>
              <ul className="mt-1 space-y-2">
                {chapter.detailedExamples.map((ex) => (
                  <li key={ex.prompt} className="text-sm">
                    <span className="italic">{ex.prompt}</span>
                    <span className="text-text-muted"> — {ex.happens}</span>
                  </li>
                ))}
              </ul>
              {chapter.guidebook ? (
                <p className="text-xs text-text-muted mt-2">
                  Go deeper:{" "}
                  <Link href={`/guide/books/${chapter.guidebook}`} className="underline hover:text-accent-gold">
                    {GUIDEBOOKS.find((g) => g.slug === chapter.guidebook)?.title ?? "Guidebook"}
                  </Link>
                </p>
              ) : null}
            </div>
          </section>
        ))}

        <section className="glass-panel p-6">
          <h2 className="text-xl font-bold text-accent-gold">The specialized guidebooks</h2>
          <div className="grid gap-3 sm:grid-cols-2 mt-3">
            {GUIDEBOOKS.map((g) => (
              <Link key={g.slug} href={`/guide/books/${g.slug}`} className="border border-black/10 rounded p-3 block hover:border-accent-gold">
                <p className="font-bold text-sm">{g.title}</p>
                <p className="text-xs text-text-muted mt-1">{g.blurb}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
