/**
 * GM follow-up / no-drift clarification protocol (CJ, 2026-12-28).
 *
 * Before ANY action enters the simulation — from the app prompt
 * shell, an Instagram post/DM, or Discord — the GM restates its
 * interpretation, asks follow-up questions wherever ambiguity,
 * cost, visibility, or targets are unclear, and requires the human
 * to explicitly confirm the restated action. No confirmation, no
 * submission: the GM must be confident there is no drift from the
 * human's answer. See GM-DESIGN §5.4 for the full protocol
 * (timeout/abandon, Instagram DM loop, approval gates).
 *
 * This module is the pure, client-side half for the app shell:
 * deterministic heuristics (no AI call, no fetch) that build the
 * restatement + follow-up questions from the player's own words and
 * accepted suggestion. The fabric GM runs the same protocol with a
 * model for Instagram/Discord origins; the data shapes below are
 * the shared contract.
 */

import {
  COST_BAND_LABEL,
  type ShellSuggestion,
  type ShellVisibility,
} from "./suggestions";

export type ClarificationOrigin = "app" | "instagram" | "discord";

export type ClarificationThreadStatus =
  | "awaiting-answers" // questions sent, waiting on the human
  | "awaiting-confirmation" // restatement sent, waiting on explicit confirm
  | "confirmed" // human confirmed the restatement — may submit to sim
  | "abandoned" // timeout / human walked away — nothing submitted
  | "superseded"; // human edited; a newer restatement replaced this one

export interface ClarificationQuestion {
  id: string;
  /** What is unclear: ambiguity | cost | visibility | target | timing | permanence. */
  topic: "ambiguity" | "cost" | "visibility" | "target" | "timing" | "permanence";
  prompt: string;
  /** Human's answer; empty until answered. Answers are recorded
   * verbatim — the GM never paraphrases them into different terms. */
  answer: string;
}

/** One clarification thread, whatever the origin channel. For
 * Instagram-origin actions the thread lives in DMs: the GM DMs the
 * author the restatement + questions (approval-gated outbound,
 * SPEC) and loops until confirmed or abandoned. */
export interface ClarificationThread {
  protocolVersion: 1;
  origin: ClarificationOrigin;
  status: ClarificationThreadStatus;
  /** GM's plain restatement of the action as understood. */
  restatement: string;
  questions: ClarificationQuestion[];
  /** No-drift checklist results at confirmation time. */
  checklist: NoDriftChecklist;
  /** Explicit human confirmation of THIS restatement. Silence,
   * likes, or answering questions never count as confirmation. */
  humanConfirmed: boolean;
  confirmedAtSY: number | null;
  /** Rounds of follow-up so far (edit/answer loops increment). */
  rounds: number;
  /** Instagram handle of the author, for instagram origin. */
  authorHandle: string | null;
  /** Source post/DM reference for instagram origin (dedupe key). */
  sourceRef: string | null;
}

export interface NoDriftChecklist {
  actorCityNamed: boolean;
  targetNamedOrNone: boolean;
  visibilityExplicit: boolean;
  costBandShown: boolean;
  timingStatedOrDefaulted: boolean;
  permanenceFlagged: boolean;
  /** Every follow-up question has a human answer (or none were needed). */
  allQuestionsAnswered: boolean;
  /** The human confirmed the exact restatement shown. */
  restatementConfirmed: boolean;
}

/**
 * Outbound DM queue entry for Instagram clarification (approval
 * queue, kind "gm-clarification"). Nothing sends until CJ approves
 * while the gate stands; the entry carries the exact text so the
 * approval is of the words, not the idea.
 */
export interface ClarificationDmQueueEntry {
  kind: "gm-clarification";
  toHandle: string;
  /** Labeled bot/situation message (SPEC). */
  label: string;
  text: string;
  threadRef: string; // clarification thread / source dedupe key
  status: "awaiting-approval" | "approved" | "sent" | "rejected" | "expired";
}

export interface ClarificationInput {
  cityName: string | null; // null = founding
  text: string;
  visibility: ShellVisibility;
  suggestion: ShellSuggestion | null;
}

const VAGUE = /\b(some|somehow|something|stuff|things?|maybe|probably|whatever|a lot|soon|later|eventually|them|they|it)\b/i;
const TIMING = /\b(\d+\s*(years?|months?|weeks?|days?)|by SY\d+|within|deadline|immediately|now|this season|next season|annual|per year)\b/i;
const AMOUNT = /(\d[\d,.]*\s*(rubars?|rb|k|m|b|million|billion|%)|budget of|spend|pay|price)/i;
const IRREVERSIBLE_KINDS = new Set(["war-declaration", "founding", "secret-action", "ultimatum"]);
const TARGET_KINDS = new Set([
  "treaty", "war-declaration", "ultimatum", "negotiation",
  "secret-action", "economy", "marketplace", "market-research",
]);

/**
 * Build the clarification round for a draft: restatement, follow-up
 * questions for anything unclear, and the no-drift checklist state.
 * Deterministic; answers start empty and are filled by the human.
 */
export function buildClarification(input: ClarificationInput): {
  restatement: string;
  questions: ClarificationQuestion[];
  checklist: NoDriftChecklist;
} {
  const text = input.text.trim();
  const kind = input.suggestion?.kind ?? null;
  const costBand = input.suggestion?.costBand ?? "gm-prices";
  const questions: ClarificationQuestion[] = [];

  if (kind && TARGET_KINDS.has(kind) && !/\s[A-Z][a-z]{2,}/.test(text)) {
    questions.push({
      id: "target",
      topic: "target",
      prompt: "Who exactly is this aimed at / with? Name the city, ruler, or party — the GM won't guess a target.",
      answer: "",
    });
  }
  if ((costBand === "gm-prices" || costBand === "major" || costBand === "generational") && !AMOUNT.test(text)) {
    questions.push({
      id: "cost",
      topic: "cost",
      prompt: `Cost is ${COST_BAND_LABEL[costBand].toLowerCase()}. Is there a Rubar ceiling you won't go past, or should the GM price it and check back before anything binds?`,
      answer: "",
    });
  }
  if (input.suggestion && input.suggestion.defaultVisibility !== input.visibility) {
    questions.push({
      id: "visibility",
      topic: "visibility",
      prompt: `This kind of action is usually ${input.suggestion.defaultVisibility}; you chose ${input.visibility}. Confirm that's deliberate — ${input.visibility === "public" ? "consequences will be in the feed" : "it stays between you and the GM"}.`,
      answer: "",
    });
  }
  if (!TIMING.test(text)) {
    questions.push({
      id: "timing",
      topic: "timing",
      prompt: "Timing: does this start now and take its natural duration, or is there a deadline / duration in Settlement Years you want on record?",
      answer: "",
    });
  }
  if (VAGUE.test(text) && text.length < 160) {
    questions.push({
      id: "ambiguity",
      topic: "ambiguity",
      prompt: "Your wording leaves room for interpretation. In one sentence, what does success look like — and is there anything you explicitly do NOT want to happen?",
      answer: "",
    });
  }
  if (kind && IRREVERSIBLE_KINDS.has(kind)) {
    questions.push({
      id: "permanence",
      topic: "permanence",
      prompt: "This can have permanent consequences (anything can happen with reasonable effort). Confirm you understand outcomes stand once adjudicated.",
      answer: "",
    });
  }

  const actor = input.cityName ?? "A founding proposal (new city)";
  const parsed = input.suggestion
    ? `${input.suggestion.label} (${input.suggestion.category})`
    : "free-text action, GM interprets";
  const restatement =
    `${actor} will: “${text}” — parsed as ${parsed}; ` +
    `${input.visibility === "secret" ? "secret (you + GM only, never the feed)" : "public (consequences to the feed)"}; ` +
    `cost band: ${COST_BAND_LABEL[costBand]}. Nothing binds until you confirm this exact restatement.`;

  return {
    restatement,
    questions,
    checklist: {
      actorCityNamed: true,
      targetNamedOrNone: !questions.some((q) => q.id === "target"),
      visibilityExplicit: !questions.some((q) => q.id === "visibility"),
      costBandShown: true,
      timingStatedOrDefaulted: !questions.some((q) => q.id === "timing"),
      permanenceFlagged: true,
      allQuestionsAnswered: questions.length === 0,
      restatementConfirmed: false,
    },
  };
}

/** Fold human answers into the restatement so the confirmed text
 * carries them verbatim — no drift between answer and submission. */
export function restatementWithAnswers(
  base: string,
  questions: ClarificationQuestion[]
): string {
  const answered = questions.filter((q) => q.answer.trim().length > 0);
  if (answered.length === 0) return base;
  const lines = answered.map((q) => `${q.topic}: ${q.answer.trim()}`).join("; ");
  return `${base} Clarified by the player — ${lines}.`;
}

export function allAnswered(questions: ClarificationQuestion[]): boolean {
  return questions.every((q) => q.answer.trim().length > 0);
}
