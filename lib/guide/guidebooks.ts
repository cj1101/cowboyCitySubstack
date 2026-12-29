/**
 * Guide library (CJ guide phase): the story-like simple guide + specialized
 * guidebooks. Pure static content — no I/O, free-tier friendly.
 * The story guide teaches city management in narrative context; each chapter
 * ends with the prompt-shell moves it just taught. Guidebooks go deep per
 * domain and point at the confirmed-actions registry (/guide/actions), where
 * every action lists its potential consequences and the exact data fields
 * that can change. Decisions are NOT limited to these books.
 */

export interface StoryChapter {
  title: string;
  paragraphs: string[];
  /** Simple one-line prompt examples. */
  tryIt: string[];
  /** Detailed worked examples: prompt + what happens numerically/qualitatively. */
  detailedExamples: { prompt: string; happens: string }[];
  guidebook?: string;
}

export const STORY_GUIDE: { title: string; intro: string; chapters: StoryChapter[] } = {
  title: "Running Your City — the immersive manual",
  intro:
    "No narrator. You are the ruler, this is your city, and every scene below is a decision you will actually face — written as it feels to face it, with the exact words to type and the numbers that move. Simple examples first, detailed worked examples after. It is an instruction manual you live inside.",
  chapters: [
    {
      title: "1 — You wake up mayor",
      paragraphs: [
        "The harbor smells of kelp and tar. The treasury holds more promises than Rubars. The Game Master never sleeps: neutral, privacy-respecting, bound by the numbers. You speak in plain language; the GM restates what it understood, asks about anything unclear, and acts only after you confirm the exact restatement. No drift — that confirmation habit protects you more than any wall.",
        "Your city is a slice of a realm worth roughly 11 billion Rubars of GDP, most of it held by Cowboy City (3.7B) and Cascadia (3.3B); an average village runs about 1.5M. Time runs fast: 33 human days make one Settlement Year, now is SY415. A month of your life is a year of your city's. Plan in years.",
        "Look before you leap. Your dashboard is realm-first, your cities marked ★. Some figures are reported, some fog. Fog is what the realm does not know; lifting it costs Rubars, spies, or patience — and every figure carries source and confidence so you always know which kind of number you are holding.",
      ],
      tryIt: ["“Show my city's reported stats and what is fog.”", "“What can my treasury actually afford this year?”"],
      detailedExamples: [
        { prompt: "“Commission market research on my harbor's real trade volume; quote me in Rubars.” (secret)", happens: "GM quotes a price first (research is paid, private). You confirm, pay from treasury, and receive verified figures: fog fields become known-to-you, rivals learn nothing. Numeric: treasury down by the quote; qualitative: you now plan against truth while others plan against your reported numbers." },
        { prompt: "“Summarize my city's position: money, people, neighbors, risks.”", happens: "GM answers from reported state only — GDP, treasury band (healthy = 2–8% of GDP liquid), credit, stability, factions, active situations — and names what it cannot see. Nothing is submitted to the simulation; questions are free." },
      ],
      guidebook: "economy",
    },
    {
      title: "2 — Money is a story you must balance",
      paragraphs: [
        "The harbor-master wants a deeper pier. The council wants lower taxes. The granary wants filling before winter. The budget is a slice of GDP and the GM rejects budgets the numbers cannot carry. Every institution earns — boat shop to tech giant — split tourist versus local: tourist money is weather, local money is climate. Production workflows, trade routes, and material flows connect your producers to their customers; embargoes bite along those exact lines.",
        "Debt is real: interest, credit ratings, default risk, public defaults. GDP always closes — registered institutions plus unregistered legal activity plus a modeled, fogged shadow economy. Fairness calibration is identical for every city: same success bases, same treasury band, no incumbent bonus.",
      ],
      tryIt: ["“Budget: 30% building, 20% food security, 15% harbor, rest reserves.”", "“Cut harbor tariffs for one year; report traffic and revenue change.”"],
      detailedExamples: [
        { prompt: "“Issue harbor bonds against pier tolls; keep total debt under 10% of GDP.”", happens: "GM prices the bonds from your credit rating and revenue; debtBandRubars and annual interest rise, treasury fills now, future budgets carry the service cost. Qualitative: creditors read the feed — a later default is a public event with contagion to your rating and neighbors' willingness to lend." },
        { prompt: "“Subsidize the boat shops through winter; 2% of GDP, review in spring.”", happens: "Institution revenue and employment hold instead of dipping; treasury/reserves fall by the subsidy; approval among harbor factions rises. Ripple: supplier sectors (timber, sailcloth) keep orders; shadow repair yards lose the desperation trade." },
      ],
      guidebook: "economy",
    },
    {
      title: "3 — Neighbors are weather you can talk to",
      paragraphs: [
        "You need timber; the upriver towns need salt fish. Negotiate in plain words — want, offer, deadline in Settlement Years. When a deal forms, the shell suggests formalizing it as a treaty; both sides confirm exact wording; it lands on the Treaties page and in the feed, where consequences affecting others always land. Blocs like the United Realm constrain future moves and can drag you into others' wars.",
        "Personalities matter: the same offer that delights a communal-artist council insults a grind-culture mayor. Culture compatibility is a number here and behaves like one. Research who you are dealing with before you deal.",
      ],
      tryIt: ["“Offer the upriver towns a five-year timber-for-fish trade pact; open talks.”", "“Mediate the border dispute; propose terms both sides can sign.”"],
      detailedExamples: [
        { prompt: "“Formalize our deal as a treaty: shared tariffs, one vote each, exit clause, ten years.”", happens: "Treaty record created; compatibility and trade-flow values update; material flows reroute along the pact. Qualitative: breaking it later is a realm-wide event — the two Smurf Village Peace Treaties still shape politics centuries on." },
        { prompt: "“Embargo Pig Kingdom iron until the raiders are handed over.”", happens: "Trade income falls for both sides scaled by actual flow volume; iron prices rise at home; shadow smuggling share grows. If the deadline passes unenforced, your future ultimatums are discounted realm-wide." },
      ],
      guidebook: "diplomacy-war",
    },
    {
      title: "4 — Build things that say who you are",
      paragraphs: [
        "Build a lighthouse and ships live. Build housing and people come. Every named building enters the registry — purpose, signs, effects on population capacity, jobs, GDP, food, happiness, vibrancy. A new restaurant is recognized, classified by the GM (you may override), effects auto-apply, and you may argue the stats. Unregistered builds prompt a clarification DM before implementation; private builds stay off the public map only if you clarify that with the GM.",
        "Construction costs Rubars and in-world years; a village cannot raise a wonder. Buildings also argue: the Manifesto of the Recumbent's Katz's Deli and One World Trade helped split a civilization. The neutral builder agent deliberates design with you — style fusion back-and-forth, design held entirely by you — then, with GM and owner approval, builds it in the Minecraft realm. Cost and build time are real; in Minecraft the bottleneck is build speed, and the sim honors that.",
      ],
      tryIt: ["“Build a lighthouse and signal tower on the point, funded over three years.”", "“Builder: design a market hall in our city's style; show me before we build.”"],
      detailedExamples: [
        { prompt: "“Rebuild the burned market: wider streets, housing above shops, 6% of GDP over two years.”", happens: "Treasury falls in tranches; registry gains market + housing entries; jobs and population capacity rise on completion, vibrancy and tourist spend follow. Qualitative: displaced stallholders and the tradition faction react to the wider streets — approval moves both ways." },
        { prompt: "“Found a restaurant row by the harbor; lease plots to local cooks first.”", happens: "New institutions with tourist/local revenue split modeled; employment and visitor spend rise; food supply chains tighten (prices up until workflows adjust). Villager chatter notices before the statisticians do." },
      ],
      guidebook: "building",
    },
    {
      title: "5 — People move, and that is the economy",
      paragraphs: [
        "Population is simulated: births, deaths, migration, refugees, commuters, tourists with origins and destinations, citizens with workplaces. Housing, food, safety, wages, and war move the numbers over years — and with them your tax base and army pool. Cascadia once fell to a fifth of its population in civil war; nobody who reads the chronology treats people as a mere stat.",
        "Inside your walls, factions pursue interests that outlast rulers. Approval, legitimacy, stability are numbers with faces. Elections are modeled from sentiment and events, promises are logged, and you can lose. Genevieve was elected after the Realm War and ruled the Era of Stagnation — elections have long shadows.",
      ],
      tryIt: ["“Open refugee housing; fast-track citizenship for craftspeople.”", "“Hold mayoral elections; I'll run on the harbor plan.”"],
      detailedExamples: [
        { prompt: "“Subsidize family housing near the workshops; target young households.”", happens: "Population range and housing occupancy rise over years; labor supply grows; treasury carries the subsidy; approval rises among families, dips among taxpayers who fund it. Ripple: school and food demand follow the children." },
        { prompt: "“Court the merchant-traders against the tradition council; promise route protection.”", happens: "Faction strengths and your approval composition shift; trade policy becomes easier, cultural policy harder. Qualitative: the faction you ignore is the one that writes your ending — regimes fall from inside." },
      ],
      guidebook: "politics",
    },
    {
      title: "6 — Secrets, spies, and the price of knowing",
      paragraphs: [
        "A rival's reported GDP looks too smooth. Espionage and paid research lift fog; secret actions never appear in the feed — only you and the GM know, until failure, leak, or confession. Execution and attribution roll separately: you can succeed and still be caught. The bribery ledger that surfaced against Genevieve and Cassian Vance's single SY410 confession are the standing warnings: paper trails persist, secrets have half-lives.",
        "Your own shadow is simulated too: smuggling, unlicensed gambling, black-market medicine, tax evasion — estimated publicly with wide error bars, true value fogged. Crime and corruption leak money and legitimacy. Fewer dice, more ripples: most outcomes are deterministic consequences of state and decisions, chance only in close calls.",
      ],
      tryIt: ["“Quietly verify the rival's real economy.” (secret)", "“Fund counter-intelligence: cipher clerks, rotated schedules.” (secret)"],
      detailedExamples: [
        { prompt: "“Place an informant in the rival harbor office; report ship movements.” (secret)", happens: "Ongoing cost from treasury; you gain private verified flow data; each year carries exposure risk against their counter-intelligence. If caught: diplomatic incident with names attached, compatibility and approval fall, feed gets the story." },
        { prompt: "“Crack down on harbor smuggling; publish the seized-goods ledger.”", happens: "Shadow share and crime index fall if enforcement is funded; legal tariff revenue rises; smuggler factions and bribed officials push back — corruption either drops or adapts. Qualitative: publishing the ledger buys legitimacy and makes enemies list themselves." },
      ],
      guidebook: "research-espionage",
    },
    {
      title: "7 — Sport, spectacle, and soft power",
      paragraphs: [
        "Cascade is inside the simulation: the ancient sport revived around SY390, eight teams, matches adjudicated from preparation, contracts, and dice. Seventh seeds have won it all; favorites fall. A cup run is cheaper than a war and remembered almost as long.",
        "The RFL is outside: real results mirrored from Instagram, never invented by the GM. Super Blocks anchor the calendar; SB18 has two champions and that is canon. Your parades, holidays, and lemons sent to rivals are sim actions; the match itself is not simulated. Symbols are never free.",
      ],
      tryIt: ["“Fund a Cascade team; scout villages for speed, contracts not bribes.”", "“Declare a holiday for the champions; invite the rival mayor.”"],
      detailedExamples: [
        { prompt: "“Bid to host the next Cascade cup; expand the arena first.”", happens: "Construction cost and registry effects now; tourist flows and institution revenue spike in cup year; vibrancy and approval follow performance. A botched cup is realm-wide embarrassment; a great one is generational soft power." },
        { prompt: "“Honor both SB18 champions with twin statues.”", happens: "Small cost, real signal: compatibility rises with both camps, purists on each side grumble. Qualitative diplomacy at statue prices — disputed stays disputed, and you look like the adult in the realm." },
      ],
      guidebook: "sports",
    },
    {
      title: "8 — When the realm shakes",
      paragraphs: [
        "Rarely — at most about once a Settlement Year, most years never — a major event shakes the realm: adapted same-shape from the biggest real-world shocks, approved before canon, indifferent to your plans. Granaries, reserves, diversified trade, insurance, and mutual-aid treaties are suddenly the whole game. Preparation done for other reasons is what saves you.",
        "War is decisions plus dice: stance, supply, terrain, morale, preparation — and permanence. Cities fall, characters die, land is conquered, borders move. A nuke was lit once; who lit it is still disputed. Season 20 was never crowned because the record pivots to war. Sue for peace from strength and make terms generous enough to become a treaty instead of a grudge.",
      ],
      tryIt: ["“Quarantine the harbor, open granaries, send physicians early.”", "“Hold the crossing, feint at the river, burn supplies rather than lose them.”"],
      detailedExamples: [
        { prompt: "“Offer peace: we keep the crossing, reparations over five years, border treaty.”", happens: "GM weighs battlefield position, exhaustion, home-front stability. Accepted terms become a treaty; reparations move treasury bands both ways for years; refugee flows reverse. Harsh terms plant the next war in the compatibility matrix." },
        { prompt: "“Insure the grain fleet and stockpile two years of reserves.”", happens: "Premiums and storage cost now; when the rare event lands, damage converts to a bill instead of a famine. Numeric: treasury down small, catastrophe loss capped; qualitative: your approval survives the shock that ends neighbors." },
      ],
      guidebook: "diplomacy-war",
    },
    {
      title: "9 — The endless part",
      paragraphs: [
        "No win condition, no action cap. Commission custom works, invent festivals, create your own stats (private until GM-verified fair), ask the dashboard agent for any widget, export everything as CSV/JSON, drive it from the CLI. Decisions are not limited to any guide: the catalog is a menu of precedents, not a cage. If it can be attempted with reasonable effort, describe it — the GM prices it, adjudicates it, records it. New brainstormed actions that pass fairness verification join the confirmed registry for everyone.",
        "Saturday mornings bring News of the Week; every day, GM-written headlines from the feed and logs tell you what the realm did while you slept. Your story joins 477 mirrored posts and four centuries of chronology. It starts the same way every era did: one plain sentence, confirmed exactly, with consequences.",
      ],
      tryIt: ["“Commission a shallow-draft survey boat; quote feasibility first.”", "“Create stat: Port Throughput Index from ship calls and tariff receipts.”"],
      detailedExamples: [
        { prompt: "“Found Lantern Night: every household floats a light for the war dead, funded yearly.”", happens: "Small recurring cost; approval, vibrancy, and tourist flows rise around the date; culture traits shift over years. Qualitative: rituals outlive inventors and can be captured by factions — invented traditions compound." },
        { prompt: "“Plan: harbor deepened by SY420 — survey now, dredge contract next year, review each spring.”", happens: "Multi-year plan tracked with milestones and drift reports; each step still needs your present-tense decision (you cannot order the future, only plan toward it). Funding tranches hit treasury bands as approved." },
      ],
      guidebook: "economy",
    },
  ],
};

export interface Guidebook {
  slug: string;
  title: string;
  blurb: string;
  /** Action-catalog categories covered (registry filter). */
  categories: string[];
  sections: { title: string; body: string[] }[];
  watchOuts: string[];
}

export const GUIDEBOOKS: Guidebook[] = [
  {
    slug: "economy",
    title: "The Economy Guidebook",
    blurb: "Budgets, institutions, trade flows, debt, shadow GDP — real Rubar numbers that constrain every plan.",
    categories: ["Economy"],
    sections: [
      { title: "GDP is the ceiling, revenue is the slice", body: [
        "Realm GDP (~SY395 snapshot) is about 11B Rubars; Cowboy City 3.7B and Cascadia 3.3B hold nearly two-thirds, an average village about 1.5M. Your annual budget is a slice of your GDP; a project over ~10% of GDP is generational. GDP always closes: registered institutions plus unregistered legal activity plus a modeled, fogged shadow economy.",
        "Fairness calibration is one source for every city: liquid treasury band 2–8% of GDP, debt-financed major actions up to a 35%-of-GDP ceiling, same success bases, no incumbent or size bonus.",
      ]},
      { title: "Every institution earns", body: [
        "Revenue is measured per institution — boat shop to tech giant — split tourist vs local, with operating costs, surplus, employment, wages, ownership, and supplier sectors. Tourist revenue is volatile; local revenue is structural. Production workflows turn inputs into outputs; trade routes and material flows connect producers to consumers, and embargoes bite along those exact lines.",
        "Movement matters: tourist origin/destination, immigrant flows, and where citizens work are modeled with confidence flags. A city that imports workers and exports tourists has a different economy than its GDP alone suggests.",
      ]},
      { title: "Debt, credit, default", body: [
        "Borrow from cities or markets; ratings move with behavior; restructuring negotiates haircuts; default is a public event with contagion. A simplified overlay exists if numbers overwhelm — the detailed ledger runs underneath regardless.",
      ]},
      { title: "Shadow economy, crime, corruption", body: [
        "Illegal GDP is simulated per city lore — smuggling, unlicensed gambling, black-market medicine, tax evasion — estimated publicly with wide error bars, true value fogged. Crime and corruption are stats: procurement leakage, bribery, enforcement tradeoffs. Crackdowns are decisions with ripple consequences, not free cleanups.",
      ]},
      { title: "Marketplace & commissions", body: [
        "The general marketplace lists goods, services, and research at moving prices. Anything feasible and fair in-world can be commissioned custom — the GM prices feasibility against shared realm tech, materials, and craftspeople. Paid market research answers any question for a Rubar price, privately.",
      ]},
    ],
    watchOuts: [
      "Budgets the numbers cannot carry are rejected — check the treasury band first.",
      "Paper trails persist: ledgers surface years later and end regimes.",
      "Cornering a market invites embargoes, substitutes, and angry neighbors.",
    ],
  },
  {
    slug: "diplomacy-war",
    title: "Diplomacy & War Guidebook",
    blurb: "Treaties, blocs, ultimatums, campaigns, sieges, peace — decisions first, dice for close calls, permanence always.",
    categories: ["Diplomacy & Treaties", "War & Conflict"],
    sections: [
      { title: "Talking is an action", body: [
        "Negotiations state wants, offers, and deadlines in Settlement Years; nothing binds until both sides confirm the exact restatement. Deals formalize into treaties (trade, non-aggression, alliance, border, peace) on the Treaties page and in the feed. Blocs like the United Realm constrain future moves and can drag you into others' wars.",
        "Personality compatibility shapes reception: research the ruler before the offer. Mediation buys prestige; biased rulings buy enemies; ultimatums unenforced teach the realm to ignore you.",
      ]},
      { title: "War: decisions, then dice", body: [
        "Declare with a casus belli and war goal; allies are called per treaty; forces come from budget, population, and readiness — you cannot field an army you have not paid for. Each engagement you choose stance (advance, hold, feint, raid, besiege, withdraw), commit forces, and spend supplies. Outcomes are mostly deterministic — state, preparation, decisions — with visible dice covering residual uncertainty in close calls. Rolls are shown, never fudged.",
        "Anything can happen with reasonable effort, including permanent outcomes: fallen cities, dead characters, ruined districts, conquered land. Borders are owner-authoritative but disputable and conquerable.",
      ]},
      { title: "Peace is a treaty with a memory", body: [
        "Sue for peace at any point; the GM weighs position, exhaustion, and home-front stability. Harsh terms plant the next war; generous ones can make a friend of an enemy. The two Smurf Village Peace Treaties still shape politics centuries later.",
      ]},
    ],
    watchOuts: [
      "Deniability fails: raids and sabotage roll attribution separately from success.",
      "Long sieges ruin the prize and sour neutral opinion.",
      "Honoring one SB18 champion is a diplomatic statement — disputed stays disputed.",
    ],
  },
  {
    slug: "building",
    title: "The Building Guidebook",
    blurb: "Landmarks, infrastructure, the registry, borders, and the builder agent — build it and the realm notices.",
    categories: ["Building & Infrastructure", "Founding & Expansion"],
    sections: [
      { title: "The registry sees everything named", body: [
        "Every named building — stadium, restaurant, temple, house, apartment — is registered with city, purpose, signs, confidence, and simulated effects on population capacity, jobs, GDP, food, happiness, stability, vibrancy. New builds are recognized on world scan, classified by the GM (owners may override), effects auto-apply, and owners may argue the stats with the GM. Unregistered builds trigger a clarification DM before implementation.",
        "Private builds stay off the public map only if the owner clarifies that with the GM. City borders are owner-authoritative; land is disputable and conquerable.",
      ]},
      { title: "Cost, time, polemic", body: [
        "Construction is checked against GDP and takes in-world years; it can stall, overrun, or be sabotaged. Infrastructure — roads, ports, walls, water, housing — is unglamorous and decisive. Buildings also argue: the Manifesto of the Recumbent's Katz's Deli and One World Trade helped split a civilization.",
      ]},
      { title: "The builder agent", body: [
        "Chat with the neutral builder to deliberate a design — style fusion back-and-forth until it is right, design held entirely by the user. GM and owner approve; then it builds in the Minecraft realm at the chosen destination. It costs Rubars/materials and takes build time: in Minecraft the bottleneck is how fast you can build, and the simulation honors that. Limits, protected areas, and no building in others' cities without permission apply.",
      ]},
      { title: "Founding and expansion", body: [
        "New players may found brand-new cities on village-scale economies; existing cities settle colonies, annex, merge, or secede. The founding split is the template: Evan City, Coronado Springs, Turtle Shores, then CJ City — each began as people leaving to build their own thing. New cities must follow the City Requirements book kept in a chest on the sandbar at 0,0.",
      ]},
    ],
    watchOuts: [
      "Demolition is permanent and political — check what and who is in the way.",
      "Unfinished wonders outlive regimes louder than finished ones.",
      "Colonies demand independence eventually; plan for the argument.",
    ],
  },
  {
    slug: "research-espionage",
    title: "Research & Espionage Guidebook",
    blurb: "Paid research, fog of war, spies, sabotage, tech adoption — knowledge is priced, secrets have half-lives.",
    categories: ["Research", "Espionage & Secret Actions"],
    sections: [
      { title: "Fog of war is the default", body: [
        "Public stats are reported-only. True treasuries, debts, and military strength are verified by espionage or paid market research — any research, for a Rubar price quoted before work begins, delivered privately unless you share it. Shadow GDP is estimated with wide bands; research narrows them.",
      ]},
      { title: "Secret actions stay secret — until they don't", body: [
        "Espionage, sabotage, bribery, covert funding, coup support: only you and the GM see them, never the feed. Execution and attribution roll separately; caught spies are diplomatic incidents with names attached. Counter-intelligence raises difficulty against you and costs approval.",
        "The GM is neutral and privacy-respecting: secrets are discovered in-world by rolls and evidence, never leaked by the referee. Instagram-origin actions get DM clarification until confirmed, like any other.",
      ]},
      { title: "Tech is realm-wide, adoption is yours", body: [
        "One shared tech level; cities differ in adoption. Fund research fields — agriculture, medicine, engineering, the Gleam, Momentum — or license Checkmate computing and kelp energy. First adopters pay tuition for everyone; last adopters pay in relevance. Expeditions map coasts and recover relics within what lore supports; archives decide who argues from evidence.",
      ]},
      { title: "Rare events and readiness", body: [
        "Random world events are quite uncommon, adapted same-shape from the biggest real-world shocks, CJ-approved before canon, at most roughly one per Settlement Year. Exposure research, insurance, stockpiles, and mutual-aid treaties are credited preparation.",
      ]},
    ],
    watchOuts: [
      "A leaked research report tells rivals exactly what you are planning.",
      "Acting on reported numbers against a city that lied is how invasions walk into walls.",
      "Assassination and coups own a piece of you forever; executions end eras (SY410).",
    ],
  },
  {
    slug: "sports",
    title: "The Sports Guidebook",
    blurb: "Cascade inside the simulation, RFL mirrored from outside — know which game you are playing.",
    categories: ["Cascade (in-sim sport)", "RFL (mirrored only)"],
    sections: [
      { title: "Cascade: played here", body: [
        "Cascade is inside the simulation: the ancient sport codified under Mayor Vex (Centennial Cup, Grand Kinetic Cycle), revived around SY390 with eight teams. Found, fund, and manage a team; recruit and develop players; bid to host cups. Matches are adjudicated from preparation, contracts, and dice. Season 1: Suburbia Clowns beat the dominant Skybound Storm 70–62. Season 2: seventh-seed Cove Crushers (4–10) won it all. Favorites fall here too.",
      ]},
      { title: "RFL: mirrored, never invented", body: [
        "The RFL is outside the simulation. Real results arrive via Instagram and are mirrored into feed and chronology; the GM consumes them and never invents results, standings, or champions. Super Blocks anchor the calendar (SB11 SY382 to SB20 playoffs SY404, no champion crowned). SB18 has two champions and that is canon.",
        "You may react in-character — parades, holidays, statues, lemons sent to rivals, bets between rulers. Those civic rituals are sim actions with approval and culture effects; the match itself is not simulated.",
      ]},
    ],
    watchOuts: [
      "Poaching stars is legal; how you do it is politics. Contracts bind.",
      "A botched hosted cup is realm-wide embarrassment; a great one is generational soft power.",
      "Unlicensed betting on either league feeds the shadow economy — and the crime stats.",
    ],
  },
  {
    slug: "politics",
    title: "The Politics Guidebook",
    blurb: "Elections, factions, culture, population, legitimacy — regimes fall from inside.",
    categories: ["Elections & Governance", "Culture & Media"],
    sections: [
      { title: "Elections have long shadows", body: [
        "Announce offices, campaign on logged promises, and the GM models turnout and sentiment from approval, economy, and events. You can lose; losing gracefully, disputing, or refusing to leave are all moves with different prices. Genevieve was elected after the Realm War (late SY387) and ruled the Era of Stagnation (SY387–410): internal drama, permanent verdicts.",
      ]},
      { title: "Factions, culture, compatibility", body: [
        "Every city has internal factions — parties, syndicates, castes, movements — with interests that outlast rulers. Court, split, fund, or suppress them. Culture and religion are simulated forces, and personality compatibility shapes whether deals feel like partnership or occupation. The Cult of Concrete grew from patronage and grievance alike; movements can be funded, not fully steered.",
      ]},
      { title: "Population is simulated", body: [
        "Births, deaths, migration, refugees, commuters, tourists: housing, food, safety, wages, and war move the numbers over years, and with them tax base and army pool. Open gates, close them, subsidize families, recruit settlers — Cascadia's fall to 20% population in civil war is the standing warning.",
      ]},
      { title: "Legitimacy: decrees, reforms, trials", body: [
        "Reform constitutions, name successors, rule by decree when you hold authority — fast, effective, legitimacy-expensive. Emergency powers that never lapse become the regime; the Halloway Incident (~SY390) is the reference point for overreach. Trials with tracked evidence (the Genevieve model) convict defendants or, if staged, the regime.",
      ]},
    ],
    watchOuts: [
      "Broken promises are campaign material for opponents, forever.",
      "A bad general loses wars you would have won; a loyal one may not stay loyal.",
      "Monuments to the wrong person get toppled in the next regime.",
    ],
  },
];

export const guidebookBySlug = (slug: string) => GUIDEBOOKS.find((g) => g.slug === slug);
