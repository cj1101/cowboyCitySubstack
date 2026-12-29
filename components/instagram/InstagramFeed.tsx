"use client";

// Instagram feed: the embedded 476-post backfill (lib/instagram/
// feed-items.json, refreshed by scripts/refresh-ig-feed.mjs) merged with
// live items from the Firestore `igFeedItems` collection, which the
// monitor ingestion script writes (sim-build/MONITOR.md). Live items win
// on dedupe-key collision. Summaries are paraphrases, never captions.
import { useEffect, useMemo, useState } from "react";
import backfill from "@/lib/instagram/feed-items.json";
import { subscribeIgFeedItems } from "@/lib/firestore/instagram";
import type { IgFeedItem } from "@/lib/instagram/types";

const PAGE = 60;
const BACKFILL: IgFeedItem[] = backfill.map((i) => ({ ...i, source: "backfill" as const }));

export function InstagramFeed() {
  const [live, setLive] = useState<IgFeedItem[]>([]);
  const [liveError, setLiveError] = useState("");
  const [account, setAccount] = useState("all");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [newestFirst, setNewestFirst] = useState(true);
  const [shown, setShown] = useState(PAGE);

  useEffect(
    () =>
      subscribeIgFeedItems(
        (items) => {
          setLive(items);
          setLiveError("");
        },
        () =>
          setLiveError(
            "Live items unavailable (Firestore rules for igFeedItems may not be deployed yet) — showing the archived backfill."
          )
      ),
    []
  );

  const merged = useMemo(() => {
    const byId = new Map(BACKFILL.map((i) => [i.id, i]));
    for (const item of live) byId.set(item.id, item);
    return [...byId.values()];
  }, [live]);

  const accounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of merged) counts.set(i.account, (counts.get(i.account) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [merged]);

  const categories = useMemo(
    () => [...new Set(merged.map((i) => i.category))].sort(),
    [merged]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = merged.filter((i) => {
      if (account !== "all" && i.account !== account) return false;
      if (category !== "all" && i.category !== category) return false;
      if (q && !`@${i.account} ${i.author} ${i.summary} ${i.category} ${i.date}`.toLowerCase().includes(q))
        return false;
      return true;
    });
    filtered.sort((a, b) =>
      newestFirst
        ? b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
        : a.date.localeCompare(b.date) || a.id.localeCompare(b.id)
    );
    return filtered;
  }, [merged, account, category, query, newestFirst]);

  useEffect(() => setShown(PAGE), [account, category, query, newestFirst]);

  const chip = (active: boolean) =>
    active ? "btn text-xs px-3 py-1" : "btn btn-secondary text-xs px-3 py-1";

  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="glass-panel p-6">
          <h1 className="text-3xl font-bold text-accent-gold">Instagram Feed</h1>
          <p className="text-text-muted mt-2">
            Every post from the realm&apos;s {accounts.length} Instagram accounts, backfilled
            and kept current by the monitor. Summaries are paraphrases; follow the link for
            the original. Now is Settlement Year 415; 33 human days equal one in-world year.
          </p>
          {liveError && <p className="text-text-muted text-sm mt-2">{liveError}</p>}
          <input
            className="form-input mt-4 w-full"
            type="search"
            placeholder="Search summaries, accounts, dates…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search Instagram feed"
          />
          <div className="flex flex-wrap gap-2 mt-3" role="group" aria-label="Account filter">
            <button type="button" className={chip(account === "all")} aria-pressed={account === "all"} onClick={() => setAccount("all")}>
              All · {merged.length}
            </button>
            {accounts.map(([name, count]) => (
              <button
                key={name}
                type="button"
                className={chip(account === name)}
                aria-pressed={account === name}
                onClick={() => setAccount(name)}
              >
                @{name} · {count}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-3" role="group" aria-label="Category and order">
            <button type="button" className={chip(category === "all")} aria-pressed={category === "all"} onClick={() => setCategory("all")}>
              all topics
            </button>
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                className={`${chip(category === c)} capitalize`}
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-secondary text-xs px-3 py-1 ml-auto"
              aria-pressed={!newestFirst}
              onClick={() => setNewestFirst((v) => !v)}
            >
              {newestFirst ? "Newest first ↓" : "Oldest first ↑"}
            </button>
          </div>
          <p className="text-text-muted text-sm mt-3">
            Showing {Math.min(shown, visible.length)} of {visible.length} posts
            {live.length > 0 ? ` · ${live.length} live from the monitor` : ""}
          </p>
        </div>

        {visible.slice(0, shown).map((i) => (
          <article key={i.id} className="glass-panel p-4">
            <p className="text-xs font-bold text-accent-gold">
              SY {Math.floor(i.sy)}
              <span className="text-text-muted font-normal">
                {" "}· {i.date} · @{i.account}
                {i.author ? ` (${i.author})` : ""} · {i.media} · {i.category}
                {i.source === "live" ? " · live" : ""}
              </span>
            </p>
            <p className="text-text-muted mt-1">{i.summary}</p>
            <p className="text-xs text-text-muted mt-2">
              {i.likes} likes · {i.comments} comments ·{" "}
              <a
                href={i.url}
                target="_blank"
                rel="noreferrer"
                className="text-accent-gold hover:underline"
              >
                View on Instagram
              </a>
            </p>
          </article>
        ))}
        {visible.length === 0 && <p className="text-text-muted">No posts match.</p>}
        {shown < visible.length && (
          <button
            type="button"
            className="btn btn-secondary w-full min-h-11"
            onClick={() => setShown((n) => n + PAGE)}
          >
            Show more ({visible.length - shown} remaining)
          </button>
        )}
      </div>
    </div>
  );
}
