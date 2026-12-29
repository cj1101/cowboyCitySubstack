"use client";

/**
 * /play — the prompt shell (sim build Phase C). Thin route wrapper;
 * all logic lives in components/play/PromptShell.tsx. Client-only
 * surface: suggestions are local keyword rules, cities come from the
 * app-wide FactionContext, and the only reads are the player's own
 * latest actions (one indexed query). Free-tier friendly.
 */
import { PromptShell } from "@/components/play/PromptShell";

export default function PlayPage() {
  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="glass-panel p-6">
          <h1 className="text-3xl font-bold text-accent-gold">Prompt Shell</h1>
          <p className="text-text-muted mt-2">
            One box to rule your city: describe what you do in plain language, accept
            a structured suggestion if one fits, confirm the parsed action, and it
            queues for the Game Master. Public consequences reach the feed; secret
            actions never do.
          </p>
        </div>
        <PromptShell />
      </div>
    </div>
  );
}
