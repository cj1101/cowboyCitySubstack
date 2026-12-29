"use client";

/** Guidebooks index (CJ guide phase). Static, free-tier. */
import Link from "next/link";
import { GUIDEBOOKS } from "@/lib/guide/guidebooks";

export default function GuidebooksPage() {
  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="glass-panel p-6">
          <h1 className="text-3xl font-bold text-accent-gold">Guidebooks</h1>
          <p className="text-text-muted mt-2">
            Specialized depth for every domain. Start with the{" "}
            <Link href="/guide/story" className="underline hover:text-accent-gold">immersive manual</Link>,
            then open the book for the decision in front of you. Every action named here is in the{" "}
            <Link href="/guide/actions" className="underline hover:text-accent-gold">confirmed-actions registry</Link>{" "}
            with numeric + qualitative consequences and the exact data fields that can change.
            Decisions are not limited to these books.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {GUIDEBOOKS.map((g) => (
            <Link key={g.slug} href={`/guide/books/${g.slug}`} className="glass-panel p-5 block hover:border-accent-gold">
              <h2 className="text-lg font-bold text-accent-gold">{g.title}</h2>
              <p className="text-text-muted text-sm mt-1">{g.blurb}</p>
              <p className="text-xs text-text-muted mt-2">{g.categories.join(" · ")}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
