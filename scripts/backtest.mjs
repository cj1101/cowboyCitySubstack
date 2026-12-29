// Backtest harness: replay feed posts + timeline events (SY351-415)
// through sim rules; predicted vs recorded. Deterministic seeded 2d6;
// the same roll is reused across variants so before/after differences
// come from parameters/classifier, not dice luck.
// Canon parameters: lib/world/calibration.json (single source; rationale
// in sim-build/CALIBRATION.md). Writes lib/world/backtest.json +
// sim-build/BACKTEST-REPORT.md (when ../sim-build exists).
// Fabric labeling: ambiguous items are flagged in labelingQueue;
// returned labels in lib/world/backtest-labels.json (id -> category)
// override the classifier on rerun.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
const R = (p) => JSON.parse(readFileSync(resolve(process.cwd(), p), "utf8"));
const feed = R("lib/instagram/feed-items.json");
const events = R("lib/timeline/master-events.json");
const economy = R("lib/world/economy.json");
const CAL = R("lib/world/calibration.json");
const labels = existsSync(resolve(process.cwd(), "lib/world/backtest-labels.json"))
  ? R("lib/world/backtest-labels.json") : {};

// Pre-calibration parameters/classifier, kept only for before/after.
const LEGACY = {
  successBase: { war: .45, diplomacy: .65, economy: .7, politics: .6, league: .5, culture: .75, construction: .8, research: .65, other: .65 },
};
const legacyClassify = (t) => {
  t = t.toLowerCase();
  if (/war|invad|attack|battle|nuke|siege|conquer|military/.test(t)) return "war";
  if (/treaty|alliance|summit|diplom|embargo|peace|negotiat/.test(t)) return "diplomacy";
  if (/super block|champion|league|season|cascade|stadium|team/.test(t)) return "league";
  if (/election|mayor|vote|council|trial|tribunal|execution|coup|regime/.test(t)) return "politics";
  if (/build|construct|found|open|launch|housing|infrastructure/.test(t)) return "construction";
  if (/trade|market|currency|gdp|bank|debt|tax|revenue|business|franchise/.test(t)) return "economy";
  if (/research|study|tech|vif|gleam|invent/.test(t)) return "research";
  if (/festival|art|music|film|press|news|culture|religion|cult/.test(t)) return "culture";
  return "other";
};

// Canon classifier: recorded category first; word-boundary keyword rules
// (legacy substrings matched toward/software/warning/Warpteau as "war",
// part/start as "art", etc.) for unmapped recorded categories and as a
// cross-check. Ambiguity is flagged for fabric labeling, not guessed away.
const KEYWORDS = [
  ["war", /\b(wars?|warfare|invad\w*|invasion|attack\w*|battles?|nuk\w*|siege|conquer\w*|military|bombard\w*|offensive|blockade|occupation)\b/],
  ["diplomacy", /\b(treat\w*|alliance|summit|diplom\w*|embargo|peace|negotiat\w*|ceasefire|charter)\b/],
  ["league", /\b(super block|champions?|championship|league|seasons?|cascade|stadium|playoffs?|rfl)\b/],
  ["politics", /\b(elections?|mayors?|votes?|voting|council|trials?|tribunal|executions?|coup|regime|constitution\w*|succession)\b/],
  ["construction", /\b(build\w*|construct\w*|founded|founding|opens?|opened|opening|launch\w*|housing|infrastructure|headquarters)\b/],
  ["economy", /\b(trade|markets?|currency|gdp|banks?|debt|tax\w*|revenue|business\w*|franchise|tariffs?)\b/],
  ["research", /\b(research\w*|study|studies|tech\w*|vif|gleam|invent\w*|laborator\w*|breakthrough)\b/],
  ["culture", /\b(festivals?|art|music|films?|press|news|culture|cultural|religion|religious|cult)\b/],
];
const RECORDED_MAP = CAL.classifier.recordedCategoryMap;
const keywordHits = (text) => {
  const t = text.toLowerCase();
  return KEYWORDS.map(([cat, re]) => [cat, (t.match(new RegExp(re, "g")) || []).length]).filter(([, n]) => n > 0);
};
const classify = (item) => {
  const hits = keywordHits(item.text);
  const keywordCategory = hits.length ? hits[0][0] : "other";
  if (labels[item.id]) return { category: labels[item.id], keywordCategory, conflictCategory: null, confidence: "fabric-labeled", reasons: [] };
  const mapped = RECORDED_MAP[item.recordedCategory];
  if (mapped) {
    const reasons = [];
    const conflict = hits.find(([c, n]) => c !== mapped && (n >= 2 || c === "war"));
    if (conflict) reasons.push("recorded-vs-keyword-conflict");
    return { category: mapped, keywordCategory, conflictCategory: conflict?.[0] ?? null, confidence: reasons.length ? "low" : "high", reasons };
  }
  const reasons = !hits.length ? ["unmapped-no-keyword-hit"] : hits.length > 1 ? ["unmapped-multi-hit"] : [];
  return { category: keywordCategory, keywordCategory, conflictCategory: null, confidence: reasons.length ? "low" : "medium", reasons };
};

// seeded RNG (mulberry32) + 2d6, one roll per item reused by all variants
let seed = 415351;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const roll2d6 = () => 2 + Math.floor(rnd() * 6) + Math.floor(rnd() * 6);
const threshold = (base) => Math.round(2 + (1 - base) * 10);
const realized = (base) => { // exact P(2d6 >= threshold)
  const th = threshold(base); let ok = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b >= th) ok++;
  return +(ok / 36).toFixed(3);
};

const items = [
  ...feed.filter((f) => f.sy >= 351).map((f) => ({
    id: f.id, source: "feed", sy: f.sy, recordedCategory: f.category,
    text: f.summary, legacyText: `${f.category} ${f.summary}`, excerpt: f.summary.slice(0, 160),
  })),
  ...events.filter((e) => e.syYear >= 351 && e.syYear <= 415).map((e) => ({
    id: e.key, source: "event", sy: e.syYear, recordedCategory: e.category,
    text: `${e.title} ${e.summary}`, legacyText: `${e.category} ${e.title} ${e.summary}`, excerpt: e.title.slice(0, 160),
  })),
].map((it) => ({ ...it, roll: roll2d6(), ...classify(it), legacyCategory: legacyClassify(it.legacyText) }));

const runVariant = (catOf, bases, { excludeLeague }) => {
  const byCat = {}; let n = 0, ok = 0;
  for (const it of items) {
    const cat = catOf(it);
    if (excludeLeague && (cat === "league" || bases[cat] == null)) continue;
    const success = it.roll >= threshold(bases[cat]);
    byCat[cat] ??= { n: 0, predictedSuccess: 0 };
    byCat[cat].n++; if (success) byCat[cat].predictedSuccess++;
    n++; if (success) ok++;
  }
  for (const v of Object.values(byCat)) v.predictedSuccessRate = +(v.predictedSuccess / v.n).toFixed(3);
  return { n, predictedSuccess: ok, predictedSuccessRate: +(ok / n).toFixed(3), byCategory: byCat };
};
const before = runVariant((it) => it.legacyCategory, LEGACY.successBase, { excludeLeague: false });
const classifierOnly = runVariant((it) => it.category, LEGACY.successBase, { excludeLeague: true });
const after = runVariant((it) => it.category, CAL.successBase, { excludeLeague: true });

// Fabric labeling queue: war conflicts first (highest-stakes misclass),
// then multi-hit, then no-hit. Chosen category is used meanwhile.
const priority = (it) => it.conflictCategory === "war" ? 0
  : it.reasons.includes("recorded-vs-keyword-conflict") ? 1
  : it.reasons.includes("unmapped-multi-hit") ? 2 : 3;
const labelingQueue = items.filter((it) => it.reasons.length)
  .sort((a, b) => priority(a) - priority(b) || a.sy - b.sy)
  .map((it) => ({
    id: it.id, source: it.source, sy: it.sy, excerpt: it.excerpt,
    recordedCategory: it.recordedCategory, keywordCategory: it.keywordCategory,
    chosenCategory: it.category, conflictCategory: it.conflictCategory, confidence: it.confidence, reasons: it.reasons, priority: priority(it),
  }));
const queueByReason = {};
for (const q of labelingQueue) for (const r of q.reasons) queueByReason[r] = (queueByReason[r] ?? 0) + 1;

// Cost feasibility: liquid treasury band + explicit debt financing.
const [bandLow, bandHigh] = CAL.treasuryBandPctGdp.map((p) => p / 100);
const debtHeadroom = (CAL.debtCeilingPctGdp - CAL.modeledDebtMidPctGdp) / 100;
const costFeasibility = Object.entries(CAL.costPctGdp).map(([cat, pct]) => ({
  category: cat, costPctGdp: pct,
  withinLiquidBandLow: pct <= bandLow, withinLiquidBandHigh: pct <= bandHigh,
  financingGapAtBandLowPctGdp: +Math.max(0, pct - bandLow).toFixed(3),
  financeableWithinDebtCeiling: pct <= bandHigh + debtHeadroom,
}));

// GDP closure: registered + unregistered legal + modeled shadow = GDP.
// Shadow is fog: realm-level modeled range only, no precise per-city
// public shadow figures. Unregistered legal balances the identity.
const shadow = CAL.institutionCoverage.shadowIllegal;
const res = economy.residuals;
const gdpTotal = res.reduce((s, r) => s + r.gdpRubarsSY395, 0);
const registeredTotal = res.reduce((s, r) => s + r.registeredInstitutionRevenueMid, 0);
const residualTotal = res.reduce((s, r) => s + r.unregisteredResidualRubars, 0);
const gdpClosure = {
  identity: CAL.institutionCoverage.gdpIdentity,
  citiesChecked: res.length,
  closesExactly: registeredTotal + residualTotal === gdpTotal,
  realmGdpRubars: gdpTotal,
  registeredInstitutionsRubars: registeredTotal,
  registeredSharePct: +(100 * registeredTotal / gdpTotal).toFixed(2),
  unregisteredResidualRubars: residualTotal,
  shadowIllegalModeled: {
    shareOfGdpNominal: shadow.modeledShareOfGdpNominal,
    shareOfGdpRange: shadow.modeledShareOfGdpRange,
    realmRubarsNominal: Math.round(gdpTotal * shadow.modeledShareOfGdpNominal),
    realmRubarsRange: shadow.modeledShareOfGdpRange.map((s) => Math.round(gdpTotal * s)),
    confidence: shadow.confidence, visibility: shadow.visibility,
    note: "Modeled component so GDP closes; sectors any/all per city lore; fog — realm range only, never precise public per-city shadow figures. Crime stats maximal (fog-tiered); corruption simulated (see calibration.json).",
  },
  unregisteredLegalRubarsNominal: residualTotal - Math.round(gdpTotal * shadow.modeledShareOfGdpNominal),
  note: "Components sum to GDP by construction: unregistered legal = residual - modeled shadow at any shadow share in range. Named-institution coverage grows via world scan/surveys/GM registration, shrinking unregistered legal.",
};

const titles = {};
for (const e of events.filter((e) => /Super Block \d+:/.test(e.title))) {
  const champ = e.title.replace(/^Super Block \d+: /, "").replace(/ champions.*$/, "");
  titles[champ] = (titles[champ] ?? 0) + 1;
}

const summary = {
  schemaVersion: 2, windowSY: [351, 415],
  calibration: "lib/world/calibration.json (canon; rationale sim-build/CALIBRATION.md)",
  params: { successBase: CAL.successBase, costPctGdp: CAL.costPctGdp, treasuryBandPctGdp: CAL.treasuryBandPctGdp, debtCeilingPctGdp: CAL.debtCeilingPctGdp },
  realizedSuccessProbability: Object.fromEntries(Object.entries(CAL.successBase).map(([k, v]) => [k, v == null ? null : realized(v)])),
  feedReplayed: items.filter((i) => i.source === "feed").length,
  eventsReplayed: items.filter((i) => i.source === "event").length,
  // Canon headline: non-league items only (league is mirrored, not predicted).
  predictedSuccessRateOverall: after.predictedSuccessRate,
  recordedCompletionRate: 1.0,
  byCategory: after.byCategory,
  beforeAfter: {
    note: "Same items, same seeded roll per item. before = legacy substring classifier + legacy bases, league included. classifierOnly = canon classifier + legacy bases, league excluded. after = canon classifier + canon bases, league excluded.",
    before, classifierOnly, after,
  },
  classifier: {
    approach: CAL.classifier.approach,
    legacyWarCount: items.filter((i) => i.legacyCategory === "war").length,
    canonWarCount: items.filter((i) => i.category === "war").length,
    recordedWarCount: items.filter((i) => i.recordedCategory === "war").length,
    fabricLabelsApplied: Object.keys(labels).length,
    labelingQueueCount: labelingQueue.length,
    labelingQueueByReason: queueByReason,
  },
  labelingQueue,
  costFeasibility, gdpClosure, championshipTitles: titles,
  findings: [
    "Survivorship bias dominates: every replayed item is recorded history, so recorded completion is 100% by construction; predicted success <100% measures rule harshness, not model error alone. Bases were therefore NOT fitted toward 100%.",
    "League outcomes stay mirrored, never GM-invented or predicted (spec); league is excluded from the canon predicted-success denominator.",
    "Legacy classifier overclassified war via substrings (toward/software/warning/Warpteau); canon classifier trusts the recorded category first and flags ambiguity for fabric labeling instead of guessing.",
    "War/construction costs (6%/4% GDP) exceed the low liquid-treasury band (2% GDP) but sit inside the high band (8%) and are debt/allied-financeable well within the 35% debt ceiling: borrowing is priced gameplay, not infeasibility.",
    "Success model is deterministic-first (state/decisions + maximal ripple consequences) with dice only for residual uncertainty on close margins; this backtest exercises the residual layer only, since historical deterministic state at action time is not recorded.",
    "GDP closes by identity: registered institutions are a small share; unregistered legal activity plus a modeled, fogged shadow/illegal component make up the residual. Coverage is the honest gap, not a number to fabricate away.",
  ],
};
writeFileSync(resolve(process.cwd(), "lib/world/backtest.json"), JSON.stringify(summary, null, 1));

const pct = (x) => `${(x * 100).toFixed(1)}%`;
const catTable = (v) => Object.entries(v.byCategory).sort((a, b) => b[1].n - a[1].n)
  .map(([k, c]) => `| ${k} | ${c.n} | ${pct(c.predictedSuccessRate)} |`).join("\n");
const md = `# Cowboy City Backtest Report (SY351–415)

Replayed ${summary.feedReplayed} feed posts + ${summary.eventsReplayed} timeline events through sim rules (seeded 2d6, same roll per item across variants). Canon parameters: \`lib/world/calibration.json\`; rationale: \`sim-build/CALIBRATION.md\`.

## Before / after

| Variant | n | Predicted success |
| --- | ---: | ---: |
| Before (legacy substring classifier, legacy bases, league included) | ${before.n} | ${pct(before.predictedSuccessRate)} |
| Classifier fix only (recorded-first, league excluded, legacy bases) | ${classifierOnly.n} | ${pct(classifierOnly.predictedSuccessRate)} |
| After (canon calibration) | ${after.n} | ${pct(after.predictedSuccessRate)} |

Recorded completion is 100% by construction (survivorship bias) — it is a ceiling, not a calibration target. League (RFL) is mirrored, never predicted, and is excluded from the canon denominator.

War classification: legacy ${summary.classifier.legacyWarCount} items vs canon ${summary.classifier.canonWarCount} (recorded war: ${summary.classifier.recordedWarCount}). The legacy substring rules matched toward/software/warning/Warpteau as "war".

### Canon by category

| Category | n | Predicted success |
| --- | ---: | ---: |
${catTable(after)}

### Legacy by category (before)

| Category | n | Predicted success |
| --- | ---: | ---: |
${catTable(before)}

## Fabric labeling queue

${labelingQueue.length} ambiguous/low-confidence items flagged in \`lib/world/backtest.json\` \`labelingQueue\` (${Object.entries(queueByReason).map(([k, v]) => `${k}: ${v}`).join("; ")}), war conflicts first. Fabric labels return as \`lib/world/backtest-labels.json\` (id → category) and override on rerun; ${Object.keys(labels).length} applied so far. Chosen categories are used meanwhile and marked low-confidence.

## Treasury / cost feasibility

Liquid treasury band ${CAL.treasuryBandPctGdp.join("–")}% of GDP (kept; widening rejected — see CALIBRATION.md); debt ceiling ${CAL.debtCeilingPctGdp}% of GDP, modeled debt mid ${CAL.modeledDebtMidPctGdp}%.
${costFeasibility.map((c) => `- ${c.category}: cost ${pct(c.costPctGdp)} GDP; within liquid low ${c.withinLiquidBandLow}, high ${c.withinLiquidBandHigh}; financing gap at band low ${pct(c.financingGapAtBandLowPctGdp)} GDP; debt-financeable within ceiling: ${c.financeableWithinDebtCeiling}.`).join("\n")}

## GDP closure / institution coverage

Identity: ${gdpClosure.identity}. Realm GDP ${gdpTotal.toLocaleString("en-US")} Rubars across ${res.length} cities; registered institutions ${registeredTotal.toLocaleString("en-US")} (${gdpClosure.registeredSharePct}%), unregistered residual ${residualTotal.toLocaleString("en-US")}; components sum to GDP exactly: ${gdpClosure.closesExactly}. Shadow/illegal economy is a modeled component at ${pct(shadow.modeledShareOfGdpNominal)} of GDP nominal (range ${shadow.modeledShareOfGdpRange.map(pct).join("–")}, realm ${gdpClosure.shadowIllegalModeled.realmRubarsRange.map((x) => x.toLocaleString("en-US")).join("–")} Rubars), confidence low, fog visibility — realm range only, never precise public per-city shadow figures. Unregistered legal activity (nominal ${gdpClosure.unregisteredLegalRubarsNominal.toLocaleString("en-US")} Rubars) balances the identity.

## Findings
${summary.findings.map((f) => `- ${f}`).join("\n")}

Championship titles in anchors (recorded, not predicted): ${Object.entries(titles).map(([k, v]) => `${k} ${v}`).join(", ")}
`;
if (existsSync(resolve(process.cwd(), "../sim-build"))) writeFileSync(resolve(process.cwd(), "../sim-build/BACKTEST-REPORT.md"), md);
console.log(JSON.stringify({
  before: before.predictedSuccessRate, classifierOnly: classifierOnly.predictedSuccessRate,
  after: after.predictedSuccessRate, afterN: after.n, byCat: after.byCategory,
  war: [summary.classifier.legacyWarCount, summary.classifier.canonWarCount],
  queue: labelingQueue.length, queueByReason, gdpCloses: gdpClosure.closesExactly,
}, null, 1));
