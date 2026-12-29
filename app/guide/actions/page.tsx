"use client";

/** Confirmed-actions registry page (CJ guide phase). Static, free-tier. */
import Link from "next/link";
import ActionsRegistry from "@/components/guide/ActionsRegistry";

export default function ActionsRegistryPage() {
  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-4">
        <p className="text-text-muted text-sm">
          <Link href="/guide/story" className="underline hover:text-accent-gold">Immersive manual</Link> ·{" "}
          <Link href="/guide/books" className="underline hover:text-accent-gold">Guidebooks</Link> ·{" "}
          <Link href="/guide" className="underline hover:text-accent-gold">GM Guide</Link>
        </p>
        <ActionsRegistry />
      </div>
    </div>
  );
}
