"use client";

/**
 * Context visuals around the prompt box (Phase C additions): acting
 * city's stats, realm GDP snapshot, recent feed, latest chronology,
 * map/timeline links. All static/client data — the two compiled JSON
 * snapshots (Instagram backfill, master timeline) are dynamic-imported
 * after mount so they stay out of the /play initial bundle, and no
 * Firestore reads happen here at all (city fields ride the app-wide
 * FactionContext). Free-Vercel posture per GM-DESIGN §13.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Faction } from "@/lib/types";
import { currentSY } from "@/lib/play/promptShell";

/** GDP snapshot ~SY395 (GM-DESIGN §3.2 / guide table), Rubars. */
const GDP_SNAPSHOT: { city: string; rubars: number; label: string }[] = [
  { city: "Cowboy City", rubars: 3.7e9, label: "3.7B" },
  { city: "Cascadia", rubars: 3.3e9, label: "3.3B" },
  { city: "Evan City", rubars: 1e9, label: "1B" },
  { city: "Chess City", rubars: 1e9, label: "1B" },
  { city: "Turtle Shores", rubars: 600e6, label: "600M" },
  { city: "Coronado Springs", rubars: 500e6, label: "500M" },
  { city: "Heterostine", rubars: 400e6, label: "400M" },
  { city: "Kelpington", rubars: 300e6, label: "300M" },
  { city: "Homosrael", rubars: 80e6, label: "80M" },
  { city: "Birch Springs", rubars: 50e6, label: "50M" },
  { city: "Pig Kingdom", rubars: 33e6, label: "33M" },
  { city: "Wythria", rubars: 12e6, label: "12M" },
  { city: "Smurf Village", rubars: 10e6, label: "10M" },
];

interface FeedSnippet {
  id: string;
  author: string;
  date: string;
  sy: number;
  summary: string;
  url: string;
}

interface TimelineSnippet {
  title: string;
  summary: string;
  syYear: number;
  category: string;
}

export function ShellContext({
  city,
  founding,
}: {
  city: Faction | null;
  founding: boolean;
}) {
  const [feed, setFeed] = useState<FeedSnippet[] | null>(null);
  const [events, setEvents] = useState<TimelineSnippet[] | null>(null);

  // Lazy: compiled snapshots load after first paint, code-split out
  // of the route bundle. Failure just hides the panels.
  useEffect(() => {
    let cancelled = false;
    import("@/lib/instagram/feed-items.json")
      .then((mod) => {
        if (cancelled) return;
        const items = (mod.default as FeedSnippet[]).slice(0, 5);
        setFeed(items);
      })
      .catch(() => undefined);
    import("@/lib/timeline/master-events.json")
      .then((mod) => {
        if (cancelled) return;
        const items = [...(mod.default as TimelineSnippet[])]
          .sort((a, b) => b.syYear - a.syYear)
          .slice(0, 5);
        setEvents(items);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const sy = currentSY();
  const cityGdp = city
    ? GDP_SNAPSHOT.find(
        (entry) => entry.city.toLowerCase() === city.name.toLowerCase()
      )
    : undefined;
  const maxGdp = GDP_SNAPSHOT[0].rubars;

  return (
    <aside className="space-y-4" aria-label="Realm context">
      <section className="glass-panel p-5 space-y-2 text-sm">
        <h2 className="font-bold text-accent-gold">
          {founding ? "Founding a new city" : city ? city.name : "Realm context"}
        </h2>
        <p className="text-text-muted">
          Now ≈ <strong>SY{sy.toFixed(2)}</strong> · 33 human days = 1 realm year ·
          realm GDP ≈ 11B Rubars
        </p>
        {founding ? (
          <p className="text-text-muted">
            New cities start village-scale: ~1.5M Rubars GDP, small population,
            growth earned through trade, building, and people. The founding split —
            Evan City → Coronado Springs → Turtle Shores → Cascadia — is the template.
          </p>
        ) : city ? (
          <dl className="space-y-1">
            {city.motto ? (
              <div className="flex gap-2">
                <dt className="text-text-muted w-24 shrink-0">Motto</dt>
                <dd className="italic">{city.motto}</dd>
              </div>
            ) : null}
            {city.population != null ? (
              <div className="flex gap-2">
                <dt className="text-text-muted w-24 shrink-0">Population</dt>
                <dd>{city.population.toLocaleString()}</dd>
              </div>
            ) : null}
            {city.foundedOn ? (
              <div className="flex gap-2">
                <dt className="text-text-muted w-24 shrink-0">Founded</dt>
                <dd>{city.foundedOn}</dd>
              </div>
            ) : null}
            <div className="flex gap-2">
              <dt className="text-text-muted w-24 shrink-0">GDP</dt>
              <dd>
                {cityGdp
                  ? `${cityGdp.label} Rubars (~SY395 snapshot)`
                  : "Not in the SY395 snapshot — the GM prices from state, never invents"}
              </dd>
            </div>
            {cityGdp ? (
              <p className="text-text-muted">
                Budget bands: routine &lt;1% · major 1–10% · generational &gt;10% of GDP.
              </p>
            ) : null}
          </dl>
        ) : null}
        {city?.mapImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={city.mapImageUrl}
            alt={`${city.name} map`}
            loading="lazy"
            className="w-full rounded"
          />
        ) : null}
        <p className="flex flex-wrap gap-3 pt-1">
          <Link href="/maps" className="underline hover:text-accent-gold">Realm map</Link>
          <Link href="/data?view=timeline" className="underline hover:text-accent-gold">Timeline</Link>
          <Link href="/treaties" className="underline hover:text-accent-gold">Treaties</Link>
          {city ? (
            <Link href={`/cities/${city.slug}`} className="underline hover:text-accent-gold">
              City page
            </Link>
          ) : null}
        </p>
      </section>

      <section className="glass-panel p-5 space-y-2 text-sm" aria-label="GDP snapshot">
        <h2 className="font-bold text-accent-gold">Economy at a glance</h2>
        <ul className="space-y-1">
          {GDP_SNAPSHOT.slice(0, 8).map((entry) => (
            <li key={entry.city}>
              <span className="flex justify-between gap-3">
                <span className={city?.name === entry.city ? "font-bold" : "text-text-muted"}>
                  {entry.city}
                </span>
                <span>{entry.label}</span>
              </span>
              <span
                className="block h-1.5 rounded bg-accent-gold/70"
                style={{ width: `${Math.max(2, (entry.rubars / maxGdp) * 100)}%` }}
                aria-hidden
              />
            </li>
          ))}
        </ul>
        <p className="text-text-muted text-xs">
          Rubars, ~SY395 pre-collapse snapshot. Full table in the{" "}
          <Link href="/guide" className="underline hover:text-accent-gold">GM Guide</Link>.
        </p>
      </section>

      {feed && feed.length > 0 ? (
        <section className="glass-panel p-5 space-y-3 text-sm" aria-label="Recent feed">
          <h2 className="font-bold text-accent-gold">Recent in the realm</h2>
          <ul className="space-y-3">
            {feed.map((item) => (
              <li key={item.id}>
                <p className="text-text-muted text-xs">
                  {item.author} · SY{Math.floor(item.sy)} · {item.date}
                </p>
                <p>{item.summary}</p>
              </li>
            ))}
          </ul>
          <p>
            <Link href="/feed?source=instagram" className="underline hover:text-accent-gold">
              Full Instagram feed
            </Link>
          </p>
        </section>
      ) : null}

      {events && events.length > 0 ? (
        <section className="glass-panel p-5 space-y-3 text-sm" aria-label="Latest chronology">
          <h2 className="font-bold text-accent-gold">Latest chronology</h2>
          <ul className="space-y-3">
            {events.map((event) => (
              <li key={`${event.syYear}-${event.title}`}>
                <p className="text-text-muted text-xs">
                  SY{event.syYear} · {event.category}
                </p>
                <p>
                  <strong>{event.title}</strong> — {event.summary}
                </p>
              </li>
            ))}
          </ul>
          <p>
            <Link href="/data?view=timeline" className="underline hover:text-accent-gold">
              Master timeline
            </Link>
          </p>
        </section>
      ) : null}
    </aside>
  );
}
