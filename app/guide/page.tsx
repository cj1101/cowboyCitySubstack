"use client";

/**
 * GM Guide (sim build Phase B): how to play + deep action catalog.
 * Fully static: content is compiled in, search/filter is client-side only,
 * no fetches, no Firestore reads — free-tier friendly by design.
 */
import { useMemo, useState } from "react";
import Link from "next/link";

type Visibility = "Public" | "Secret" | "Either";

interface Action {
  name: string;
  category: string;
  visibility: Visibility;
  effort: string;
  how: string;
  example: string;
  stakes: string;
}

const CATEGORIES = [
  "Diplomacy & Treaties",
  "War & Conflict",
  "Economy",
  "Building & Infrastructure",
  "Elections & Governance",
  "Cascade (in-sim sport)",
  "RFL (mirrored only)",
  "Research",
  "Espionage & Secret Actions",
  "Culture & Media",
  "Founding & Expansion",
] as const;

const ACTIONS: Action[] = [
  // Diplomacy
  { name: "Open negotiations", category: "Diplomacy & Treaties", visibility: "Either", effort: "Days", how: "Message another ruler through the prompt shell or Instagram DM. State what you want, what you offer, and a deadline in Settlement Years. The GM logs the offer; nothing binds until both sides accept.", example: "“Offer Kelpington a kelp-for-timber trade pact, 5 years, open talks.”", stakes: "Refusals and snubs are remembered. A public offer refused in public costs face." },
  { name: "Sign a treaty", category: "Diplomacy & Treaties", visibility: "Public", effort: "Weeks", how: "When a deal is struck, the shell suggests formalizing it as a treaty (trade, non-aggression, alliance, border, peace). Both parties confirm; it lands on the Treaties page and the feed.", example: "“Formalize our deal with Turtle Shores as a 10-year non-aggression treaty.”", stakes: "Treaties bind. Breaking one is a realm-wide event — the two Smurf Village Peace Treaties (SY312 clan peace; the Realm War treaty that founded the UR) still shape politics centuries later." },
  { name: "Form / join a bloc or union", category: "Diplomacy & Treaties", visibility: "Public", effort: "Years", how: "Propose a standing body with a charter: who votes, what it can decide, how members leave. The United Realm (UR) is the precedent — founded by treaty after the First Great Realm War.", example: "“Propose a Bay Cities customs union: shared tariffs, one vote each.”", stakes: "Blocs constrain your future moves and can drag you into others' wars." },
  { name: "Mediate a dispute", category: "Diplomacy & Treaties", visibility: "Public", effort: "Weeks", how: "Offer to arbitrate between two cities. The GM presents each side's stated terms; your proposed settlement needs both signatures to bind.", example: "“Offer to mediate the Birch Springs–Smurf Village border dispute.”", stakes: "Successful mediation buys prestige; a biased ruling buys enemies." },
  { name: "Issue an ultimatum / embargo", category: "Diplomacy & Treaties", visibility: "Public", effort: "Days", how: "State a demand, a deadline, and the consequence. Embargoes cut trade income for both sides, scaled by how much you actually trade.", example: "“Embargo Pig Kingdom iron until the raiders are handed over.”", stakes: "Ultimatums that expire unenforced teach the realm to ignore you." },
  // War
  { name: "Declare war", category: "War & Conflict", visibility: "Public", effort: "Years", how: "State your casus belli and war goal (territory, tribute, regime change, revenge). Allies get called in per treaty. The GM sets forces from your budget, population, and readiness — you cannot field an army you haven't paid for.", example: "“Declare war on the raider clans to secure the east road.”", stakes: "War is permanent-outcome territory: cities have fallen, a nuke has been lit (who lit it is still disputed), Season 20 was never crowned because the record pivots to war." },
  { name: "Campaign decisions (the dice layer)", category: "War & Conflict", visibility: "Either", effort: "Per engagement", how: "Each engagement: you choose stance (advance, hold, feint, raid, besiege, withdraw), commit forces, and spend supplies. The GM rolls dice modified by numbers, terrain, morale, preparation, and your decisions — decisions matter as much as the dice. Rolls are shown, never fudged.", example: "“Feint at the river crossing, main force through the hills, burn supplies rather than lose them.”", stakes: "Chance is real: a prepared underdog can win; a careless giant can bleed. Losses, deaths of named characters, and ruined districts persist." },
  { name: "Siege / blockade", category: "War & Conflict", visibility: "Public", effort: "Months–years", how: "Surround and starve rather than storm. Costs upkeep every month; the defender's stockpiles, relief allies, and your supply lines decide it as much as dice.", example: "“Blockade the harbor, let winter do the work.”", stakes: "Long sieges ruin the prize you're trying to take and sour neutral opinion." },
  { name: "Sue for peace / surrender terms", category: "War & Conflict", visibility: "Public", effort: "Weeks", how: "Offer or demand terms at any point. The GM weighs battlefield position, exhaustion, and home-front stability. Accepted terms become a treaty.", example: "“Offer peace: we keep the crossing, pay 20M Rubars reparations over 5 years.”", stakes: "Harsh terms plant the next war; generous ones can make a friend of an enemy." },
  { name: "Raid / border skirmish", category: "War & Conflict", visibility: "Either", effort: "Days–weeks", how: "Small, deniable-or-not violence: steal herds, burn a depot, test defenses. Cheaper than war, still rolled, still remembered.", example: "“Raid the smugglers' depot, no banners.”", stakes: "Raids escalate. Deniability fails on bad rolls — then it's your flag on the feed." },
  // Economy
  { name: "Set taxes & budget", category: "Economy", visibility: "Public", effort: "Annual", how: "Allocate your city's annual budget across military, building, research, culture, welfare, and reserves. Revenue is bounded by GDP (see the table below) — the GM rejects budgets the numbers can't carry.", example: "“Budget: 30% building, 20% military, 15% research, rest reserves.”", stakes: "Over-taxing shrinks growth and approval; deficit spending accrues debt with interest and creditors." },
  { name: "Trade agreement / market access", category: "Economy", visibility: "Public", effort: "Weeks", how: "Open a trade route or market pact. Gains scale with both economies and distance; the smaller partner usually gains proportionally more.", example: "“Open a trade route to Chess City, grain for finished goods.”", stakes: "Trade creates dependence — embargoes and wars then hurt you too." },
  { name: "Invest / lend / borrow", category: "Economy", visibility: "Either", effort: "Weeks", how: "Lend Rubars at interest, fund another city's project for a share, or borrow against future revenue. Terms are logged; defaults are public events.", example: "“Lend Birch Springs 5M Rubars at 6% over 10 years for their mill.”", stakes: "Genevieve's bribery ledger surfaced years later (SY407–410) and helped end a regime. Paper trails persist." },
  { name: "Tariffs, sanctions & smuggling policy", category: "Economy", visibility: "Public", effort: "Days", how: "Raise or cut tariffs, sanction a rival, or quietly tolerate smugglers. Each moves revenue, prices, and relations in opposite directions.", example: "“Cut harbor tariffs to undercut Turtle Shores.”", stakes: "Tariff wars are still wars; smuggling tolerance enriches criminals you may later need to fight." },
  { name: "Mint, devalue, or reform currency", category: "Economy", visibility: "Public", effort: "Months", how: "Rubars are the realm's money. A city can issue local scrip or devalue to escape debt — at the cost of trust, trade terms, and savings wiped out at home.", example: "“Issue harbor scrip redeemable in Rubars to fund the pier.”", stakes: "Monetary tricks are remembered by every merchant in the realm." },
  // Building
  { name: "Build a landmark / district", category: "Building & Infrastructure", visibility: "Public", effort: "Years", how: "Describe it, site it, fund it. Cost is checked against GDP: a village (avg GDP 1.5M Rubars) cannot raise a wonder; Cowboy City (3.7B) can. Construction takes in-world years and can stall, overrun, or be sabotaged.", example: "“Build a lighthouse and signal tower on the point, 40M Rubars over 3 years.”", stakes: "Buildings are polemic too: the Manifesto of the Recumbent's Katz's Deli and One World Trade helped split the realm. What you build says what you are." },
  { name: "Infrastructure: roads, ports, walls, water", category: "Building & Infrastructure", visibility: "Public", effort: "Years", how: "Unglamorous, decisive. Roads speed armies and trade; walls change siege math; water and housing decide whether population grows or sickens. New cities must follow the City Requirements book (kept in a chest on the sandbar at 0,0).", example: "“Pave the east road and dig wells in the new quarter.”", stakes: "Neglect compounds: housing expansion for all cities is a standing task of the realm." },
  { name: "Repair, expand, or demolish", category: "Building & Infrastructure", visibility: "Public", effort: "Months–years", how: "War damage, fire, and age degrade districts. Demolition is allowed — and permanent. The GM checks what (and who) is in the way.", example: "“Rebuild the burned market, wider streets this time.”", stakes: "Demolishing a beloved landmark is a political act, not a construction task." },
  { name: "Found a wonder / host a great work", category: "Building & Infrastructure", visibility: "Public", effort: "Decades", how: "Multi-year, multi-city projects: canals, great bridges, a realm archive. Needs partners, funding across elections, and luck.", example: "“Propose a canal linking the bay cities, costs shared by GDP.”", stakes: "Wonders outlive regimes — and unfinished ones outlive them louder." },
  // Governance
  { name: "Hold an election", category: "Elections & Governance", visibility: "Public", effort: "Months", how: "Announce offices, candidates campaign (promises are logged), the GM models turnout and sentiment from approval, economy, and events — then rolls. Genevieve was elected after the Realm War (late SY387) and ruled through the Era of Stagnation (SY387–410): elections have long shadows.", example: "“Call mayoral elections; I'll run on the harbor plan.”", stakes: "You can lose. Losing gracefully, disputing, or refusing to leave are all moves — with different prices." },
  { name: "Campaign: promise, debate, endorse", category: "Elections & Governance", visibility: "Public", effort: "Weeks", how: "Make specific promises (the GM tracks whether you keep them), debate rivals, endorse another city's candidate, or fund a campaign — openly or not.", example: "“Endorse the Chess City reform candidate; promise a trade pact if she wins.”", stakes: "Broken promises are campaign material for your opponents, forever." },
  { name: "Reform the government", category: "Elections & Governance", visibility: "Public", effort: "Years", how: "Change constitution, succession, council powers, term limits, franchise. Needs legitimacy: votes, decrees, or force — each path priced differently.", example: "“Replace the appointed council with an elected one, 4-year terms.”", stakes: "Regime acts echo: the Halloway Incident (~SY390) is still the reference point for overreach." },
  { name: "Decree / emergency powers", category: "Elections & Governance", visibility: "Public", effort: "Days", how: "Rule by decree when you hold the authority — fast, effective, and legitimacy-expensive. Emergency powers that never lapse become the regime.", example: "“Decree grain rationing until the harvest.”", stakes: "Genevieve's decrees and Final Directive are the cautionary tale. The feed remembers." },
  { name: "Succession & appointments", category: "Elections & Governance", visibility: "Either", effort: "Days", how: "Name heirs, ministers, generals, judges. Competence and loyalty are rolled traits, revealed over time. Dynastic names recur (the Thornes across centuries) — offices outlive people.", example: "“Appoint my harbor-master as minister of trade.”", stakes: "A bad general loses wars you would have won; a loyal one may not stay loyal." },
  // Cascade
  { name: "Field / fund a Cascade team", category: "Cascade (in-sim sport)", visibility: "Public", effort: "Season", how: "Cascade is INSIDE the simulation: the ancient sport codified under Mayor Vex (Centennial Cup, Grand Kinetic Cycle), revived ~SY390 with eight teams. You can found, fund, and manage a team; matches are simulated by the GM with dice and your preparation decisions.", example: "“Fund a Cascade team, hire for speed, train through the off-season.”", stakes: "Season 1: Suburbia Clowns beat the dominant Skybound Storm 70–62. Season 2: seventh-seed Cove Crushers (4–10) won it all. Favorites fall here too." },
  { name: "Host a Cascade season / cup", category: "Cascade (in-sim sport)", visibility: "Public", effort: "Years", how: "Bid to host, build venues, set format within the rulebook. Hosting brings visitors, money, and scrutiny.", example: "“Bid to host the next Centennial Cup; expand the arena.”", stakes: "A botched cup is a realm-wide embarrassment; a great one is soft power for a generation." },
  { name: "Recruit, trade, and develop players", category: "Cascade (in-sim sport)", visibility: "Either", effort: "Weeks", how: "Scout talent (including from villages and rival cities), offer contracts in Rubars, develop youth. Poaching stars is legal; how you do it is politics.", example: "“Scout the villages for Cascade talent; offer contracts, not bribes.”", stakes: "Contracts bind; stars age, get injured, and hold out." },
  // RFL
  { name: "RFL: follow, celebrate, trash-talk (mirrored)", category: "RFL (mirrored only)", visibility: "Public", effort: "—", how: "The RFL is OUTSIDE the simulation. Real results arrive via Instagram and are mirrored into the feed and chronology — the GM consumes them and NEVER invents RFL results, standings, or champions. You may react in-character: parades, mourning, rivalries, bets between rulers.", example: "“Hold a parade for the Cruisers; send the Brothers a crate of lemons.”", stakes: "Super Blocks anchor the calendar (SB11 SY382 … SB20 playoffs SY404, no champion crowned). SB18 has two champions and that is canon — nobody gets to tidy it up." },
  { name: "RFL: host watch parties / honor teams", category: "RFL (mirrored only)", visibility: "Public", effort: "Days", how: "Civic rituals around mirrored results: statues, renamed streets, holidays. These are sim actions with real approval/culture effects; the match itself is not simulated.", example: "“Declare a holiday for the Cavaliers' first title (SB15, 17–14 OT).”", stakes: "Honoring the wrong champion in a disputed season (SB18: Corals vs Creamers) is a diplomatic statement." },
  // Research
  { name: "Fund research", category: "Research", visibility: "Either", effort: "Years", how: "Pick a field — agriculture, medicine, engineering, navigation, the Gleam, Momentum — fund scholars, wait. Breakthroughs are rolled against funding and time; most progress is incremental, occasionally it isn't.", example: "“Fund physicians to study the Gleam; publish findings openly.”", stakes: "The Gleam epidemic shaped ancient Cascadia. Knowledge can save a city or arm a rival if it leaks." },
  { name: "Paid market research", category: "Research", visibility: "Secret", effort: "Days–weeks", how: "Commission any research for a Rubar price — market size, prices, demand, rivals, feasibility of a venture. The GM/fabric runs it, quotes the price before work begins, and delivers the report privately to the buyer; it stays private unless you choose to share it (marking the action public shares it).", example: "“Commission market research on kelp prices and demand in Turtle Shores; quote me in Rubars.” (secret)", stakes: "You pay for knowledge others don't have — and a leaked report tells rivals exactly what you're planning." },
  { name: "Expedition / exploration", category: "Research", visibility: "Either", effort: "Months–years", how: "Send ships, surveyors, or delvers: map coasts, find resources, recover relics. The GM rolls weather, encounters, and what is actually out there — within what the lore supports.", example: "“Survey the southeast coast for a harbor site.”", stakes: "Expeditions don't always come back. What they bring back can start a rush or a war." },
  { name: "Archive & chronicle", category: "Research", visibility: "Public", effort: "Ongoing", how: "Commission histories, preserve records, fund the timeline. Cities that keep records argue from evidence; cities that don't, argue from memory.", example: "“Fund a city archive; copy the treaty chest.”", stakes: "Realm History Chapters 6–12 are outline-only — gaps in the record are where disputes breed." },
  // Espionage
  { name: "Spy network / intelligence", category: "Espionage & Secret Actions", visibility: "Secret", effort: "Months", how: "Recruit agents, buy informants, intercept messages. Secret actions never appear in the public feed — only you and the GM see them, until they fail loudly. Success is rolled against the target's counter-intelligence.", example: "“Place an informant in the harbor office; report ship movements.” (secret)", stakes: "Caught spies are diplomatic incidents with names attached." },
  { name: "Sabotage / covert strike", category: "Espionage & Secret Actions", visibility: "Secret", effort: "Weeks", how: "Burn the depot, foul the well, cut the bridge — deniably. The GM rolls execution and attribution separately: you can succeed and still be caught.", example: "“Sabotage the siege engines before they march. No banners, no survivors' tales.” (secret)", stakes: "Attribution turns sabotage into a casus belli." },
  { name: "Bribery & blackmail", category: "Espionage & Secret Actions", visibility: "Secret", effort: "Weeks", how: "Buy officials, fund opposition, hold secrets over rivals. Effective, corrosive, and documented somewhere — ledgers surface.", example: "“Quietly fund the opposition newspaper.” (secret)", stakes: "Cassian Vance's single confession (SY410) broke a complicity built on exactly this. It ends regimes." },
  { name: "Counter-intelligence & secrecy hygiene", category: "Espionage & Secret Actions", visibility: "Secret", effort: "Ongoing", how: "Fund watchers, compartmentalize plans, feed false information. Raises the difficulty of every secret action against you.", example: "“Double the cipher clerks; rotate harbor schedules.” (secret)", stakes: "Paranoia has a budget line and an approval cost." },
  { name: "Assassination / coup support", category: "Espionage & Secret Actions", visibility: "Secret", effort: "Months", how: "The extreme end: remove a person or back a faction seizing power. Anything can happen with reasonable effort — including permanent outcomes — but the dice, the witnesses, and the succession crisis are all real.", example: "“Back the council faction; money and quiet promises only.” (secret)", stakes: "Executions end eras (SY410). Coups you fund own a piece of you forever." },
  // Culture
  { name: "Festivals, holidays & monuments", category: "Culture & Media", visibility: "Public", effort: "Weeks", how: "Found holidays, raise statues, name streets. Cheap approval and identity — and a statement about whose history counts.", example: "“Found a Founders' Day parade; statue of the first harbor-master.”", stakes: "Monuments to the wrong person get toppled in the next regime." },
  { name: "Press, pamphlets & propaganda", category: "Culture & Media", visibility: "Either", effort: "Days", how: "Publish newspapers, fund pamphleteers, spread a narrative — true, spun, or false. The GM tracks reach and credibility; exposed lies cost more than silence.", example: "“Publish a pamphlet on the tariff's benefits, signed by merchants.”", stakes: "The Manifesto of the Recumbent moved a civilization. Words are actions here." },
  { name: "Arts, faith & movements", category: "Culture & Media", visibility: "Public", effort: "Years", how: "Patronize artists, temples, schools of thought — or suppress them. Movements like the Cult of Concrete grow from patronage and grievance alike.", example: "“Endow a school of builders; open to all cities.”", stakes: "You can fund a movement; you cannot fully steer it." },
  { name: "Trials & justice", category: "Culture & Media", visibility: "Public", effort: "Months", how: "Prosecute corruption, war crimes, treason — with evidence the GM tracks. The Genevieve trials are the model: internal drama, public record, permanent verdicts.", example: "“Try the former treasurer on the ledger evidence, open court.”", stakes: "Show trials convict the regime in the eyes of the realm." },
  { name: "Buy / sell on the general marketplace", category: "Economy", visibility: "Either", effort: "Days–weeks", how: "The realm marketplace lists goods, services, and research — grain, kelp energy, timber, iron, shipping, mercenaries, surveys. Prices move with supply, war, and season; the GM quotes before anything binds. Example listings are precedents, not a fixed shop.", example: "“Buy 200 tonnes of Kelpington kelp-energy credits; sell our surplus timber.”", stakes: "Cornering a market works until it doesn't: embargoes, substitutes, and angry neighbors are all priced in eventually." },
  { name: "Commission a custom item or work", category: "Economy", visibility: "Either", effort: "Weeks–years", how: "Commission anything feasible and fair in-world — a bespoke ship, a machine, a survey, a work of art. The GM prices feasibility against realm-wide tech (one shared tech level; your city differs only in adoption), materials, and craftspeople.", example: "“Commission a shallow-draft survey boat, Vif-speed fittings if the tech allows.”", stakes: "Custom work is where money becomes capability — and where overreach becomes an expensive monument." },
  { name: "Borrow, lend, default, restructure", category: "Economy", visibility: "Either", effort: "Weeks–years", how: "Cities carry debt, credit ratings, and default risk (see /world). Borrowing is bounded by revenue and credit; interest, collateral, and covenants are logged. Default is a public event: credit collapses, creditors act, and restructuring is a negotiation, not a reset button.", example: "“Issue 50M Rubars of harbor bonds at market rate; offer the pier tolls as collateral.”", stakes: "Cheap credit built half the realm; the other half is still paying for it. Ledgers surface." },
  { name: "Verify reported stats (fog of war)", category: "Espionage & Secret Actions", visibility: "Secret", effort: "Weeks–months", how: "Public stats are reported-only: GDP, military strength, treasury bands are what the realm believes. Espionage and paid research verify the true figures — or catch a city cooking its books. The GM adjudicates from true state; you act on what you know.", example: "“Quietly verify Nether City's real economy; its GDP is blank in every sheet.” (secret)", stakes: "Acting on reported numbers against a city that lied is how invasions walk into walls." },
  { name: "Work your internal politics", category: "Elections & Governance", visibility: "Either", effort: "Ongoing", how: "Every city has internal factions — parties, syndicates, castes, movements — with interests that outlast rulers. Court them, split them, fund them, suppress them. Culture matters too: peoples have personalities, and compatibility (see /world) shapes how deals and unions actually feel.", example: "“Court the merchant-traders against the tradition council; promise route protection.”", stakes: "Genevieve's regime fell from inside. The faction you ignore is the one that writes your ending." },
  { name: "Population policy: births, migration, refugees", category: "Elections & Governance", visibility: "Public", effort: "Years", how: "Population is simulated: births, deaths, migration, and refugee flows respond to housing, food, safety, wages, and war. Open your gates, close them, subsidize families, recruit settlers — the numbers move over years, and so does your tax base and army pool.", example: "“Open refugee housing at the harbor; fast-track citizenship for craftspeople.”", stakes: "Cascadia's population fell to 20% in civil war. People are the economy; treat them as a stat and they leave." },
  { name: "Respond to a rare world event", category: "Research", visibility: "Public", effort: "Days–years", how: "Random world events happen — plague (the Gleam precedent), earthquake, a portal, a comet — but they are quite uncommon, never filler. When one lands, response speed, stockpiles, and prior preparation decide the damage; the GM rolls the event, you decide the answer.", example: "“Quarantine the harbor, open the granaries, send physicians before the panic spreads.”", stakes: "Rare does not mean fair. The cities that prepared for nothing in particular do best." },
  // Founding
  { name: "Found a new city (new players)", category: "Founding & Expansion", visibility: "Public", effort: "Years", how: "New players may found brand-new cities: pick a site, name it, write its founding charter, meet the City Requirements book, and survive the first years on a village-scale economy (~1.5M Rubars GDP) until trade and population grow. The founding split is the template: Evan City, then Coronado Springs, then Turtle Shores, then CJ City — each began as people leaving to build their own thing.", example: "“Found Lantern Bay on the southeast coast: fishing, a beacon, open charter.”", stakes: "New cities are fragile: neighbors, weather, debt, and being ignored are all existential. They are also how the realm grows." },
  { name: "Claim territory / settle a colony", category: "Founding & Expansion", visibility: "Public", effort: "Years", how: "Existing cities can settle outposts and colonies. Claims need settlers, supply, and either empty land or someone's permission — contested claims are diplomacy or war.", example: "“Settle a timber outpost upriver; 200 settlers, first winter stores.”", stakes: "Colonies demand independence eventually. Plan for the argument." },
  { name: "Annex / merge / secede", category: "Founding & Expansion", visibility: "Public", effort: "Years", how: "Absorb a village, merge two cities by treaty, or secede from a bloc or parent city. Legitimacy, compensation, and the losers' consent decide whether it's history or a war.", example: "“Offer Birch Springs union: shared council, debts assumed.”", stakes: "East and West Cowboy City (700M vs 3B GDP) show how unequal unions chafe." },
  { name: "Invite new rulers / grant a charter", category: "Founding & Expansion", visibility: "Public", effort: "Weeks", how: "Sponsor a new player's city with land, seed Rubars, or protection — for alliance, gratitude, or a buffer state. Terms are logged like any treaty.", example: "“Grant a charter and 3M Rubars seed to a new city on our border.”", stakes: "Protégés grow up. Sometimes into rivals." },
  // Beyond the catalog — examples, not limits (CJ dashboard phase)
  { name: "Invent a festival / holiday / ritual", category: "Culture & Media", visibility: "Public", effort: "Weeks", how: "Decisions are NOT limited to this guide — it is a starting point. Invent a civic ritual, a founding-day feast, a mourning custom; the GM prices it, models personality-compatibility and approval effects, and records it. Culture is simulated, so invented traditions compound.", example: "“Found Lantern Night: every household floats a light for the civil-war dead; fund it yearly.”", stakes: "Rituals outlive their inventors and can be captured by factions you dislike." },
  { name: "Commission a custom good, service, or institution", category: "Economy", visibility: "Either", effort: "Weeks–years", how: "The marketplace lists examples; anything feasible and fair in-world can be commissioned — a bespoke ship, a university, a courier guild, a new sport league. State purpose, budget, and who runs it; the GM checks feasibility against GDP/tech and logs the result as a building/institution with effects.", example: "“Commission a kelp-glass lighthouse lens works; 8M Rubars, guild-chartered.”", stakes: "Custom things have custom failure modes. Fairness is checked — no free wonders." },
  { name: "Create your own stat / index", category: "Research", visibility: "Either", effort: "Days", how: "Propose a new measure (harbor congestion, festival attendance, refugee integration) from the dashboard. It stays private until the GM verifies it is fair and viable in realm logic; verified stats can go public and power widgets for everyone.", example: "“Create stat: Port Throughput Index from reported ship calls and tariff receipts.”", stakes: "A stat defined over fog/private data will not be verified public. Fairness is paramount." },
  { name: "Design a widget / dashboard view", category: "Culture & Media", visibility: "Either", effort: "Minutes", how: "Ask the dashboard agent for any visualization — comparisons, heatmaps, your cities vs the realm. Preview, approve, save; share it to the widget marketplace, where it is public only after verification and curation.", example: "“Dashboard agent: heatmap of vibrancy and credit across all cities.”", stakes: "Widgets show reported data only; fog stays fog no matter how pretty the chart." },
  { name: "Set a multi-year plan (not a future order)", category: "Elections & Governance", visibility: "Public", effort: "Years", how: "Actions are unlimited but time-sensitive: you cannot order 'do this in 5 years', but you can plan toward completion in 5 years — milestones, funding tranches, contingencies. The GM tracks the plan and reports drift; each step still needs your present-tense decision.", example: "“Plan: harbor deepened by SY420 — survey now, dredge contract next year, review each spring.”", stakes: "Plans survive elections only if institutions, not just rulers, own them." },
  { name: "Borrow, restructure, or default", category: "Economy", visibility: "Either", effort: "Weeks", how: "Full debt system: borrow from cities or markets, credit ratings move with behavior, restructuring negotiates haircuts, default is a public event with contagion. A simplified overlay exists if the numbers overwhelm — the detailed ledger runs underneath regardless.", example: "“Refinance the harbor loan; offer creditors 80% over 15 years or a revenue share.”", stakes: "Credit is memory with interest. Default once, borrow dearly for a generation." },
  { name: "Adopt / spread technology", category: "Research", visibility: "Public", effort: "Years", how: "Tech is realm-wide; cities differ in adoption. License Checkmate computing, kelp energy, Whisper-Drive logistics — adoption costs money and retraining, and laggards feel it in trade and war.", example: "“License kelp-energy grid tech; retrain harbor crews over 3 years.”", stakes: "First adopters pay tuition for everyone; last adopters pay in relevance." },
  { name: "Personality diplomacy: match the ruler", category: "Diplomacy & Treaties", visibility: "Either", effort: "Days", how: "Culture and diplomacy run on personality compatibility: the same offer lands differently on a grind-culture mayor vs a communal-artist council. Research who you are dealing with (paid research, espionage, archives) and shape the approach.", example: "“Send the poet-envoy, not the admiral; frame the pact as a festival exchange.”", stakes: "Misread personalities turn win-win deals into insults — the record is full of both." },
  { name: "Insurance & hedging", category: "Economy", visibility: "Either", effort: "Weeks", how: "Buy cover against rare events, harvest failure, shipping loss, or war damage; sell cover if your treasury is deep. Premiums price your real exposure — research first.", example: "“Insure the grain fleet for storm season; cap payout at 30M Rubars.”", stakes: "Insurance converts catastrophe into a bill. Uninsured catastrophe converts into history." },
  { name: "Public works as politics: name, rename, memorialize", category: "Culture & Media", visibility: "Public", effort: "Days", how: "Rename streets, raise statues, memorialize the disputed dead, honor (or snub) a champion. Cheap in Rubars, expensive in meaning — approval and relations move accordingly.", example: "“Rename Harbor Row for the SY410 dead; invite Kelpington's mayor to speak.”", stakes: "SB18 has two champions; honoring one is a diplomatic act. Symbols are never free." },
];

const GDP: [string, string][] = [
  ["Cowboy City (West 3B / East 700M)", "3.7B"],
  ["Cascadia", "3.3B"],
  ["Evan City", "1B"],
  ["Chess City", "1B"],
  ["Turtle Shores", "600M"],
  ["Coronado Springs", "500M"],
  ["Heterostine", "400M"],
  ["Kelpington", "300M"],
  ["Homosrael", "80M"],
  ["Birch Springs", "50M"],
  ["Pig Kingdom", "33M"],
  ["Wythria", "12M"],
  ["Smurf Village", "10M"],
  ["Average village", "1.5M"],
];

const HOW_TO: { title: string; body: string[] }[] = [
  {
    title: "1. Your account, your cities",
    body: [
      "Everyone with a city has an account; one account can hold several cities, and you act as whichever city you select. City assignment is manual for now (ask the sheriff); self-serve Instagram linking comes later.",
      "New here? You don't need an old city — new players may found a brand-new one (see Founding & Expansion in the catalog).",
    ],
  },
  {
    title: "2. The prompt shell: say what you do",
    body: [
      "There is one way to act: plain language. Type what your city does — “offer Kelpington a trade pact”, “build a lighthouse”, “raid the depot, no banners” — and the Game Master (GM) adjudicates it against the rules, the numbers, and the dice.",
      "When your words imply something formal, the shell offers a structured suggestion: a deal becomes a treaty draft, a promise becomes a logged commitment, a budget becomes a budget. The GM then restates what it understood and asks follow-up questions about anything unclear — target, cost, visibility, timing. Nothing enters the simulation until you confirm the exact restatement; no drift, no guessing. The same applies to Instagram posts: the GM DMs the author until it's confirmed.",
      "Messages to other rulers go through the same shell and can travel by Instagram DM; automated messages from @real_cascadia are labeled as bot/situation messages, and replies flow back into the app.",
    ],
  },
  {
    title: "3. The feed is the public record",
    body: [
      "Consequences that affect others appear in the feed — declarations, treaties, results, scandals. Instagram posts from the realm's accounts appear here too (the full 476-post backfill is under Instagram), and approved app posts can go out to Instagram, deduped both ways.",
      "Secret actions never appear in the feed. Only you and the GM see them — until they fail, leak, or are confessed.",
    ],
  },
  {
    title: "4. Time: 33 days = 1 year, now is SY415",
    body: [
      "33 human days equal one realm year (Settlement Year). Now is SY415; Genevieve's execution was SY410; Super Block 20's playoffs were SY404. A human month of play is roughly a year of history — plan in years, not days.",
      "An RFL season is one in-world year with long off-seasons. Ancient history counts backward past zero: over 400 years Cowboy City was built, then the founders split — Evan City, Coronado Springs, Turtle Shores, then CJ City, which became Cascadia.",
    ],
  },
  {
    title: "5. Approval gates",
    body: [
      "At first, outbound Instagram posts and DMs need CJ's approval before they send — you'll see them queued rather than silently dropped. In-sim consequences the GM has adjudicated are not re-approved; the gate is about what leaves the app, not about your decisions.",
      "Anything irreversible in the real world (accounts, credentials, deletions) is never a game action.",
    ],
  },
  {
    title: "6. Public vs secret",
    body: [
      "Mark an action secret and it stays between you and the GM: espionage, bribery, covert strikes, quiet funding. Public actions build reputation and legitimacy; secret ones buy advantage at the price of exposure risk. The GM is neutral and privacy-respecting: your secrets are never leaked to other players by the GM — only discovered in-world, by rolls and evidence.",
    ],
  },
  {
    title: "7. Dice, decisions, permanence",
    body: [
      "Conflict and uncertainty are resolved with visible dice rolls, modified by preparation, numbers, terrain, morale — and your decisions, which matter as much as the dice. Anything can happen with reasonable effort, including permanent outcomes: cities fall, characters die, treaties bind, ledgers surface.",
      "The GM narrates within a rules layer: budgets must balance against real GDP, armies must be paid for, and the GM never invents RFL results — the league is outside the sim and mirrored from Instagram. Cascade, by contrast, is inside the sim and fully playable.",
    ],
  },
  {
    title: "8. Unlimited actions, endless sandbox",
    body: [
      "There is no action cap and no win condition. Act as often as you can plan — the only gate is time-sensitive planning: an action that needs a season takes a season, and the realm moves while it resolves. The sandbox is endless; consequences persist and become history.",
      "Unassigned cities are static NPCs: they hold their state until a ruler claims them or an adjudicated event moves them. Nobody's city drifts while they're away.",
    ],
  },
  {
    title: "9. Fog of war, debt, and the marketplace",
    body: [
      "Stats on /world are reported, private, or fog. Reported GDP (~SY395 snapshot) is what the realm believes; true treasuries, debts, and military strength are verified only by espionage or paid market research — any research, for a Rubar price, quoted before work begins.",
      "Debt and credit are real: ratings, interest, default risk, public defaults. The general marketplace trades goods, services, and research at moving prices, and custom commissions are priced on feasibility against the realm's shared tech level.",
    ],
  },
  {
    title: "10. Population, commodities, internal politics, culture",
    body: [
      "Population is simulated — births, migration, refugees — and commodities flow between cities that produce and cities that need. Inside your walls, factions pursue their own interests; outside, culture compatibility between peoples shapes whether a deal feels like a partnership or an occupation.",
      "Random world events are rare. When one hits, preparation you did for other reasons is what saves you.",
    ],
  },
  {
    title: "11. Simple view, maximal data, export everything",
    body: [
      "/world shows a simplified overlay first — GDP, team, stability, credit, vibrancy — with maximal stats one expand away, every figure labeled with visibility, source, and confidence. Unknown is shown as unknown; Nether City's GDP is blank in the source and nobody invents it.",
      "Export feed, timeline, cities, stats, and the action schema as CSV/JSON from /world, or drive everything from the CLI (scripts/sim-cli.mjs).",
    ],
  },
  {
    title: "12. Rare world events: the realm is not a news ticker",
    body: [
      "A few times per century of play at most — roughly one per Settlement Year, most years none — a major event shakes the realm: a Gleam resurgence, a Rubar shock, a portal surge, a refugee wave, a sporting fever. These are inspired only by the biggest real-world events (wars, elections, disasters, championships), adapted same-shape into realm terms with realm actors and places, and approved by CJ before they become canon. Real people and politics are never copied in.",
      "When one lands, it arrives in the feed with the numbers shown: severity, public dice, which cities are exposed and why, and a response window. Answer through the prompt shell like any action. Preparation is credited — reserves, stockpiles, diversified trade, mutual-aid treaties, and paid exposure research all count as modifiers. You cannot predict or cause these events; you can only be ready.",
    ],
  },
  {
    title: "13. Buildings: build it and the realm notices",
    body: [
      "Every named building in the realm is in the registry at /buildings — stadiums, restaurants, temples, houses, apartments — with its city, purpose, confidence, and simulated effects on population, jobs, food, happiness, and vibrancy. Build something in the world and, once the world is scanned, it is recognized, classified by the GM (owners may override), and its effects auto-apply; argue the stats with the GM if they look wrong.",
      "City borders are owner-authoritative but land is disputable and conquerable. A build stays private only if its owner clarifies that with the GM. World refreshes adapt to feed activity, using cheap block-count diffs to spot real changes before any rendering.",
    ],
  },
  {
    title: "14. The dashboard, widgets, and your own stats",
    body: [
      "Home is one realm-first dashboard (your cities marked ★): drag widgets, install from the widget marketplace, ask the dashboard agent to build a view, export/import layout presets. Everything visualizes reported data — detailed underneath for export and analysis, fog where the realm has not reported.",
      "You may create your own stats and share widgets, but fairness is extraordinarily important: nothing user-created goes public until the GM verifies it is fair and viable in realm logic. Private until verified, always.",
      "Found a bug? 'Report a bug' (footer) routes to #bug-fixes. Feature idea? 'Suggest a feature' queues it — CJ confirms before it reaches #swe-room or the pod queue.",
    ],
  },
];

export default function GuidePage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ACTIONS.filter((a) => {
      if (category !== "All" && a.category !== category) return false;
      if (!q) return true;
      return [a.name, a.category, a.how, a.example, a.stakes, a.visibility]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [query, category]);

  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="glass-panel p-6">
          <h1 className="text-3xl font-bold text-accent-gold">GM Guide — How to Play</h1>
          <p className="text-text-muted mt-2">
            Cowboy City is a living simulation: you rule a city in plain language, a neutral
            Game Master adjudicates with rules and dice, and the consequences become history.
            Short version first, then the deep catalog of everything you can attempt.
          </p>
          <p className="text-text-muted mt-2 text-sm">
            Start immersive: <Link href="/guide/story" className="hover:text-accent-gold underline">Running Your City (manual)</Link>,{" "}
            <Link href="/guide/books" className="hover:text-accent-gold underline">Guidebooks</Link>,{" "}
            <Link href="/guide/actions" className="hover:text-accent-gold underline">Confirmed actions &amp; consequences</Link>.{" "}
            Companion pages: <Link href="/play" className="hover:text-accent-gold underline">Prompt Shell (act now)</Link>,{" "}
            <Link href="/data?view=timeline" className="hover:text-accent-gold underline">Timeline</Link>,{" "}
            <Link href="/instagram" className="hover:text-accent-gold underline">Instagram feed</Link>,{" "}
            <Link href="/treaties" className="hover:text-accent-gold underline">Treaties</Link>,{" "}
            <Link href="/guide#information" className="hover:text-accent-gold underline">Information</Link>.
          </p>
        </div>

        {HOW_TO.map((section) => (
          <section key={section.title} className="glass-panel p-6">
            <h2 className="text-xl font-bold text-accent-gold">{section.title}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph.slice(0, 32)} className="text-text-muted mt-2">{paragraph}</p>
            ))}
          </section>
        ))}

        <section className="glass-panel p-6">
          <h2 className="text-xl font-bold text-accent-gold">The economy in real numbers (Rubars)</h2>
          <p className="text-text-muted mt-2">
            The realm&apos;s GDP snapshot (~SY395, pre-collapse) totals about{" "}
            <strong>11 billion Rubars</strong>; Cowboy City and Cascadia hold nearly two-thirds
            between them. These numbers constrain play: your annual budget is a slice of GDP,
            a project costing more than ~10% of GDP is a generational undertaking, and a
            village cannot field what a great city can. Nether City is blank in the sheet —
            its economy is genuinely unknown, which is its own kind of power.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 mt-3">
            {GDP.map(([city, gdp]) => (
              <p key={city} className="text-sm flex justify-between gap-4">
                <span className="text-text-muted">{city}</span>
                <span className="font-bold text-accent-gold">{gdp}</span>
              </p>
            ))}
          </div>
          <p className="text-text-muted mt-3">
            Fairness rules (canon calibration, one source for every city): the same
            success bases, liquid treasury band (2–8% of GDP, with debt-financed
            major actions up to a 35%-of-GDP ceiling), and rules apply to everyone —
            no incumbent or size bonus. Outcomes are mostly deterministic:
            your state, preparation, and decisions decide, consequences ripple
            through neighbors, markets, crime, and corruption (both simulated),
            and dice cover only the residual uncertainty in close calls. RFL
            results are mirrored, never rolled. GDP always closes: registered
            institutions plus unregistered legal activity plus a modeled,
            fogged shadow economy.
          </p>
        </section>

        <section className="glass-panel p-6">
          <h2 className="text-2xl font-bold text-accent-gold">Action catalog</h2>
          <p className="text-text-muted mt-2">
            Everything below is attemptable through the prompt shell — and decisions are NOT limited to this guide. It is a starting point to imagine from: the catalog is a menu of
            precedents, not a cage: if it can be attempted with reasonable effort, describe it
            and the GM will price it, roll it, and record it.
          </p>
          <div className="mt-4 space-y-3">
            <input
              className="form-input w-full"
              type="search"
              placeholder="Search actions… (try “treaty”, “secret”, “Cascade”, “election”)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search actions"
            />
            <div className="flex flex-wrap gap-2">
              {["All", ...CATEGORIES].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`btn text-sm px-3 py-1 ${category === c ? "" : "btn-secondary"}`}
                  aria-pressed={category === c}
                >
                  {c}
                </button>
              ))}
            </div>
            <p className="text-text-muted text-sm">
              {filtered.length} of {ACTIONS.length} actions
              {category !== "All" ? ` in ${category}` : ""}
              {query.trim() ? ` matching “${query.trim()}”` : ""}.
            </p>
          </div>
        </section>

        {filtered.map((action) => (
          <article key={action.name} className="glass-panel p-5">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h3 className="text-lg font-bold">{action.name}</h3>
              <span className="text-xs uppercase tracking-wide text-accent-gold">{action.category}</span>
              <span className="text-xs text-text-muted">
                {action.visibility} · {action.effort}
              </span>
            </div>
            <p className="text-text-muted mt-2">{action.how}</p>
            <p className="mt-2 text-sm italic">Prompt: {action.example}</p>
            <p className="text-text-muted mt-2 text-sm">
              <strong className="text-accent-gold">Stakes:</strong> {action.stakes}
            </p>
          </article>
        ))}

        {filtered.length === 0 && (
          <section className="glass-panel p-6">
            <p className="text-text-muted">
              No catalog action matches. That doesn&apos;t mean it can&apos;t be attempted —
              describe it in the prompt shell and the GM will price it.
            </p>
          </section>
        )}

        <section className="glass-panel p-6">
          <h2 className="text-xl font-bold text-accent-gold">The GM&apos;s promises</h2>
          <ul className="text-text-muted mt-2 space-y-1 list-disc pl-5">
            <li><strong>Neutral:</strong> no favorites, no thumb on the dice, rolls shown.</li>
            <li><strong>Private:</strong> secret actions stay secret unless discovered in-world.</li>
            <li><strong>Bound by numbers:</strong> budgets, GDP, and logistics constrain narration.</li>
            <li><strong>Bound by canon:</strong> the chronology stands; disputed things stay disputed.</li>
            <li><strong>RFL is mirrored, never invented; Cascade is played.</strong></li>
            <li><strong>Permanent:</strong> consequences persist and become the next era&apos;s history.</li>
          </ul>
        </section>
        <section id="information" className="glass-panel p-6">
          <h2 className="text-xl font-bold text-accent-gold">Information &amp; lore documents</h2>
          <p className="text-text-muted mt-2 text-sm">Master chronology, Instagram summary, and timeline visuals — formerly the Information tab, now part of the Guide.</p>
          <ul className="mt-2 space-y-1 text-sm">
            <li><a className="underline hover:text-accent-gold" href="https://docs.google.com/document/d/18KTJgBiimBiG0KtTx75OUTvubOIcrTkW7DEST2H4U0Y/edit?usp=drivesdk" target="_blank" rel="noreferrer">Master Chronology of the Lore (Google Doc) ↗</a></li>
            <li><a className="underline hover:text-accent-gold" href="https://docs.google.com/document/d/1F9rjwCAuz625cFfer_hdFVwy1QCFHM1-/edit?usp=drivesdk" target="_blank" rel="noreferrer">Instagram — Massive Summary and Timeline (Google Doc) ↗</a></li>
            <li><Link className="underline hover:text-accent-gold" href="/data?view=timeline">Timeline in this app</Link></li>
          </ul>
        </section>
      </div>
    </div>
  );
}
