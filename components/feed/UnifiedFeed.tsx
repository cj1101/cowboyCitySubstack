"use client";

/**
 * The one feed (Feed + Instagram + News combined): a single
 * chronological stream interleaving app posts (Firestore, PostCard),
 * Instagram items (479-post embedded backfill + live monitor items),
 * and News cards (static News of the Day headlines + News of the Week
 * editions, linking to /news). Source filter via ?source=
 * (all | instagram | app | news, default all); /instagram redirects to
 * /feed?source=instagram.
 *
 * Merge/dedupe/order rules live in lib/feed/unified.ts. Free-tier
 * posture: IG backfill and news are static JSON; app posts are the
 * same single getPostsPage read GlobalFeed always made (older pages
 * only on demand), fetched lazily the first time the current source
 * includes app posts and cached across source toggles; the live IG
 * subscription starts lazily the first time the source includes
 * Instagram and is then kept (no polling anywhere). Rendered DOM is
 * capped at PAGE entries with a show-more button.
 *
 * Secret actions never appear here: every source is public-only by
 * construction (published posts, public IG paraphrases, published
 * headlines/editions) and no private source is added.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { PostCard } from "@/components/posts/PostCard";
import {
  getAllFactions,
  getCharactersMap,
  getFactionsMap,
  getPostsPage,
  publishDueScheduledPosts,
} from "@/lib/firestore/posts";
import type { Timestamp } from "firebase/firestore";
import { getFollowedCityIds } from "@/lib/firestore/follows";
import { actionError, withTimeout } from "@/lib/async";
import type { Character, Faction, Post } from "@/lib/types";
import backfill from "@/lib/instagram/feed-items.json";
import headlinesData from "@/lib/news/headlines.json";
import editionsData from "@/lib/news/editions.json";
import { subscribeIgFeedItems } from "@/lib/firestore/instagram";
import type { IgFeedItem } from "@/lib/instagram/types";
import {
  buildNewsCards,
  mergeFeed,
  mergeIgItems,
  parseFeedSource,
  sourceIncludes,
  type AlsoOnBadge,
  type FeedEntry,
  type FeedSource,
} from "@/lib/feed/unified";

const PAGE = 60;
const BACKFILL: IgFeedItem[] = backfill.map((i) => ({
  ...i,
  source: "backfill" as const,
}));
const NEWS_CARDS = buildNewsCards(headlinesData, editionsData);

const SOURCE_CHIPS: { value: FeedSource; label: string }[] = [
  { value: "all", label: "All" },
  { value: "instagram", label: "Instagram" },
  { value: "app", label: "App" },
  { value: "news", label: "News" },
];

const KIND_LABEL = { app: "App post", instagram: "Instagram", news: "News" } as const;

function BadgeRow({ badges }: { badges: AlsoOnBadge[] }) {
  if (badges.length === 0) return null;
  return (
    <p className="flex flex-wrap gap-2 px-1">
      {badges.map((badge) =>
        badge.external ? (
          <a
            key={`${badge.label}:${badge.href}`}
            href={badge.href}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-bold text-accent-gold hover:underline"
          >
            {badge.label} ↗
          </a>
        ) : (
          <Link
            key={`${badge.label}:${badge.href}`}
            href={badge.href}
            className="text-xs font-bold text-accent-gold hover:underline"
          >
            📰 {badge.label}
          </Link>
        )
      )}
    </p>
  );
}

export function UnifiedFeed() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const source = parseFeedSource(searchParams.get("source"));
  const includesApp = sourceIncludes(source, "app");
  const includesIg = sourceIncludes(source, "instagram");
  const includesNews = sourceIncludes(source, "news");

  /* App posts (GlobalFeed's read pattern, lazily gated + cached). */
  const [posts, setPosts] = useState<Post[]>([]);
  const [factions, setFactions] = useState<Faction[]>([]);
  const [factionsMap, setFactionsMap] = useState<Map<string, Faction>>(new Map());
  const [charactersMap, setCharactersMap] = useState<Map<string, Character>>(new Map());
  const [factionFilter, setFactionFilter] = useState("");
  const [followingOnly, setFollowingOnly] = useState(false);
  const [followed, setFollowed] = useState<string[]>([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [appHasMore, setAppHasMore] = useState(false);
  const [cursor, setCursor] = useState<Timestamp | null>(null);
  const [postsError, setPostsError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const loadedPostsKey = useRef<string | null>(null);

  /* Instagram (InstagramFeed's filters + lazy-once live subscription). */
  const [live, setLive] = useState<IgFeedItem[]>([]);
  const [liveError, setLiveError] = useState("");
  const [account, setAccount] = useState("all");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [newestFirst, setNewestFirst] = useState(true);
  const igUnsubscribe = useRef<(() => void) | null>(null);

  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    if (!user) return;
    publishDueScheduledPosts(user.uid).catch(() => undefined);
    getFollowedCityIds(user.uid).then(setFollowed).catch(() => setFollowed([]));
  }, [user]);

  useEffect(() => {
    if (!includesIg || igUnsubscribe.current) return;
    // Kept for the life of the page once started: toggling sources
    // must not unsubscribe/re-subscribe (and re-read) the collection.
    igUnsubscribe.current = subscribeIgFeedItems(
      (items) => {
        setLive(items);
        setLiveError("");
      },
      () =>
        setLiveError(
          "Live items unavailable (Firestore rules for igFeedItems may not be deployed yet) — showing the archived backfill."
        )
    );
  }, [includesIg]);
  useEffect(
    () => () => {
      igUnsubscribe.current?.();
      igUnsubscribe.current = null;
    },
    []
  );

  useEffect(() => {
    if (authLoading || !user || !includesApp) return;
    const key = `${factionFilter}|${reloadKey}`;
    if (loadedPostsKey.current === key) return;
    let cancelled = false;
    setPostsLoading(true);
    setPostsError(null);
    withTimeout(
      Promise.all([
        getAllFactions(),
        getPostsPage({ factionId: factionFilter || null }),
      ])
    )
      .then(async ([factionList, page]) => {
        if (cancelled) return;
        loadedPostsKey.current = key;
        setFactions(factionList);
        setPosts(page.posts);
        setAppHasMore(page.hasMore);
        setCursor(page.cursor);
        const fMap = new Map(factionList.map((city) => [city.id, city]));
        const missing = page.posts
          .map((post) => post.factionId)
          .filter((id) => id && !fMap.has(id));
        if (missing.length > 0) {
          const extra = await getFactionsMap(missing);
          extra.forEach((city, id) => fMap.set(id, city));
        }
        if (cancelled) return;
        setFactionsMap(fMap);
        setCharactersMap(
          await getCharactersMap(page.posts.map((post) => post.characterId))
        );
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled)
          setPostsError(
            actionError(err, "Could not load app posts. Check your connection and try again.")
          );
      })
      .finally(() => {
        if (!cancelled) setPostsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, authLoading, includesApp, factionFilter, reloadKey]);

  const loadOlderPosts = async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setPostsError(null);
    try {
      const page = await getPostsPage({
        factionId: factionFilter || null,
        after: cursor,
      });
      setPosts((current) => {
        const seen = new Set(current.map((post) => post.id));
        return [...current, ...page.posts.filter((post) => !seen.has(post.id))];
      });
      setAppHasMore(page.hasMore);
      setCursor(page.cursor);
      const extraCharacters = await getCharactersMap(
        page.posts.map((post) => post.characterId)
      );
      setCharactersMap((current) => {
        const next = new Map(current);
        extraCharacters.forEach((character, id) => next.set(id, character));
        return next;
      });
    } catch (err) {
      console.error(err);
      setPostsError("Could not load older posts.");
    } finally {
      setLoadingMore(false);
    }
  };

  const setSource = (next: FeedSource) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "all") params.delete("source");
    else params.set("source", next);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  /* Per-source filters run before merge/dedupe (see lib/feed/unified). */
  const igMerged = useMemo(() => mergeIgItems(BACKFILL, live), [live]);
  const accounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of igMerged) counts.set(i.account, (counts.get(i.account) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [igMerged]);
  const categories = useMemo(
    () => [...new Set(igMerged.map((i) => i.category))].sort(),
    [igMerged]
  );
  const igVisible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return igMerged.filter((i) => {
      if (account !== "all" && i.account !== account) return false;
      if (category !== "all" && i.category !== category) return false;
      if (
        q &&
        !`@${i.account} ${i.author} ${i.summary} ${i.category} ${i.date}`
          .toLowerCase()
          .includes(q)
      )
        return false;
      return true;
    });
  }, [igMerged, account, category, query]);

  const appVisible = useMemo(
    () =>
      posts.filter(
        (post) =>
          !followingOnly ||
          (post.cityIds ?? [post.factionId]).some((id) => followed.includes(id))
      ),
    [posts, followingOnly, followed]
  );

  const entries = useMemo(
    () =>
      mergeFeed({
        source,
        posts: appVisible,
        igItems: igVisible,
        newsCards: NEWS_CARDS,
        // Oldest-first only where the whole archive is loaded (IG-only);
        // app posts arrive newest-page-first, so All stays newest-first.
        newestFirst: source === "instagram" ? newestFirst : true,
      }),
    [source, appVisible, igVisible, newestFirst]
  );
  // Pinned announcements keep their GlobalFeed place above the stream
  // (they still participated in dedupe/badging inside mergeFeed).
  const pinned = entries.filter(
    (e): e is Extract<FeedEntry, { kind: "app" }> => e.kind === "app" && e.pinned
  );
  const stream = entries.filter((e) => !(e.kind === "app" && e.pinned));
  const counts = useMemo(() => {
    const c = { app: 0, instagram: 0, news: 0 };
    for (const e of entries) c[e.kind] += 1;
    return c;
  }, [entries]);

  useEffect(
    () => setShown(PAGE),
    [source, account, category, query, factionFilter, followingOnly, newestFirst]
  );

  if (authLoading) {
    return <div className="text-center py-16 text-text-muted">Loading…</div>;
  }
  if (!user) {
    return (
      <div className="wood-texture min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center p-8">
        <div className="glass-panel p-6 sm:p-12 text-center max-w-2xl w-full">
          <h1 className="text-4xl md:text-5xl font-bold text-ink mb-4">
            Cowboy City &amp; The Realm
          </h1>
          <p className="text-text-muted text-lg mb-8">
            A private chronicle of the realm&apos;s city-states. Sign in to read the feed and write.
          </p>
          <div className="flex gap-4 justify-center flex-wrap">
            <Link href="/login" className="btn">
              Enter the Realm
            </Link>
            <Link href="/signup" className="btn btn-secondary">
              Join the Realm
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const chip = (active: boolean) =>
    active ? "btn text-xs px-3 py-1" : "btn btn-secondary text-xs px-3 py-1";
  const domHasMore = shown < stream.length;

  const renderEntry = (entry: FeedEntry) => {
    const label =
      source === "all" ? (
        <p className="text-xs font-bold uppercase tracking-wide text-text-muted px-1">
          {KIND_LABEL[entry.kind]}
          {entry.kind === "app" && entry.pinned ? " · 📌 pinned" : ""}
        </p>
      ) : null;
    if (entry.kind === "app") {
      return (
        <div key={`app:${entry.id}`} className="space-y-1">
          {label}
          <PostCard
            post={entry.post}
            faction={factionsMap.get(entry.post.factionId)}
            character={charactersMap.get(entry.post.characterId)}
            tagged={factions.filter((city) =>
              (entry.post.cityIds ?? []).includes(city.id)
            )}
          />
          <BadgeRow badges={entry.alsoOn} />
        </div>
      );
    }
    if (entry.kind === "instagram") {
      const i = entry.item;
      return (
        <div key={`instagram:${entry.id}`} className="space-y-1">
          {label}
          <article className="glass-panel p-4">
            <p className="text-xs font-bold text-accent-gold">
              SY {Math.floor(i.sy)}
              <span className="text-text-muted font-normal">
                {" "}
                · {i.date} · @{i.account}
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
          <BadgeRow badges={entry.alsoOn} />
        </div>
      );
    }
    const card = entry.card;
    return (
      <div key={`news:${entry.id}`} className="space-y-1">
        {label}
        <article className="glass-panel p-4">
          <p className="text-xs font-bold text-accent-gold">
            📰 {card.kind === "day" ? "News of the Day" : "News of the Week"} · SY{" "}
            {Math.floor(card.sy)}
            <span className="text-text-muted font-normal">
              {" "}
              · {card.date}
              {card.account ? ` · @${card.account}` : ""}
              {card.author ? ` (${card.author})` : ""}
              {card.category ? ` · ${card.category}` : ""}
            </span>
          </p>
          <p className="mt-1 font-semibold">{card.title}</p>
          {card.summary && <p className="text-text-muted mt-1">{card.summary}</p>}
          <p className="text-xs text-text-muted mt-2 flex flex-wrap gap-3">
            <Link href={card.href} className="text-accent-gold hover:underline">
              Read in News
            </Link>
            {card.url && (
              <a
                href={card.url}
                target="_blank"
                rel="noreferrer"
                className="text-accent-gold hover:underline"
              >
                Original post ↗
              </a>
            )}
          </p>
        </article>
        <BadgeRow badges={entry.alsoOn} />
      </div>
    );
  };

  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-4">
        <header className="glass-panel p-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-accent-gold">Realm Feed</h1>
              <p className="text-text-muted text-sm mt-1">
                App posts, Instagram, and News in one chronological stream.
                Now is Settlement Year 415; 33 human days equal one in-world year.
              </p>
            </div>
            {includesApp && (
              <Link href="/posts/new" className="btn text-sm px-5 py-2 shrink-0">
                New Post
              </Link>
            )}
          </div>

          <div className="flex flex-wrap gap-2 mt-4" role="group" aria-label="Feed source">
            {SOURCE_CHIPS.map(({ value, label: chipLabel }) => (
              <button
                key={value}
                type="button"
                className={chip(source === value)}
                aria-pressed={source === value}
                onClick={() => setSource(value)}
              >
                {chipLabel}
              </button>
            ))}
          </div>

          {includesApp && (
            <div className="flex items-center gap-3 flex-wrap mt-4">
              <select
                value={factionFilter}
                onChange={(e) => setFactionFilter(e.target.value)}
                className="form-input py-2 text-base w-full sm:w-auto sm:min-w-[160px] max-w-full"
                aria-label="Filter app posts by city"
              >
                <option value="">All cities</option>
                {factions.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <label className="text-sm flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={followingOnly}
                  onChange={(e) => setFollowingOnly(e.target.checked)}
                />
                Following
              </label>
              {postsLoading && (
                <span className="text-text-muted text-sm">Loading app posts…</span>
              )}
            </div>
          )}

          {includesIg && (
            <div className="mt-4">
              {liveError && <p className="text-text-muted text-sm">{liveError}</p>}
              <input
                className="form-input mt-2 w-full"
                type="search"
                placeholder="Search Instagram summaries, accounts, dates…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search Instagram feed"
              />
              <div className="flex flex-wrap gap-2 mt-3" role="group" aria-label="Account filter">
                <button
                  type="button"
                  className={chip(account === "all")}
                  aria-pressed={account === "all"}
                  onClick={() => setAccount("all")}
                >
                  All · {igMerged.length}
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
                <button
                  type="button"
                  className={chip(category === "all")}
                  aria-pressed={category === "all"}
                  onClick={() => setCategory("all")}
                >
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
                {source === "instagram" && (
                  <button
                    type="button"
                    className="btn btn-secondary text-xs px-3 py-1 ml-auto"
                    aria-pressed={!newestFirst}
                    onClick={() => setNewestFirst((v) => !v)}
                  >
                    {newestFirst ? "Newest first ↓" : "Oldest first ↑"}
                  </button>
                )}
              </div>
            </div>
          )}

          <p className="text-text-muted text-sm mt-4">
            Showing {Math.min(shown, stream.length)}
            {pinned.length > 0 ? ` + ${pinned.length} pinned` : ""} of{" "}
            {entries.length}
            {source === "all"
              ? ` · ${counts.app} app · ${counts.instagram} Instagram · ${counts.news} news`
              : ""}
            {includesIg && live.length > 0
              ? ` · ${live.length} live from the monitor`
              : ""}
            {includesNews && source === "news" ? (
              <>
                {" · "}
                <Link href="/news" className="text-accent-gold hover:underline">
                  News journal
                </Link>
              </>
            ) : null}
          </p>
        </header>

        {includesApp && postsError && (
          <div className="glass-panel p-6 text-center space-y-3" role="alert">
            <p className="font-bold">{postsError}</p>
            <button
              type="button"
              className="btn text-sm px-4 py-2 min-h-11"
              disabled={postsLoading || loadingMore}
              onClick={() =>
                posts.length > 0
                  ? loadOlderPosts()
                  : setReloadKey((value) => value + 1)
              }
            >
              {postsLoading || loadingMore ? "Loading…" : "Try again"}
            </button>
          </div>
        )}

        {pinned.length > 0 && (
          <div className="flex flex-col gap-5">{pinned.map(renderEntry)}</div>
        )}

        {stream.length === 0 && !postsLoading && (
          <div className="glass-panel p-12 text-center">
            <p className="text-text-muted mb-4">
              {source === "app"
                ? "No posts yet. Be the first to write lore."
                : "Nothing matches these filters."}
            </p>
            {source === "app" && (
              <Link href="/posts/new" className="btn">
                Create Post
              </Link>
            )}
          </div>
        )}

        <div className="flex flex-col gap-5">
          {stream.slice(0, shown).map(renderEntry)}
        </div>

        {domHasMore && (
          <button
            type="button"
            className="btn btn-secondary w-full min-h-11"
            onClick={() => setShown((n) => n + PAGE)}
          >
            Show more ({stream.length - shown} remaining)
          </button>
        )}
        {!domHasMore && includesApp && appHasMore && (
          <button
            type="button"
            className="btn btn-secondary w-full min-h-11"
            disabled={loadingMore}
            aria-busy={loadingMore}
            onClick={loadOlderPosts}
          >
            {loadingMore ? "Loading older app posts…" : "Load older app posts"}
          </button>
        )}
      </div>
    </div>
  );
}
