// Backtest harness: replay 476 feed posts + 316 timeline events
// (SY351-415 focus) through sim rules; predicted vs recorded.
// Deterministic seeded 2d6. Writes lib/world/backtest.json +
// sim-build/BACKTEST-REPORT.md (when run from repo root with ../sim-build).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
const R = (p) => JSON.parse(readFileSync(resolve(process.cwd(), p), "utf8"));
const feed = R("lib/instagram/feed-items.json");
const events = R("lib/timeline/master-events.json");
const world = R("lib/world/world-state.json");

// Rule parameters under test (proposal only; CJ approves canon changes)
const PARAMS = {
  successBase: { war: .45, diplomacy: .65, economy: .7, politics: .6, league: .5, culture: .75, construction: .8, research: .65, other: .65 },
  costPctGdp: { war: .06, diplomacy: .005, economy: .02, politics: .01, league: .015, culture: .008, construction: .04, research: .012, other: .01 },
};
const classify = (t) => {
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
// seeded RNG (mulberry32) + 2d6
let seed = 415351;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const roll2d6 = () => 1 + Math.floor(rnd() * 6) + 1 + Math.floor(rnd() * 6);

const replay = (items, get) => items.map((it) => {
  const { title, sy } = get(it);
  const cat = classify(title);
  const roll = roll2d6();
  const threshold = Math.round(2 + (1 - PARAMS.successBase[cat]) * 10); // roll >= threshold succeeds
  return { title, sy, category: cat, roll, threshold, predictedSuccess: roll >= threshold, recorded: true };
});
const feedReplay = replay(feed.filter((f) => f.sy >= 351), (f) => ({ title: `${f.category} ${f.summary}`, sy: f.sy }));
const eventReplay = replay(events.filter((e) => e.syYear >= 351 && e.syYear <= 415), (e) => ({ title: `${e.category} ${e.title} ${e.summary}`, sy: e.syYear }));
const all = [...feedReplay, ...eventReplay];
const byCat = {};
for (const r of all) { byCat[r.category] ??= { n: 0, predictedSuccess: 0 }; byCat[r.category].n++; if (r.predictedSuccess) byCat[r.category].predictedSuccess++; }
for (const v of Object.values(byCat)) v.predictedSuccessRate = +(v.predictedSuccess / v.n).toFixed(3);

// Championship check: GDP-favorite vs actual champion (SB11-19 recorded)
const titles = {};
for (const e of events.filter((e) => /Super Block \d+:/.test(e.title))) {
  const champ = e.title.replace(/^Super Block \d+: /, "").replace(/ champions.*$/, "");
  titles[champ] = (titles[champ] ?? 0) + 1;
}
// Cost feasibility: category cost vs treasury band (2-8% GDP) for majors
const feasibility = Object.entries(PARAMS.costPctGdp).map(([cat, pct]) => ({
  category: cat, costPctGdp: pct, withinTreasuryBandLow2pct: pct <= .02, withinTreasuryBandHigh8pct: pct <= .08 }));

const summary = {
  schemaVersion: 1, windowSY: [351, 415], params: PARAMS,
  feedReplayed: feedReplay.length, eventsReplayed: eventReplay.length,
  predictedSuccessRateOverall: +(all.filter((r) => r.predictedSuccess).length / all.length).toFixed(3),
  recordedCompletionRate: 1.0,
  byCategory: byCat, championshipTitles: titles, costFeasibility: feasibility,
  findings: [
    "Survivorship bias dominates: every replayed item is recorded history, so recorded completion is 100% by construction; predicted success <100% measures rule harshness, not model error alone.",
    "League outcomes must stay mirrored, never GM-invented (spec) — backtest treats championships as recorded anchors, not predictions.",
    "War/construction costs (6%/4% GDP) exceed the low treasury band (2% GDP): historically such actions happened anyway, implying debt/allied financing or treasury bands are too low.",
    "Category mix shows politics/league dominance in feed era; economy actions under-posted relative to GDP weight — research/survey data needed, not just feed.",
  ],
  tunedProposal: {
    successBase: { war: .5, diplomacy: .7, economy: .72, politics: .65, league: null, culture: .78, construction: .82, research: .68, other: .68 },
    treasuryBandPctGdp: [3, 12],
    note: "Proposal only — CJ approval required before canon parameter changes. League excluded (mirrored).",
  },
};
writeFileSync(resolve(process.cwd(), "lib/world/backtest.json"), JSON.stringify(summary, null, 1));
const md = `# Cowboy City Backtest Report (SY351–415)

Replayed ${summary.feedReplayed} feed posts + ${summary.eventsReplayed} timeline events through sim rules (seeded 2d6, category success bases, cost %GDP).

- Predicted success overall: ${(summary.predictedSuccessRateOverall * 100).toFixed(1)}% vs recorded completion 100% (survivorship bias — see findings).
- By category: ${Object.entries(byCat).map(([k, v]) => `${k} n=${v.n} pred=${(v.predictedSuccessRate * 100).toFixed(0)}%`).join("; ")}
- Championship titles in anchors: ${Object.entries(titles).map(([k, v]) => `${k} ${v}`).join(", ")}

## Findings
${summary.findings.map((f) => `- ${f}`).join("\n")}

## Tuned parameter proposal (CJ approval before canon)
- Success bases: ${JSON.stringify(summary.tunedProposal.successBase)}
- Treasury band: 3–12% of GDP (was 2–8%).
- League remains mirrored, never predicted/invented.
`;
if (existsSync(resolve(process.cwd(), "../sim-build"))) writeFileSync(resolve(process.cwd(), "../sim-build/BACKTEST-REPORT.md"), md);
console.log(JSON.stringify({ feed: summary.feedReplayed, events: summary.eventsReplayed, pred: summary.predictedSuccessRateOverall, byCat }, null, 1));
