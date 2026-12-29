/**
 * Prompt-shell submission + read-back (sim build Phase C).
 *
 * Storage: the landed `sim_actions` collection (GM-DESIGN §4
 * `actions`), through the existing client intake
 * (lib/play/intake.ts) — born `received`, owner-only reads, the
 * §9.4 rules fence. No new collection: the shell's parsed metadata
 * rides in `structuredAction` (kind/category/visibility/cost band),
 * the player's prose stays verbatim in `actionText` under the
 * free-text kind, so the fabric translate/preview path is unchanged.
 *
 * GM resolution is a STUB: no AI provider is configured in this repo
 * (checked Phase C — no OpenAI/Anthropic/Gemini dependency or key
 * plumbing), so nothing here calls a model. A submitted action sits
 * at status `received` with `gmStatus: "pending-gm"` in its
 * structured metadata — the GM/approval queue — until the GM service
 * (fabric, per SPEC: minutes, not daily batch) picks it up through
 * the interface below.
 *
 * Read cost: one indexed query (actor.memberId + createdAt desc,
 * limit 20 — index already in firestore.indexes.json), one-shot on
 * mount/refresh. No listeners, no polling (free-tier budget,
 * GM-DESIGN §13).
 */

import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { getClientDb } from "@/lib/firebase";
import { FREE_TEXT_KIND } from "./kinds";
import {
  newClientRequestId,
  SIM_ACTIONS_COLLECTION,
  submitPlayAction,
  toPlayActionView,
} from "./intake";
import type { CostBand, ShellSuggestion, ShellVisibility } from "./suggestions";
import type { PlayActionView } from "./types";
import type { ClarificationThread } from "./clarification";

export { newClientRequestId };

/** Realm clock (GM-DESIGN §2): 33 human days = 1 Settlement Year,
 * SY415 at 2026-12-28. Display/interpretation only — the GM stamps
 * authoritative SY on adjudication. */
export function currentSY(now: Date = new Date()): number {
  const anchor = Date.UTC(2026, 11, 28);
  return 415 + (now.getTime() - anchor) / (33 * 24 * 60 * 60 * 1000);
}

export interface ShellDraft {
  uid: string;
  clientRequestId: string;
  /** Acting city (faction id), or null when founding a new city. */
  cityId: string | null;
  cityName: string | null;
  text: string;
  visibility: ShellVisibility;
  /** Accepted structured suggestion, or null for plain free text. */
  suggestion: ShellSuggestion | null;
  /** No-drift clarification thread (GM-DESIGN §5.4): the action may
   * only submit with humanConfirmed=true on the exact restatement. */
  clarification: ClarificationThread;
}

/** The structured metadata recorded on the action doc. */
export interface ShellStructuredAction {
  shellVersion: 1;
  channel: "app";
  actingCityId: string | null;
  actingCityName: string | null;
  founding: boolean;
  visibility: ShellVisibility;
  /** Public consequences go to the feed after GM adjudication;
   * secret actions never do (GM-DESIGN §7). */
  feedEligible: boolean;
  suggestionKind: string | null;
  category: string | null;
  costBand: CostBand;
  effort: string | null;
  sySubmitted: number;
  /** Paid market research: report private to the buyer unless the
   * buyer shares it (public visibility = shared). */
  privateToBuyer: boolean;
  /** Fog of war (CJ realism): public stats are reported-only until
   * verified by espionage or paid research; the GM adjudicates from
   * true state, players act on reported state. */
  statsBasis: "reported-only";
  /** What this action does to the actor's knowledge, if anything. */
  knowledgeEffect: "none" | "verify-reported" | "private-report";
  /** Stub marker: no GM/AI resolution has run on this action. */
  gmStatus: "pending-gm";
  /** Confirmed clarification thread carried verbatim: restatement,
   * follow-up Q&A, no-drift checklist, origin (app|instagram|discord).
   * The GM adjudicates the confirmed restatement, not a re-reading. */
  clarification: ClarificationThread;
}

export function buildShellStructuredAction(draft: ShellDraft): ShellStructuredAction {
  return {
    shellVersion: 1,
    channel: "app",
    actingCityId: draft.cityId,
    actingCityName: draft.cityName,
    founding: draft.cityId === null,
    visibility: draft.visibility,
    feedEligible: draft.visibility === "public",
    suggestionKind: draft.suggestion?.kind ?? null,
    category: draft.suggestion?.category ?? null,
    costBand: draft.suggestion?.costBand ?? "gm-prices",
    effort: draft.suggestion?.effort ?? null,
    sySubmitted: Math.round(currentSY() * 100) / 100,
    privateToBuyer:
      draft.suggestion?.kind === "market-research" && draft.visibility === "secret",
    statsBasis: "reported-only",
    knowledgeEffect:
      draft.suggestion?.kind === "market-research"
        ? "private-report"
        : draft.suggestion?.kind === "secret-action"
          ? "verify-reported"
          : "none",
    gmStatus: "pending-gm",
    clarification: draft.clarification,
  };
}

/**
 * Submit a confirmed shell draft to the GM/approval queue.
 * Idempotent per draft via clientRequestId (same draft resubmitted
 * maps onto the same doc).
 */
export async function submitShellAction(
  draft: ShellDraft
): Promise<{ actionId: string }> {
  if (!draft.clarification.humanConfirmed || draft.clarification.status !== "confirmed") {
    throw new Error(
      "No-drift protocol: the restated action must be explicitly confirmed by the player before it enters the simulation."
    );
  }
  return submitPlayAction({
    uid: draft.uid,
    clientRequestId: draft.clientRequestId,
    actionType: FREE_TEXT_KIND,
    actionText: draft.text.trim(),
    structuredAction: { ...buildShellStructuredAction(draft) },
    targetCityIds: draft.cityId ? [draft.cityId] : [],
  });
}

// ---------------------------------------------------------------------------
// GM resolution stub — the interface the GM service will implement.
// ---------------------------------------------------------------------------

export interface GmResolutionRequest {
  actionId: string;
  actorUid: string;
  cityId: string | null;
  text: string;
  visibility: ShellVisibility;
  structured: ShellStructuredAction;
}

export interface GmResolutionResult {
  status: "needs-confirmation" | "resolving" | "resolved" | "rejected";
  interpretation: string;
  odds?: "favored" | "even" | "underdog" | "long-shot";
  consequence?: string;
  feedPostId?: string;
}

/**
 * No AI provider is configured, so the shell never resolves locally.
 * The GM service (fabric runner reading `sim_actions` where
 * status == "received") implements this contract server-side; until
 * then every submission honestly reports pending-gm.
 */
export const GM_RESOLUTION_STUB = {
  configured: false,
  status: "pending-gm",
  note: "No AI provider is configured in this app. Actions queue for the GM/approval queue; nothing is auto-resolved.",
  async resolve(_request: GmResolutionRequest): Promise<GmResolutionResult> {
    void _request;
    return {
      status: "resolving",
      interpretation: "Queued for the GM. No resolution has run yet.",
    };
  },
} as const;

// ---------------------------------------------------------------------------
// The player's own actions (pending + resolved)
// ---------------------------------------------------------------------------

export interface ShellActionListItem {
  view: PlayActionView;
  structured: Partial<ShellStructuredAction> | null;
  createdAt: Date | null;
}

function toListItem(
  actionId: string,
  data: Record<string, unknown>
): ShellActionListItem {
  const raw = data.structuredAction;
  const structured =
    raw && typeof raw === "object" && (raw as Record<string, unknown>).shellVersion === 1
      ? (raw as Partial<ShellStructuredAction>)
      : null;
  const created = data.createdAt as { toDate?: () => Date } | Date | undefined;
  const createdAt =
    created instanceof Date
      ? created
      : created && typeof created.toDate === "function"
        ? created.toDate()
        : null;
  return { view: toPlayActionView(actionId, data), structured, createdAt };
}

/**
 * One-shot read of the player's latest actions. Falls back to an
 * unordered query if the composite index isn't deployed yet, and
 * throws only when both reads fail — the caller renders a graceful
 * "queue unavailable" notice instead of breaking the shell (rules /
 * indexes may lag a deploy).
 */
export async function listMyShellActions(
  uid: string,
  max = 20
): Promise<ShellActionListItem[]> {
  const col = collection(getClientDb(), SIM_ACTIONS_COLLECTION);
  const mine = where("actor.memberId", "==", uid);
  try {
    const snap = await getDocs(query(col, mine, orderBy("createdAt", "desc"), limit(max)));
    return snap.docs.map((d) => toListItem(d.id, d.data()));
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code !== "failed-precondition") throw error;
    const snap = await getDocs(query(col, mine, limit(max)));
    return snap.docs
      .map((d) => toListItem(d.id, d.data()))
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  }
}

/** Human label for a lifecycle status, shell wording. */
export function shellStatusLabel(item: ShellActionListItem): string {
  switch (item.view.status) {
    case "received":
    case "preview_pending":
      return "Pending GM";
    case "awaiting_confirmation":
      return "Awaiting your confirmation";
    case "confirmed":
    case "queued":
      return "Confirmed — resolves at next GM tick";
    case "resolving":
      return "Resolving";
    case "resolved":
      return "Resolved";
    case "rejected":
      return "Rejected";
    case "failed":
      return "Failed";
    default:
      return item.view.status;
  }
}

// ---------------------------------------------------------------------------
// Later-phase design hooks (CJ, Phase C additions) — NOT implemented.
// CLI + CSV/JSON export arrive in a later phase; these types pin the
// contract so the shell's data shape already supports them. The CLI
// is another prompt-shell client (GM-DESIGN §5 is transport-agnostic:
// app | discord | instagram | cli) submitting the same ShellDraft;
// export serializes the player's own ShellActionListItem[] only.
// ---------------------------------------------------------------------------

export type ShellChannel = "app" | "discord" | "instagram" | "cli";
export type ShellExportFormat = "csv" | "json";

export interface ShellExtensionHooks {
  cli: {
    status: "later-phase";
    /** Planned commands, mirroring the Discord contract (GM-DESIGN §6.2). */
    commands: ["act", "confirm", "withdraw", "city", "actions", "found-city"];
    submits: "ShellDraft";
  };
  export: {
    status: "later-phase";
    formats: ShellExportFormat[];
    scope: "own-actions-only";
    source: "ShellActionListItem[]";
  };
}

export const SHELL_EXTENSION_HOOKS: ShellExtensionHooks = {
  cli: {
    status: "later-phase",
    commands: ["act", "confirm", "withdraw", "city", "actions", "found-city"],
    submits: "ShellDraft",
  },
  export: {
    status: "later-phase",
    formats: ["csv", "json"],
    scope: "own-actions-only",
    source: "ShellActionListItem[]",
  },
};

/**
 * Realism model (CJ, Phase C) — design constants the GM service
 * implements; the shell only records the flags above. Population is
 * simulated (growth/migration/mood), commodities are deep (prices,
 * stockpiles, routes), internal politics is the deepest layer
 * (factions/approval/legitimacy), fog of war means reported-only
 * stats until espionage/research verifies, and random events are
 * rare — consequences come from decisions and dice, not noise.
 * Guide/GM-design prose for this lands in a later phase.
 */
export const REALISM_MODEL = {
  marketplaceAndCommissions: true,
  fogOfWar: "reported-only-stats",
  espionageFillsFog: true,
  populationSimulated: true,
  commodities: "deep",
  internalPolitics: "deepest",
  randomEvents: "rare",
} as const;
