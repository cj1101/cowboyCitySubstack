/**
 * Prompt-shell structured suggestions (sim build Phase C).
 *
 * Pure, client-side keyword rules over the player's own words — no AI
 * call, no fetch, no Firestore read. A suggestion is an *offer* to
 * formalize what the text already implies (GM-DESIGN §5.2 step 3:
 * deal → treaty, promise → commitment, spend → budget line, threat →
 * ultimatum). It never rewrites the player's text and never changes
 * what is submitted unless the player accepts it; the submitted doc
 * still carries the prose verbatim as a free-text action, with the
 * accepted suggestion recorded as structured metadata for the GM.
 *
 * Categories mirror the /guide action catalog (Phase B).
 */

export type ShellVisibility = "public" | "secret";

/** Cost band vs city GDP (GM-DESIGN §3.2): the GM prices the exact
 * Rubars; the shell only shows the band the action class implies. */
export type CostBand =
  | "none"
  | "routine" // <1% of GDP
  | "major" // 1–10% of GDP
  | "generational" // >10% of GDP
  | "gm-prices"; // depends on terms the GM must read

export const COST_BAND_LABEL: Record<CostBand, string> = {
  none: "No direct cost",
  routine: "Routine (<1% of city GDP)",
  major: "Major (1–10% of city GDP)",
  generational: "Generational (>10% of city GDP, multi-year)",
  "gm-prices": "GM prices it from your terms",
};

export interface ShellSuggestion {
  /** Stable id recorded on the submitted doc, e.g. "treaty". */
  kind: string;
  label: string;
  /** /guide catalog category. */
  category: string;
  /** One line: what formalizing this means. */
  blurb: string;
  defaultVisibility: ShellVisibility;
  costBand: CostBand;
  /** In-world effort scale, from the guide catalog. */
  effort: string;
  /** What the GM will need / check, shown in the confirmation step. */
  gmChecks: string;
  /** Matched keywords, for ranking and for showing why it appeared. */
  matched: string[];
}

interface SuggestionRule extends Omit<ShellSuggestion, "matched"> {
  /** Word-boundary patterns; each match adds to the rank score. */
  patterns: RegExp[];
  /** Higher wins ties (e.g. secret beats generic when both match). */
  priority: number;
}

const RULES: SuggestionRule[] = [
  {
    kind: "secret-action",
    label: "Secret action",
    category: "Espionage & Secret Actions",
    blurb: "Kept between you and the GM — never in the public feed unless discovered in-world.",
    defaultVisibility: "secret",
    costBand: "gm-prices",
    effort: "Weeks–months",
    gmChecks: "Rolled against the target's counter-intelligence; execution and attribution roll separately. Espionage is how fog of war lifts: stats you see are reported-only until verified.",
    priority: 90,
    patterns: [/\bsecret(ly)?\b/, /\bspy\b/, /\bspies\b/, /\bspying\b/, /\binformant/, /\bsabotage\b/, /\bbribe/, /\bblackmail\b/, /\bcovert/, /\bundercover\b/, /\bassassin/, /\bcoup\b/, /\bquietly fund\b/, /\bno banners\b/, /\bdeniable\b/],
  },
  {
    kind: "treaty",
    label: "Treaty draft",
    category: "Diplomacy & Treaties",
    blurb: "Formalize the deal as a treaty — both parties confirm, then it lands on the Treaties page and the feed.",
    defaultVisibility: "public",
    costBand: "none",
    effort: "Weeks",
    gmChecks: "Parties, terms, and duration; nothing binds until the other side accepts.",
    priority: 80,
    patterns: [/\bdeal\b/, /\btreaty\b/, /\bpact\b/, /\balliance\b/, /\bnon-?aggression\b/, /\bpeace (deal|terms|treaty)\b/, /\bformalize\b/, /\bagreement\b/, /\bunion\b/, /\bbloc\b/],
  },
  {
    kind: "war-declaration",
    label: "War declaration",
    category: "War & Conflict",
    blurb: "Declare war with a casus belli and a war goal; treaty allies get called in.",
    defaultVisibility: "public",
    costBand: "major",
    effort: "Years",
    gmChecks: "Casus belli, war goal, forces your budget/population/readiness can actually field, upkeep.",
    priority: 85,
    patterns: [/\bdeclare war\b/, /\binvade\b/, /\binvasion\b/, /\battack\b/, /\bconquer\b/, /\bsiege\b/, /\bblockade\b/, /\braid\b/, /\bskirmish\b/, /\bmarch on\b/],
  },
  {
    kind: "ultimatum",
    label: "Ultimatum / embargo",
    category: "Diplomacy & Treaties",
    blurb: "A demand with a deadline and a stated consequence — or an embargo that cuts trade both ways.",
    defaultVisibility: "public",
    costBand: "routine",
    effort: "Days",
    gmChecks: "Demand, deadline (Settlement Years), and whether you'll enforce it when it expires.",
    priority: 70,
    patterns: [/\bultimatum\b/, /\bembargo\b/, /\bsanction/, /\bdemand\b/, /\bor else\b/, /\bthreaten/],
  },
  {
    kind: "project",
    label: "Building project",
    category: "Building & Infrastructure",
    blurb: "A funded project checked against GDP — a village cannot raise a wonder; a great city can.",
    defaultVisibility: "public",
    costBand: "major",
    effort: "Months–years",
    gmChecks: "Site, cost vs GDP band, construction time, overrun/sabotage risk on big builds.",
    priority: 60,
    patterns: [/\bbuild\b/, /\bconstruct/, /\blighthouse\b/, /\bbridge\b/, /\bwall/, /\broad/, /\bport\b/, /\bharbor\b/, /\bdistrict\b/, /\blandmark\b/, /\brebuild\b/, /\bdemolish\b/, /\bcanal\b/, /\bwonder\b/, /\binfrastructure\b/],
  },
  {
    kind: "marketplace",
    label: "Marketplace / commission",
    category: "Economy",
    blurb: "Buy, sell, list, or commission goods and services — commodities trade at real prices that move with supply, demand, and war.",
    defaultVisibility: "public",
    costBand: "gm-prices",
    effort: "Days–weeks",
    gmChecks: "Commodity, quantity, price vs market, counterparty, delivery route security; population and stockpiles bound what a city can supply.",
    priority: 62,
    patterns: [/\bbuy\b/, /\bsell\b/, /\bmarketplace\b/, /\bcommission\b.*\b(ship|building|statue|work|goods|armor|weapons?)\b/, /\bfor sale\b/, /\bpurchase\b/, /\b(grain|kelp|iron|timber|fish|wool|salt|oil|spice|horses?)\b.*\b(price|market|stock|supply|shortage)\b/],
  },
  {
    kind: "internal-politics",
    label: "Internal politics",
    category: "Elections & Governance",
    blurb: "Factions, council blocs, guilds, districts, succession fights — the deepest layer: your own city argues back, and population mood is simulated, not assumed.",
    defaultVisibility: "public",
    costBand: "routine",
    effort: "Weeks–years",
    gmChecks: "Which internal factions gain/lose, approval/stability/legitimacy movement, population response; reported stats may lag the truth (fog of war).",
    priority: 58,
    patterns: [/\bfaction/, /\bcouncil bloc\b/, /\bguild/, /\bdistrict/, /\bunrest\b/, /\bprotest/, /\bstrike\b/, /\bopposition\b/, /\bcoalition\b/, /\bpatronage\b/, /\bcensus\b/, /\bmigration\b/, /\bpopulation\b/],
  },
  {
    kind: "economy",
    label: "Economy / budget",
    category: "Economy",
    blurb: "Taxes, budget lines, trade, loans — revenue is bounded by GDP and the numbers must balance.",
    defaultVisibility: "public",
    costBand: "gm-prices",
    effort: "Weeks–annual",
    gmChecks: "Budget sums ≤ revenue + approved borrowing; trade gains scale with partner GDP.",
    priority: 60,
    patterns: [/\btax/, /\bbudget\b/, /\btrade\b/, /\btariff/, /\bl[eo]nd\b/, /\bborrow\b/, /\bloan\b/, /\binvest/, /\bcurrency\b/, /\bdevalue\b/, /\bmarket access\b/],
  },
  {
    kind: "commitment",
    label: "Logged commitment",
    category: "Elections & Governance",
    blurb: "A promise the GM logs with a deadline — keeping or breaking it moves approval.",
    defaultVisibility: "public",
    costBand: "none",
    effort: "Weeks",
    gmChecks: "What exactly is promised, to whom, and by when (Settlement Years).",
    priority: 55,
    patterns: [/\bpromise\b/, /\bpledge\b/, /\bcommit\b/, /\bswear\b/, /\bguarantee\b/, /\bendorse\b/],
  },
  {
    kind: "governance",
    label: "Governance",
    category: "Elections & Governance",
    blurb: "Elections, reforms, decrees, appointments — legitimacy is priced per path.",
    defaultVisibility: "public",
    costBand: "routine",
    effort: "Days–years",
    gmChecks: "Authority to do it, legitimacy cost, and whether you can lose (elections roll).",
    priority: 55,
    patterns: [/\belection/, /\bcampaign\b/, /\bdecree\b/, /\breform\b/, /\bconstitution\b/, /\bappoint/, /\bsuccession\b/, /\bheir\b/, /\bemergency powers\b/, /\bcouncil\b/],
  },
  {
    kind: "founding",
    label: "Found a city / colony",
    category: "Founding & Expansion",
    blurb: "Site, name, charter, City Requirements — new cities start village-scale (~1.5M Rubars GDP).",
    defaultVisibility: "public",
    costBand: "major",
    effort: "Years",
    gmChecks: "Site doesn't overlap a claimed core; sheriff/CJ approval of the assignment (manual at first).",
    priority: 75,
    patterns: [/\bfound\b/, /\bnew city\b/, /\bcolony\b/, /\bsettle\b/, /\boutpost\b/, /\bannex\b/, /\bsecede\b/, /\bcharter\b/],
  },
  {
    kind: "cascade",
    label: "Cascade (in-sim sport)",
    category: "Cascade (in-sim sport)",
    blurb: "Cascade is inside the sim: teams, contracts, and results are GM-adjudicated with dice.",
    defaultVisibility: "public",
    costBand: "routine",
    effort: "Season",
    gmChecks: "Team budget, contracts in Rubars, preparation decisions before fixtures.",
    priority: 65,
    patterns: [/\bcascade\b/, /\bcentennial cup\b/, /\bkinetic cycle\b/],
  },
  {
    kind: "rfl-reaction",
    label: "RFL reaction (mirrored only)",
    category: "RFL (mirrored only)",
    blurb: "The RFL is outside the sim — results are mirrored from Instagram, never invented. React in-character: parade, holiday, rivalry.",
    defaultVisibility: "public",
    costBand: "routine",
    effort: "Days",
    gmChecks: "Only your city's reaction is adjudicated; the match itself is never simulated or re-rolled.",
    priority: 65,
    patterns: [/\brfl\b/, /\bsuper block\b/, /\bcruisers\b/, /\bbrothers\b/, /\bcreamers\b/, /\bmonkeys\b/, /\bcavaliers\b/, /\bcorals\b/],
  },
  {
    kind: "market-research",
    label: "Paid market research",
    category: "Research",
    blurb: "Commission any research for a Rubar price — markets, prices, demand, rivals, feasibility. The GM/fabric runs it and the report is private to you unless you choose to share it.",
    defaultVisibility: "secret",
    costBand: "gm-prices",
    effort: "Days–weeks",
    gmChecks: "Scope of the question and the Rubar price, quoted before work begins; findings delivered privately to the buyer (public visibility = you share the report). Research verifies reported-only stats — fog of war is real until someone pays to lift it.",
    priority: 88,
    patterns: [/\bmarket research\b/, /\bcommission\b.*\b(research|report|study|survey)\b/, /\bpay\b.*\b(report|research|study)\b/, /\bresearch\b.*\b(market|prices?|demand|competitors?|rivals?)\b/, /\bmarket size\b/, /\bdemand for\b/, /\bfeasibility study\b/, /\bprice check\b/, /\bsurvey\b.*\b(consumers?|merchants?|buyers?)\b/, /\bhow much would\b/],
  },
  {
    kind: "research",
    label: "Research / expedition",
    category: "Research",
    blurb: "Fund scholars or send an expedition — breakthroughs roll against funding and time.",
    defaultVisibility: "public", // guide: either — player toggles
    costBand: "routine",
    effort: "Months–years",
    gmChecks: "Field, funding, duration; findings can leak to rivals.",
    priority: 50,
    patterns: [/\bresearch\b/, /\bexpedition\b/, /\bsurvey\b/, /\bexplore\b/, /\bscholars?\b/, /\barchive\b/, /\bthe gleam\b/],
  },
  {
    kind: "culture",
    label: "Culture & media",
    category: "Culture & Media",
    blurb: "Festivals, press, monuments, trials — cheap approval, long memory.",
    defaultVisibility: "public",
    costBand: "routine",
    effort: "Weeks",
    gmChecks: "Reach and credibility for press; whose history a monument tells.",
    priority: 45,
    patterns: [/\bfestival\b/, /\bholiday\b/, /\bparade\b/, /\bstatue\b/, /\bmonument\b/, /\bnewspaper\b/, /\bpamphlet\b/, /\bpropaganda\b/, /\btrial\b/, /\bprosecute\b/],
  },
  {
    kind: "negotiation",
    label: "Open negotiations",
    category: "Diplomacy & Treaties",
    blurb: "Message another ruler: what you want, what you offer, a deadline. Nothing binds until both accept.",
    defaultVisibility: "public",
    costBand: "none",
    effort: "Days",
    gmChecks: "Counterparty and terms; refusals and snubs are remembered.",
    priority: 40,
    patterns: [/\boffer\b/, /\bnegotiat/, /\bmessage\b/, /\bask\b.*\bfor\b/, /\bmediate\b/, /\bpropose\b/],
  },
];

/**
 * Rank suggestions for the current draft. Deterministic and cheap:
 * score = matched-pattern count, ties broken by rule priority.
 * Returns at most `limit`, best first. Empty for blank/short drafts.
 */
export function suggestForText(text: string, limit = 3): ShellSuggestion[] {
  const draft = text.trim().toLowerCase();
  if (draft.length < 4) return [];
  const scored: { suggestion: ShellSuggestion; score: number; priority: number }[] = [];
  for (const rule of RULES) {
    const matched: string[] = [];
    for (const pattern of rule.patterns) {
      const hit = draft.match(pattern);
      if (hit) matched.push(hit[0]);
    }
    if (matched.length === 0) continue;
    const { patterns: _patterns, priority, ...rest } = rule;
    void _patterns;
    scored.push({
      suggestion: { ...rest, matched },
      score: matched.length,
      priority,
    });
  }
  scored.sort((a, b) => b.score - a.score || b.priority - a.priority);
  return scored.slice(0, limit).map((entry) => entry.suggestion);
}

export function suggestionByKind(kind: string): ShellSuggestion | null {
  const rule = RULES.find((entry) => entry.kind === kind);
  if (!rule) return null;
  const { patterns: _patterns, priority: _priority, ...rest } = rule;
  void _patterns;
  void _priority;
  return { ...rest, matched: [] };
}
