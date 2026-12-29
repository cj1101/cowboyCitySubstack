/**
 * Prompt-shell harness (sim build Phase C) — pure logic, no emulator,
 * no network: keyword suggestion rules, shell metadata shape, realm
 * clock, and the GM stub contract. Run: npx tsx tests/prompt-shell-harness.ts
 */
import assert from "node:assert/strict";
import { suggestForText, suggestionByKind } from "../lib/play/suggestions";
import {
  allAnswered,
  buildClarification,
  restatementWithAnswers,
  type ClarificationThread,
} from "../lib/play/clarification";
import {
  buildShellStructuredAction,
  currentSY,
  GM_RESOLUTION_STUB,
} from "../lib/play/promptShell";

function topKind(text: string): string | undefined {
  return suggestForText(text)[0]?.kind;
}

// Catalog mappings from the Phase C brief / GM-DESIGN §5.2.
assert.equal(topKind("Let's make a deal with Kelpington"), "treaty");
assert.equal(topKind("Formalize our pact as a treaty"), "treaty");
assert.equal(topKind("Invade the raider clans and conquer the east road"), "war-declaration");
assert.equal(topKind("Declare war on the smugglers"), "war-declaration");
assert.equal(topKind("Build a lighthouse on the point"), "project");
assert.equal(topKind("Raise taxes and rebalance the budget"), "economy");
assert.equal(topKind("Open trade with Chess City"), "economy");
assert.equal(topKind("Secretly place a spy in the harbor office"), "secret-action");
assert.equal(topKind("Sabotage the siege engines, no banners"), "secret-action");
assert.equal(topKind("I promise to pay reparations within five years"), "commitment");
assert.equal(topKind("Embargo Pig Kingdom iron or else"), "ultimatum");
assert.equal(topKind("Found a new city on the southeast coast"), "founding");
assert.equal(topKind("Fund a Cascade team for the season"), "cascade");
assert.equal(topKind("Hold a parade for the Cruisers' RFL win"), "rfl-reaction");
assert.equal(topKind("Call mayoral elections"), "governance");
assert.equal(topKind("Fund research into the Gleam"), "research");
assert.equal(topKind("Commission market research on kelp prices"), "market-research");
assert.equal(topKind("Pay for a report on demand for harbor berths"), "market-research");
assert.equal(suggestionByKind("market-research")?.defaultVisibility, "secret");
assert.equal(topKind("Sell grain on the marketplace"), "marketplace");
assert.equal(topKind("Commission a ship from the harbor yards"), "marketplace");
assert.equal(topKind("Win over the guild factions before the council vote"), "internal-politics");


const confirmedThread: ClarificationThread = {
  protocolVersion: 1, origin: "app", status: "confirmed",
  restatement: "Test restatement.", questions: [],
  checklist: { actorCityNamed: true, targetNamedOrNone: true, visibilityExplicit: true,
    costBandShown: true, timingStatedOrDefaulted: true, permanenceFlagged: true,
    allQuestionsAnswered: true, restatementConfirmed: true },
  humanConfirmed: true, confirmedAtSY: 415, rounds: 1,
  authorHandle: null, sourceRef: null,
};

// Secret defaults: secret actions are never feed-eligible.
const secret = suggestionByKind("secret-action");
assert.equal(secret?.defaultVisibility, "secret");
const secretMeta = buildShellStructuredAction({
  uid: "u1",
  clientRequestId: "r1",
  cityId: "city1",
  cityName: "Test City",
  text: "spy on them",
  visibility: "secret",
  suggestion: secret,
  clarification: confirmedThread,
});
assert.equal(secretMeta.feedEligible, false);
assert.equal(secretMeta.gmStatus, "pending-gm");
assert.equal(secretMeta.suggestionKind, "secret-action");
assert.equal(secretMeta.statsBasis, "reported-only");
assert.equal(secretMeta.knowledgeEffect, "verify-reported");

// Public treaty metadata + founding shape.
const treatyMeta = buildShellStructuredAction({
  uid: "u1",
  clientRequestId: "r2",
  cityId: "city1",
  cityName: "Test City",
  text: "make a deal",
  visibility: "public",
  suggestion: suggestionByKind("treaty"),
  clarification: confirmedThread,
});
assert.equal(treatyMeta.feedEligible, true);
assert.equal(treatyMeta.costBand, "none");
assert.equal(treatyMeta.founding, false);

const foundingMeta = buildShellStructuredAction({
  uid: "u1",
  clientRequestId: "r3",
  cityId: null,
  cityName: null,
  text: "Found Lantern Bay",
  visibility: "public",
  suggestion: suggestionByKind("founding"),
  clarification: confirmedThread,
});
assert.equal(foundingMeta.founding, true);
assert.equal(foundingMeta.actingCityId, null);

// Blank / unmatched drafts suggest nothing; plain free text prices via GM.
assert.deepEqual(suggestForText(""), []);
assert.deepEqual(suggestForText("hello there friend"), []);
const plainMeta = buildShellStructuredAction({
  uid: "u1",
  clientRequestId: "r4",
  cityId: "city1",
  cityName: "Test City",
  text: "do a thing",
  visibility: "public",
  suggestion: null,
  clarification: confirmedThread,
});
assert.equal(plainMeta.costBand, "gm-prices");
assert.equal(plainMeta.suggestionKind, null);

// Realm clock: canonical anchor SY415.0 = 2026-12-28 00:00 PT
// (2026-12-28T08:00Z), +1 SY per 33 human days, all surfaces.
assert.equal(currentSY(new Date(Date.UTC(2026, 11, 28, 8))), 415);
assert.equal(Math.round(currentSY(new Date("2026-12-28T23:12:10-08:00")) * 100) / 100, 415.03);
assert.equal(
  Math.round(currentSY(new Date(Date.UTC(2027, 0, 30, 8)))),
  416
);

// GM stub: unconfigured, never resolves locally.
assert.equal(GM_RESOLUTION_STUB.configured, false);
assert.equal(GM_RESOLUTION_STUB.status, "pending-gm");

// No-drift clarification: vague/costly/targetless drafts get questions.
const vague = buildClarification({
  cityName: "Cascadia", text: "do something about them soon",
  visibility: "public", suggestion: suggestionByKind("war-declaration"),
});
assert.ok(vague.questions.some((q) => q.topic === "target"));
assert.ok(vague.questions.some((q) => q.topic === "permanence"));
assert.equal(vague.checklist.restatementConfirmed, false);
assert.equal(allAnswered(vague.questions), false);
const answered = vague.questions.map((q) => ({ ...q, answer: "Kelpington, capped, now." }));
assert.equal(allAnswered(answered), true);
assert.ok(restatementWithAnswers(vague.restatement, answered).includes("Clarified by the player"));
const clear = buildClarification({
  cityName: "Cascadia",
  text: "Offer Kelpington a kelp-for-timber trade pact for 5 years, no cost",
  visibility: "public", suggestion: suggestionByKind("treaty"),
});
assert.equal(clear.questions.length, 0);
assert.equal(secretMeta.clarification.humanConfirmed, true);

console.log("prompt-shell-harness: all assertions passed");
