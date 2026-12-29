"use client";

/**
 * Plain-language interface guide (CJ, 2026-12-29): simple but detailed,
 * human-friendly walkthrough of everything in the app. Static, no fetches.
 */
import Link from "next/link";

const SECTIONS: { id: string; title: string; body: string[]; tips?: string[] }[] = [
  {
    id: "big-picture",
    title: "1. The big picture — four sections, that's it",
    body: [
      "The whole site is four sections: Dashboard, Play, Data, and Guide. On a computer they're across the top; on your phone they're the bar at the bottom. There is no hamburger menu to dig through anymore.",
      "Dashboard is home: what's happening right now. Play is where you actually do things as a ruler. Data is where you look at numbers, charts, the map, and the timeline. Guide is where you learn — including this page.",
      "Everything older still works. Old links (like the old Master Timeline or Information pages) automatically redirect to their new homes, so a link someone sent you months ago won't dead-end.",
    ],
    tips: ["Lost? Tap Dashboard. It's always home, and everything important is one tap from there."],
  },
  {
    id: "dashboard",
    title: "2. Dashboard — your home screen, fully yours",
    body: [
      "The dashboard is made of blocks: headline boxes (News of the Day), the latest feed cards, your cities, realm clock, standings, and shortcut tiles to things like the forum, treaties, situations, journals, cities, timeline, and map.",
      "Every single block can be moved, resized, or hidden — including the 'Take action' block and the world strip. Nothing is locked in place. Turn on Customize/edit mode, then use the arrows to move a block up or down, the size control to make it small, medium, large, or full-width, and the ✕ to hide it. Hidden blocks leave a dashed placeholder while editing and can be brought back from the restore list, so you can't lose anything by experimenting.",
      "Your layout saves automatically and follows your account. If you never touch it, you get the clean default: headlines, feed, your cities, and the essentials — the noisy panels start hidden but restorable.",
      "Headline boxes are the day's news at a glance: category chip, big headline, small source/date. Secret actions never appear there. Tap through to the feed for the full story.",
    ],
    tips: [
      "Make the dashboard yours early: put your city and the feed at the top, hide anything you never read.",
      "The realm clock shows Settlement Year time — SY415.0 was exactly 2026-12-28 00:00 PT and 33 real days = 1 realm year everywhere (feed, timeline, headlines, map). Small real-world dates are just reference; realm time is the real clock.",
    ],
  },
  {
    id: "play",
    title: "3. Play — doing things as a ruler (the prompt shell)",
    body: [
      "Play is one box: type what you want to do in plain words. 'Offer Kelpington a kelp-for-timber trade pact.' 'Build a lighthouse on the point.' 'Declare a holiday for the Cruisers.' You don't need commands, codes, or forms.",
      "As you type, the shell offers structured suggestions — for example, writing about a deal suggests formalizing it as a treaty. Take a suggestion or ignore it; free text always works.",
      "Before anything is submitted, the Game Master (GM) reads it back to you in its own words and asks follow-up questions about anything unclear: who exactly, how much, public or secret, when, permanent or not. You answer, the GM restates the final version, and nothing enters the simulation until you explicitly confirm 'yes, that's exactly what I mean.' Silence, a like, or just answering questions does not count as confirmation. If you edit anything, the loop runs again. This is the no-drift rule: the GM never guesses what you meant.",
      "Public actions land in the feed where everyone sees the consequences. Secret actions never appear in the public feed — only you and the GM see them, until they fail loudly. Anything that affects other people shows up for them; that's the fairness rule.",
      "You can also found a brand-new city from Play, and if you own several cities, pick which one is acting before you submit.",
    ],
    tips: [
      "Be specific about money and time: '40M Rubars over 3 years' gets a much better ruling than 'build something nice.'",
      "Can't do something 5 years in the future directly — but you can plan to get it done over 5 years. Say it that way.",
    ],
  },
  {
    id: "feed",
    title: "4. Feed — one stream for everything",
    body: [
      "The feed and Instagram are now the same thing. One stream mixes app actions, Instagram posts from the realm's accounts, News of the Day headlines, and the weekly journal. Use the filter chips — All, Instagram, App, News — to see just one kind.",
      "Duplicates are handled for you: if something was posted both in the app and on Instagram, you see it once, with a badge showing where it came from. Headlines never duplicate the post they're about.",
      "Instagram posts are canon actions: when a mayor posts, it happened in the world and mirrors into the feed. If a post implies a simulation action, the GM messages the author with follow-up questions first — the post still shows in the feed, but the in-world effect waits until the author confirms exactly what they meant.",
      "News of the Week is the Saturday journal: a mostly-text recap of the human week, saved in the journals, posted under @real_cascadia only after approval.",
    ],
  },
  {
    id: "data",
    title: "5. Data — numbers, charts, map, timeline, exports",
    body: [
      "Data is where you dig. Pick a category, then a dataset (cities, institutions, trade routes, buildings, history, and more), then a field, then how to see it: bar chart, line chart, or table. Filter rows, preview live, and export exactly what you're looking at as CSV or JSON.",
      "The data agent sits right next to the exports. Ask it in plain words — 'show me tourist revenue by city as a bar chart' — and it builds the view, generates new fields or tables if needed, and shows you a preview to approve or discard before anything applies. It only responds when you ask; it never pops up uninvited. Saved views are private by default; a view only becomes public/shareable after GM verification, so nobody can publish a rigged stat.",
      "The timeline lives in Data too: one continuous stream from the founding era to SY415, gold Super Block championship anchors woven through it, compressed view by default with a toggle for the complete record. Search and category filters work on both.",
      "The map is in Data as well (see the next section). Deep pages — economy, movement, buildings, world — are still reachable as drill-downs from Data when you want the full tables.",
    ],
    tips: ["Every number carries a confidence label: recorded, inferred, modeled, or fog. Modeled ≠ canon. Fog means 'nobody has reported this' — research and espionage fill it in."],
  },
  {
    id: "map",
    title: "6. The map — borders, buildings, beds, and who's where",
    body: [
      "Drag to pan, scroll or pinch to zoom. Every city has a hand-drawn border and every registered building (119 of them) is pinned inside its city. Click a city or a building for its detail card: what it is, its status, how many people are modeled there right now at the current realm time, and the formula behind the estimate. Layer toggles, search, a 3D tilt view, and population bars are on the map toolbar. Nether City sits in a dimension inset; planned/unbuilt things sit in a tray — listed, never silently dropped.",
      "Borders are our best guess from the map image plus what buildings each city actually has — inferred, not canon. Solid border = reasonably confident. Dashed border labeled 'disputed' = we genuinely aren't sure and an owner needs to rule. The 'Border decisions' table under the map shows every decision, why we made it, and who to talk to about fixing it. If a border is wrong, say so — it moves.",
      "Population comes from beds. One bed = one person, a big bed = two, and that's a hard cap — a city cannot hold more people than it has beds. Beds count two ways: registered homes (apartments and houses in the registry) and inferred neighborhood housing — every standing building with jobs implies workers, and workers imply unregistered homes around it, so inferred beds = standing jobs × 1.6. The city's beds are whichever is larger, so a city full of stadiums and government buildings isn't 'zero population' just because nobody registered its houses. Inferred numbers are labeled low-confidence and get replaced when the world backup scan or mayor registration lands.",
      "There is no auto-housing. Capacity only grows when a mayor commissions building — location, design, and cost are the mayor's call, with the builder agent doing the construction work over time.",
      "Occupancy ('people here now') is a modeled estimate from realm time of day: people are home asleep at night, out and active midday, commuting between cities, visiting as tourists. The formula is printed on the map so you can check the math.",
    ],
    tips: ["Disputed border + your city? You're the authority. Tell the GM where your border actually runs and it becomes the border."],
  },
  {
    id: "guide",
    title: "7. Guide — learning the game",
    body: [
      "Start with the story manual (Running Your City): a simple, immersive walkthrough of managing a city, full of examples — what you'd type, what happens, what it costs. No narrator, no homework; read it like a story, use it like a manual.",
      "Then the six guidebooks for depth: economy, diplomacy & war, building, research & espionage, sports, and politics. Each has the deep rules, watch-outs, and its confirmed actions.",
      "The confirmed-actions registry lists every action that's been verified as possible, with numeric consequence bands (what it typically costs, in Rubars and time), qualitative consequences (who gets angry, what ripples where), and exactly which data fields can change. New ideas are welcome — actions aren't limited to the list. When a new action is brainstormed and verified fair, it joins the registry for everyone.",
      "Two sports, two rules: Cascade is inside the simulation — teams, seasons, and cups are simulated and you can play. The RFL is outside — real results arrive via Instagram and are mirrored in; the GM never invents RFL results. Super Block 18 has two champions and Season 20 has none. That's canon; nobody tidies it up.",
    ],
  },
  {
    id: "agents",
    title: "8. Your two agents (and the GM)",
    body: [
      "Dashboard agent: describe the dashboard you want ('a big map, my city stats, hide the standings') and it builds a preview layout for you to approve before it saves. It can also create custom widgets and custom stats — private until GM-verified, then public for everyone.",
      "Data agent: in the Data section, next to exports. Ask for a chart, a table, a new field, a deeper analysis. Preview first, approve to apply, discard to forget. Reactive only — it never interrupts you.",
      "Game Master: the neutral referee. It resolves actions in minutes, asks follow-up questions until there's no drift from what you meant, applies the rules layer (decisions and recorded state first, dice only as a small residual on close calls — rolls are shown, never fudged), and makes sure consequences ripple everywhere they should. It's fully neutral and privacy-respecting: secret actions stay secret, and nobody — including the GM — gets to just declare victory.",
      "Builder agent: deliberate on a design in chat, iterate until it's right, get GM + owner approval, then it builds in the Minecraft realm at your chosen spot. Building costs Rubars and takes time — in Minecraft, the bottleneck is how fast you can build, and the simulation respects that.",
    ],
  },
  {
    id: "money-fairness",
    title: "9. Money, fairness, and what's real",
    body: [
      "Rubars are real constraints. Budgets, treasuries, debt, and credit all bind: a village cannot raise a wonder, and a rich city still can't buy everything at once. GDP numbers close — registered economy + shadow/illegal economy + unregistered legal activity = total, with the shadow part shown as a fogged estimate (espionage and research narrow it).",
      "Fairness is the top rule of the whole project. Nothing user-created goes public until it's verified and makes sense: custom stats, shared widgets, saved data views, new actions — all pass a GM fairness check first. Fog of war is real: you see what's reported, and better information costs research or espionage.",
      "The world is an endless sandbox. No win condition, no end date. Permanent outcomes are possible — cities have fallen, regimes have ended — as long as the effort is reasonable and the consequences are paid.",
    ],
  },
  {
    id: "help",
    title: "10. Bugs, features, approvals, and getting unstuck",
    body: [
      "Found a bug? Use the bug button — it captures the details (page, build, your description) and routes to the team. Want a feature? 'Suggest a feature' in the footer captures it the same way; feature requests are confirmed before they enter the build queue, so describe what you'd actually use.",
      "Some things wait for approval on purpose: outbound Instagram posts and DMs (approved before sending, automated DMs are labeled as bot/situation messages), public stats/widgets/views, and rare real-world-inspired events. If something you submitted is 'pending,' it's in a queue, not lost — check Play for clarifications the GM is waiting on from you.",
      "Notifications come both in-app and by Instagram DM for situations involving your city, so you won't miss a war declaration because you didn't open the site.",
    ],
    tips: [
      "Stuck on what to do next? Open the story manual, pick one small action, and type it into Play. The GM's questions will teach you the rest.",
      "Disagree with a border, a stat, or a ruling? Say so with specifics — corrections apply everywhere the wrong fact appears, not just where you spotted it.",
    ],
  },
];

export default function InterfaceGuidePage() {
  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="glass-panel p-6">
          <h1 className="text-3xl font-bold text-accent-gold">Using the interface</h1>
          <p className="text-text-muted mt-2">
            A simple, detailed, human-friendly guide to everything on this site — what each
            section is, what you can do there, and the handful of rules that make it all work.
            Read top to bottom once, or jump to the part you need.
          </p>
          <p className="text-text-muted mt-2 text-sm">
            Related: <Link href="/guide/story" className="underline hover:text-accent-gold">Running Your City (story manual)</Link> ·{" "}
            <Link href="/guide/books" className="underline hover:text-accent-gold">Guidebooks</Link> ·{" "}
            <Link href="/guide/actions" className="underline hover:text-accent-gold">Confirmed actions</Link> ·{" "}
            <Link href="/guide" className="underline hover:text-accent-gold">GM Guide</Link>
          </p>
          <nav aria-label="Sections" className="mt-3 flex flex-wrap gap-2">
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="btn btn-secondary text-xs px-3 py-1">
                {s.title.split(" — ")[0]}
              </a>
            ))}
          </nav>
        </div>

        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} className="glass-panel p-6">
            <h2 className="text-xl font-bold text-accent-gold">{s.title}</h2>
            {s.body.map((p, i) => (
              <p key={i} className="mt-3 leading-relaxed">{p}</p>
            ))}
            {s.tips?.map((t, i) => (
              <p key={i} className="mt-3 text-sm border-l-4 border-accent-gold pl-3 text-text-muted">
                💡 {t}
              </p>
            ))}
          </section>
        ))}

        <div className="glass-panel p-6 text-sm text-text-muted">
          Still unsure? The fastest teacher is the prompt shell in{" "}
          <Link href="/play" className="underline hover:text-accent-gold">Play</Link> — type what
          you want, and the GM will ask until it understands. Nothing happens until you confirm
          exactly what you mean.
        </div>
      </div>
    </div>
  );
}
