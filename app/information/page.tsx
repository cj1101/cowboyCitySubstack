import Link from "next/link";
import { DocEmbed } from "@/components/timeline/DocEmbed";

const DOCS = [
  {
    title: "Master Timeline (in this app)",
    href: "/master-timeline",
    external: false,
    description:
      "The living chronicle: 319 events in one stream, anchored by Super Block championships, with search and category filters. Compressed 83-event cut by default.",
  },
  {
    title: "Master Chronology of the Lore (Google Doc)",
    href: "https://docs.google.com/document/d/18KTJgBiimBiG0KtTx75OUTvubOIcrTkW7DEST2H4U0Y/edit?usp=drivesdk",
    external: true,
    docId: "18KTJgBiimBiG0KtTx75OUTvubOIcrTkW7DEST2H4U0Y",
    description:
      "The full written chronology behind the timeline — dating system, source inventory, champions table, GDP snapshot, and open contradictions.",
  },
  {
    title: "Instagram — Massive Summary and Timeline (Google Doc)",
    href: "https://docs.google.com/document/d/1F9rjwCAuz625cFfer_hdFVwy1QCFHM1-/edit?usp=drivesdk",
    external: true,
    docId: "1F9rjwCAuz625cFfer_hdFVwy1QCFHM1-",
    description:
      "Every post from @real_cascadia and the five accounts it follows (479 posts), summarized per account and in one unified timeline, with visual and carousel-slide readings.",
  },
  {
    title: "Complete Timeline (visual, Drive)",
    href: "https://drive.google.com/file/d/1LbpX0prt1DEHJSkzsEagQLB9sCLWUyRL/view?usp=drivesdk",
    external: true,
    description: "Standalone visual version of the full chronology. Download to scroll — Drive preview shows only the first screen.",
  },
  {
    title: "Timeline, Compressed (visual, Drive)",
    href: "https://drive.google.com/file/d/13p0eFFBjPZWs9GTWYrp5yPD4M1hz9l37/view?usp=drivesdk",
    external: true,
    description: "Quarter-length visual cut: all 20 Super Block anchors plus the 60 most important other events.",
  },
] as const;

const CHAMPIONS: [string, string][] = [
  ["S1", "Creamers"], ["S2", "Monkeys"], ["S3", "Brothers"], ["S4", "Brothers"],
  ["S5", "Conquistadors"], ["S6", "Trailblazers"], ["S7", "Monkeys"], ["S8", "Conquistadors"],
  ["S9", "Cruisers"], ["S10", "Conquistadors"], ["S11", "Cruisers"], ["S12", "Brothers"],
  ["S13", "Brothers"], ["S14", "Brothers"], ["S15", "Cavaliers"], ["S16", "Ghasts"],
  ["S17", "Monkeys"], ["S18", "Disputed: Corals / Creamers"], ["S19", "Corals"],
  ["S20", "No champion recorded"],
];

export default function InformationPage() {
  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="glass-panel p-6">
          <h1 className="text-3xl font-bold text-accent-gold">Information</h1>
          <p className="text-text-muted mt-2">
            The realm&apos;s reference shelf: chronology, source summaries, and how time works here.
          </p>
        </div>

        {DOCS.map((doc) => (
          <article key={doc.href} className="glass-panel p-4">
            {doc.external ? (
              <a href={doc.href} target="_blank" rel="noreferrer" className="font-bold text-lg hover:text-accent-gold">
                {doc.title} ↗
              </a>
            ) : (
              <Link href={doc.href} className="font-bold text-lg hover:text-accent-gold">{doc.title}</Link>
            )}
            <p className="text-text-muted mt-1">{doc.description}</p>
            {"docId" in doc && <DocEmbed docId={doc.docId} title={doc.title} />}
          </article>
        ))}

        <section className="glass-panel p-6">
          <h2 className="text-xl font-bold text-accent-gold">How time works</h2>
          <ul className="text-text-muted mt-2 space-y-1 list-disc pl-5">
            <li>Now is Settlement Year 415; Genevieve&apos;s execution was SY410.</li>
            <li>33 human days equal one in-world year, counted backward from the latest posts.</li>
            <li>An RFL season is one in-world year, separated by long off-seasons; Super Blocks anchor the chronology.</li>
            <li>Ancient years run negative to near-zero: over 400 years Cowboy City was built, then the founders split — Evan City, Coronado Springs, Turtle Shores, then CJ City, which became Cascadia.</li>
            <li>Ancient CJ, builder of Cowboy City, is an ancestor of the modern CJ.</li>
          </ul>
        </section>

        <section className="glass-panel p-6">
          <h2 className="text-xl font-bold text-accent-gold">Super Block champions</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
            {CHAMPIONS.map(([season, team]) => (
              <p key={season} className="text-sm">
                <span className="font-bold text-accent-gold">{season}</span>{" "}
                <span className="text-text-muted">{team}</span>
              </p>
            ))}
          </div>
          <p className="text-text-muted text-sm mt-3">
            Dynasties: Brothers 5, Conquistadors 3, Monkeys 3, Cruisers 2, Corals 2 straight claimed titles.
          </p>
        </section>
      </div>
    </div>
  );
}
