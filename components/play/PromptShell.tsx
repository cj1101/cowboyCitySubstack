"use client";

/**
 * The prompt shell (sim build Phase C, GM-DESIGN §5): one free-text
 * box to act in the realm. As the player types, client-side keyword
 * rules offer structured suggestions (deal → treaty, invade → war
 * declaration, secret/spy → secret action, …) as dismissible popups;
 * accepting one sets visibility/cost band, never the player's words.
 * A confirmation step shows the parsed action before anything is
 * written; confirming creates a pending action in `sim_actions`
 * routed to the GM/approval queue (status pending-gm — no AI
 * provider is configured, see lib/play/promptShell.ts).
 *
 * Cost posture: cities come from the app-wide FactionContext (no new
 * reads), suggestions are pure client code, the action list is one
 * indexed one-shot query. No listeners, no polling.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth/AuthProvider";
import { useFactionContext } from "@/components/factions/FactionContext";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { ShellContext } from "./ShellContext";
import {
  currentSY,
  GM_RESOLUTION_STUB,
  listMyShellActions,
  newClientRequestId,
  shellStatusLabel,
  submitShellAction,
  type ShellActionListItem,
} from "@/lib/play/promptShell";
import {
  allAnswered,
  buildClarification,
  restatementWithAnswers,
  type ClarificationQuestion,
} from "@/lib/play/clarification";
import {
  COST_BAND_LABEL,
  suggestForText,
  type ShellSuggestion,
  type ShellVisibility,
} from "@/lib/play/suggestions";

const FOUNDING_VALUE = "__founding__";

type Phase = "compose" | "clarify" | "review" | "submitted";

function errorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code;
  if (code === "permission-denied") {
    return "The site's rules refused that write — actions can only be submitted signed in as a full member, for your own account. If the sim rules were just deployed, they may still be propagating; nothing was recorded.";
  }
  return error instanceof Error
    ? `${error.message} Nothing was recorded.`
    : "Something went wrong. Nothing was recorded.";
}

export function PromptShell() {
  const { user, profile, loading: authLoading } = useAuth();
  const { userFactions, loading: factionsLoading } = useFactionContext();

  const ownedCities = useMemo(
    () =>
      user
        ? userFactions.filter((faction) => faction.ownerUids?.includes(user.uid))
        : [],
    [user, userFactions]
  );

  const [phase, setPhase] = useState<Phase>("compose");
  const [cityValue, setCityValue] = useState<string>("");
  const [text, setText] = useState("");
  const [visibility, setVisibility] = useState<ShellVisibility>("public");
  const [accepted, setAccepted] = useState<ShellSuggestion | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [clientRequestId, setClientRequestId] = useState(() => newClientRequestId());
  const [submitting, setSubmitting] = useState(false);
  const [clarifyQuestions, setClarifyQuestions] = useState<ClarificationQuestion[]>([]);
  const [clarifyBase, setClarifyBase] = useState("");
  const [clarifyRounds, setClarifyRounds] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);

  const [actions, setActions] = useState<ShellActionListItem[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [listLoading, setListLoading] = useState(false);

  // Default to the first owned city once factions load; founding is
  // the default only when the player owns no city yet.
  useEffect(() => {
    if (cityValue !== "" || factionsLoading) return;
    setCityValue(ownedCities[0]?.id ?? FOUNDING_VALUE);
  }, [cityValue, factionsLoading, ownedCities]);

  const founding = cityValue === FOUNDING_VALUE;
  const selectedCity = ownedCities.find((city) => city.id === cityValue) ?? null;

  const suggestions = useMemo(
    () =>
      suggestForText(text).filter(
        (suggestion) =>
          !dismissed.has(suggestion.kind) && suggestion.kind !== accepted?.kind
      ),
    [text, dismissed, accepted]
  );

  const refreshActions = useCallback(async () => {
    if (!user) return;
    setListLoading(true);
    try {
      setActions(await listMyShellActions(user.uid));
      setListError(null);
    } catch {
      // Graceful degradation: rules/index may not be deployed yet.
      // The shell still composes; only the queue read-back is down.
      setActions(null);
      setListError(
        "Your action queue couldn't be read back (the sim rules or index may still be deploying). You can still compose and submit; check back shortly."
      );
    } finally {
      setListLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void refreshActions();
  }, [refreshActions]);

  if (authLoading) {
    return <p className="text-text-muted">Loading the prompt shell…</p>;
  }

  if (!user) {
    return (
      <section className="glass-panel p-6 space-y-3">
        <h2 className="text-xl font-bold text-accent-gold">Sign in to act</h2>
        <p className="text-text-muted">
          The prompt shell is how rulers act in the realm — one plain-language box,
          adjudicated by the GM. You need an account (and a city, or a founding
          proposal) to submit. New players may found a brand-new city.
        </p>
        <p className="flex gap-3">
          <Link href="/login" className="btn px-4 py-2">Sign in</Link>
          <Link href="/signup" className="btn btn-secondary px-4 py-2">Create account</Link>
          <Link href="/guide" className="btn btn-secondary px-4 py-2">GM Guide</Link>
        </p>
      </section>
    );
  }

  const acceptSuggestion = (suggestion: ShellSuggestion) => {
    setAccepted(suggestion);
    setVisibility(suggestion.defaultVisibility);
    if (suggestion.kind === "founding") setCityValue(FOUNDING_VALUE);
  };

  const handleReview = () => {
    if (text.trim().length < 4) {
      setFormError("Describe the action in your own words first — the GM can't adjudicate a blank page.");
      return;
    }
    if (!founding && !selectedCity) {
      setFormError("Pick the city you're acting as (or choose founding a new city).");
      return;
    }
    setFormError(null);
    const built = buildClarification({
      cityName: founding ? null : selectedCity?.name ?? null,
      text,
      visibility,
      suggestion: accepted,
    });
    setClarifyBase(built.restatement);
    setClarifyQuestions(built.questions);
    setClarifyRounds((r) => r + 1);
    setPhase("clarify");
  };

  const finalRestatement = restatementWithAnswers(clarifyBase, clarifyQuestions);

  const handleConfirm = async () => {
    setSubmitting(true);
    setFormError(null);
    try {
      await submitShellAction({
        uid: user.uid,
        clientRequestId,
        cityId: founding ? null : selectedCity?.id ?? null,
        cityName: founding ? null : selectedCity?.name ?? null,
        text,
        visibility,
        suggestion: accepted,
        clarification: {
          protocolVersion: 1,
          origin: "app",
          status: "confirmed",
          restatement: finalRestatement,
          questions: clarifyQuestions,
          checklist: {
            actorCityNamed: true,
            targetNamedOrNone: true,
            visibilityExplicit: true,
            costBandShown: true,
            timingStatedOrDefaulted: true,
            permanenceFlagged: true,
            allQuestionsAnswered: allAnswered(clarifyQuestions),
            restatementConfirmed: true,
          },
          humanConfirmed: true,
          confirmedAtSY: Math.round(currentSY() * 100) / 100,
          rounds: clarifyRounds,
          authorHandle: null,
          sourceRef: null,
        },
      });
      setPhase("submitted");
      void refreshActions();
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleWriteAnother = () => {
    setPhase("compose");
    setText("");
    setAccepted(null);
    setDismissed(new Set());
    setVisibility("public");
    setClientRequestId(newClientRequestId());
    setClarifyQuestions([]);
    setClarifyBase("");
    setClarifyRounds(0);
    setFormError(null);
  };

  const costBand = accepted?.costBand ?? "gm-prices";
  const sy = currentSY();

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
     <div className="space-y-4 min-w-0">
      <section className="glass-panel p-6 space-y-4" aria-label="Prompt shell">
        <div>
          <h2 className="text-xl font-bold text-accent-gold">Act in the realm</h2>
          <p className="text-text-muted text-sm mt-1">
            Say what your city does, in plain language. The GM adjudicates against the
            rules, the numbers, and the dice. Now is about{" "}
            <strong>SY{Math.floor(sy)}</strong> (33 human days = 1 realm year).{" "}
            <Link href="/guide" className="underline hover:text-accent-gold">
              What can I attempt?
            </Link>
          </p>
          {profile && profile.status !== "approved" && !profile.isAdmin ? (
            <p className="text-text-muted text-sm mt-1">
              Your membership is {profile.status} — if a submission is refused, it
              needs full-member approval first.
            </p>
          ) : null}
        </div>

        {phase === "submitted" ? (
          <div className="space-y-3">
            <p>
              <strong>Queued for the GM</strong> (pending-gm). Nothing has been decided
              and nothing in the world has changed yet — the GM reads it, prices it,
              and {visibility === "secret"
                ? "keeps it between you and the GM; secret actions never enter the feed."
                : "publishes public consequences to the feed once adjudicated."}
            </p>
            <p className="text-text-muted text-sm">{GM_RESOLUTION_STUB.note}</p>
            <button type="button" className="btn min-h-11 px-4" onClick={handleWriteAnother}>
              Write another action
            </button>
          </div>
        ) : phase === "clarify" ? (
          <div className="space-y-3" aria-label="GM follow-up questions">
            <h3 className="font-bold">The GM checks back before anything enters the simulation</h3>
            <p className="text-text-muted text-sm">
              No-drift protocol: the GM restates what it understood and asks about
              anything unclear. Nothing is submitted until you confirm the exact
              restatement. Walking away submits nothing.
            </p>
            <blockquote className="border-l-2 border-accent-gold pl-3 text-sm">
              {clarifyBase}
            </blockquote>
            {clarifyQuestions.length === 0 ? (
              <p className="text-sm">No follow-up questions — actor, target, visibility, cost band, and timing are all clear.</p>
            ) : (
              clarifyQuestions.map((q) => (
                <label key={q.id} className="flex flex-col gap-1 text-sm">
                  <span><strong className="capitalize">{q.topic}:</strong> {q.prompt}</span>
                  <input
                    className="form-input min-h-11"
                    value={q.answer}
                    maxLength={500}
                    placeholder="Your answer, in your words"
                    onChange={(event) =>
                      setClarifyQuestions((prev) =>
                        prev.map((item) =>
                          item.id === q.id ? { ...item, answer: event.target.value } : item
                        )
                      )
                    }
                  />
                </label>
              ))
            )}
            {formError ? (
              <p role="alert" className="text-red-300 text-sm">{formError}</p>
            ) : null}
            <p className="flex flex-wrap gap-3">
              <SubmitButton
                type="button"
                busy={false}
                onClick={() => {
                  if (!allAnswered(clarifyQuestions)) {
                    setFormError("Answer each follow-up first — or go back and rewrite the action so the question disappears. The GM won't guess.");
                    return;
                  }
                  setFormError(null);
                  setPhase("review");
                }}
                className="btn min-h-11 px-4"
              >
                Continue to final confirmation
              </SubmitButton>
              <button
                type="button"
                className="btn btn-secondary min-h-11 px-4"
                onClick={() => setPhase("compose")}
              >
                Edit the action instead
              </button>
            </p>
          </div>
        ) : phase === "review" ? (
          <div className="space-y-3" aria-label="Confirm action">
            <h3 className="font-bold">Confirm before it goes to the GM</h3>
            <dl className="text-sm space-y-1">
              <div className="flex gap-2">
                <dt className="text-text-muted w-32 shrink-0">Acting as</dt>
                <dd>{founding ? "Founding a new city (proposal)" : selectedCity?.name}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-text-muted w-32 shrink-0">Parsed as</dt>
                <dd>
                  {accepted
                    ? `${accepted.label} — ${accepted.category}`
                    : "Free-text action (GM interprets)"}
                </dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-text-muted w-32 shrink-0">Visibility</dt>
                <dd>
                  {visibility === "secret"
                    ? "Secret — you and the GM only, never in the feed"
                    : "Public — consequences go to the feed"}
                </dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-text-muted w-32 shrink-0">Cost band</dt>
                <dd>
                  {COST_BAND_LABEL[costBand]}
                  {accepted ? ` · effort ${accepted.effort}` : ""}
                </dd>
              </div>
              {accepted?.kind === "market-research" ? (
                <div className="flex gap-2">
                  <dt className="text-text-muted w-32 shrink-0">Report</dt>
                  <dd>
                    {visibility === "secret"
                      ? "Private to you — the GM quotes a Rubar price, runs the research, and only you see the report unless you share it"
                      : "Shared publicly — the report will be visible to the realm"}
                  </dd>
                </div>
              ) : null}
              {accepted ? (
                <div className="flex gap-2">
                  <dt className="text-text-muted w-32 shrink-0">GM checks</dt>
                  <dd>{accepted.gmChecks}</dd>
                </div>
              ) : null}
              <div className="flex gap-2">
                <dt className="text-text-muted w-32 shrink-0">Status after</dt>
                <dd>Pending GM — queued for adjudication, nothing binds yet</dd>
              </div>
            </dl>
            <blockquote className="border-l-2 border-accent-gold pl-3 italic text-sm">
              {text.trim()}
            </blockquote>
            <div className="text-sm space-y-1">
              <p><strong>Confirmed restatement (what enters the simulation):</strong></p>
              <p className="text-text-muted">{finalRestatement}</p>
              <p className="text-text-muted">
                No-drift checklist: actor ✓ · target ✓ · visibility ✓ · cost band ✓ ·
                timing ✓ · permanence flagged ✓ · follow-ups answered ✓
              </p>
            </div>
            {formError ? (
              <p role="alert" className="text-red-300 text-sm">{formError}</p>
            ) : null}
            <p className="flex flex-wrap gap-3">
              <SubmitButton
                type="button"
                busy={submitting}
                busyLabel="Submitting…"
                onClick={handleConfirm}
                className="btn min-h-11 px-4"
              >
                Yes — that&rsquo;s exactly what I mean. Submit to GM
              </SubmitButton>
              <button
                type="button"
                className="btn btn-secondary min-h-11 px-4"
                onClick={() => setPhase("clarify")}
                disabled={submitting}
              >
                Edit answers
              </button>
              <button
                type="button"
                className="btn btn-secondary min-h-11 px-4"
                onClick={() => setPhase("compose")}
                disabled={submitting}
              >
                Back to editing
              </button>
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-text-muted">Acting city</span>
              <select
                className="form-input min-h-11"
                value={cityValue}
                onChange={(event) => setCityValue(event.target.value)}
              >
                {ownedCities.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name}
                  </option>
                ))}
                <option value={FOUNDING_VALUE}>Found a new city…</option>
              </select>
            </label>
            {founding ? (
              <p className="text-text-muted text-sm">
                Describe the founding below — site, name, charter. It goes to the
                GM/sheriff approval queue as a proposal (new cities start
                village-scale, ~1.5M Rubars GDP). Prefer the form?{" "}
                <Link href="/factions/new" className="underline hover:text-accent-gold">
                  Create the city page directly
                </Link>
                .
              </p>
            ) : ownedCities.length === 0 && !factionsLoading ? (
              <p className="text-text-muted text-sm">
                You don&rsquo;t own a city yet — founding one is how you join the realm.
              </p>
            ) : null}

            <label className="flex flex-col gap-1 text-sm">
              <span className="text-text-muted">What do you do?</span>
              <textarea
                className="form-input min-h-28"
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="e.g. Offer Kelpington a kelp-for-timber trade pact, 5 years, open talks…"
                maxLength={4000}
              />
            </label>

            {accepted ? (
              <div className="glass-panel p-3 text-sm flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <strong>{accepted.label}</strong>
                <span className="text-text-muted">
                  {accepted.category} · {COST_BAND_LABEL[accepted.costBand]} · {accepted.effort}
                </span>
                <button
                  type="button"
                  className="underline text-text-muted hover:text-accent-gold"
                  onClick={() => setAccepted(null)}
                >
                  clear
                </button>
                <span className="w-full text-text-muted">{accepted.blurb}</span>
              </div>
            ) : null}

            {suggestions.length > 0 ? (
              <div className="space-y-2" aria-label="Structured suggestions">
                {suggestions.map((suggestion) => (
                  <div
                    key={suggestion.kind}
                    className="glass-panel p-3 text-sm flex flex-wrap items-baseline gap-x-3 gap-y-1"
                  >
                    <span className="text-text-muted">Sounds like:</span>
                    <strong>{suggestion.label}</strong>
                    <span className="text-text-muted">
                      {suggestion.category} · {COST_BAND_LABEL[suggestion.costBand]} ·{" "}
                      {suggestion.defaultVisibility === "secret"
                        ? "secret — not in the feed"
                        : "public"}
                    </span>
                    <span className="flex gap-2">
                      <button
                        type="button"
                        className="btn text-sm px-3 py-1"
                        onClick={() => acceptSuggestion(suggestion)}
                      >
                        Structure it
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary text-sm px-3 py-1"
                        onClick={() =>
                          setDismissed((prev) => new Set(prev).add(suggestion.kind))
                        }
                      >
                        Dismiss
                      </button>
                    </span>
                    <span className="w-full text-text-muted">{suggestion.blurb}</span>
                  </div>
                ))}
              </div>
            ) : null}

            <fieldset className="text-sm">
              <legend className="text-text-muted">Visibility</legend>
              <div className="flex gap-2 mt-1">
                {(["public", "secret"] as ShellVisibility[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={visibility === option}
                    className={`btn px-4 py-2 ${visibility === option ? "" : "btn-secondary"}`}
                    onClick={() => setVisibility(option)}
                  >
                    {option === "public" ? "Public (feed)" : "Secret (GM only)"}
                  </button>
                ))}
              </div>
              <p className="text-text-muted mt-1">
                {visibility === "secret"
                  ? "Secret actions never appear in the feed — only you and the GM see them, unless discovered in-world."
                  : "Public consequences appear in the feed once the GM adjudicates."}
              </p>
            </fieldset>

            {formError ? (
              <p role="alert" className="text-red-300 text-sm">{formError}</p>
            ) : null}
            <SubmitButton
              type="button"
              busy={false}
              onClick={handleReview}
              className="btn min-h-11 px-4"
            >
              Review action
            </SubmitButton>
            <p className="text-xs text-text-muted">
              Reviewing decides nothing: you confirm the parsed action first, then it
              queues for the GM. {GM_RESOLUTION_STUB.note}
            </p>
          </div>
        )}
      </section>

      <section className="glass-panel p-6 space-y-3" aria-label="Your actions">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-xl font-bold text-accent-gold">Your actions</h2>
          <button
            type="button"
            className="btn btn-secondary text-sm px-3 py-1"
            onClick={() => void refreshActions()}
            disabled={listLoading}
          >
            {listLoading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
        {listError ? (
          <p className="text-text-muted text-sm">{listError}</p>
        ) : actions === null ? (
          <p className="text-text-muted text-sm">Loading your queue…</p>
        ) : actions.length === 0 ? (
          <p className="text-text-muted text-sm">
            No actions yet. Your pending and resolved actions will appear here.
          </p>
        ) : (
          <ul className="space-y-3">
            {actions.map((item) => (
              <li key={item.view.actionId} className="text-sm border-b border-white/10 pb-3">
                <p className="flex flex-wrap gap-x-3 gap-y-1 items-baseline">
                  <strong>{shellStatusLabel(item)}</strong>
                  <span className="text-text-muted">
                    {item.structured?.actingCityName ??
                      (item.structured?.founding ? "Founding proposal" : "City action")}
                    {item.structured?.category ? ` · ${item.structured.category}` : ""}
                    {item.structured?.visibility === "secret" ? " · secret" : ""}
                    {item.createdAt
                      ? ` · ${item.createdAt.toLocaleDateString()}`
                      : ""}
                  </span>
                </p>
                {item.view.actionText ? (
                  <p className="text-text-muted mt-1">{item.view.actionText}</p>
                ) : null}
                {item.structured?.clarification?.restatement ? (
                  <p className="text-text-muted mt-1">
                    Confirmed: {item.structured.clarification.restatement}
                  </p>
                ) : null}
                {item.view.preview?.summaryText ? (
                  <p className="mt-1">{item.view.preview.summaryText}</p>
                ) : null}
                {item.view.failure ? (
                  <p role="alert" className="text-red-300 mt-1">
                    {item.view.failure.code} — {item.view.failure.message}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-text-muted">
          Coming in a later phase: a CLI for the shell, and CSV/JSON export of
          your actions.
        </p>
      </section>
     </div>
      <ShellContext city={selectedCity} founding={founding} />
    </div>
  );
}
