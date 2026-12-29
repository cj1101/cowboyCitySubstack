/**
 * Unified feed merge logic (Feed + Instagram + News → one stream).
 *
 * Pure and dependency-light so the dedupe rules can be reasoned about
 * (and unit-tested) without Firestore or React. The component
 * (components/feed/UnifiedFeed.tsx) owns fetching/filtering UI state;
 * this module owns: news-card construction from the static JSON,
 * URL normalization/extraction, cross-source dedupe, and ordering.
 *
 * Sources (all public-only by construction — secret actions never
 * enter any of these datasets, and nothing private is added here):
 *   - app posts      Firestore `posts` page (member posts, PostCard)
 *   - instagram      embedded 476-post backfill + live `igFeedItems`
 *   - news           static lib/news/headlines.json (News of the Day)
 *                    + lib/news/editions.json (News of the Week)
 *
 * Dedupe rules, in order:
 *   1. Within Instagram: backfill vs live by `id`, live wins; then by
 *      normalized URL, live wins (a live doc keyed by shortcode and a
 *      backfill row keyed by numeric id are the same post).
 *   2. Within each source: by `id`, first occurrence wins.
 *   3. Across sources, by raw `id` and by normalized URL. A URL is
 *      claimed by: an app post (every URL in its title/body), an IG
 *      item (its post URL), and a News-of-the-Day headline (its source
 *      IG URL — headlines are derived from IG posts, so in the All
 *      view they would otherwise duplicate the IG card verbatim).
 *      Winner priority: app > instagram > news. Rationale: a member's
 *      own post embedding an IG link is the richest artifact; the IG
 *      post itself beats a headline paraphrase of it. The loser is
 *      suppressed and the winner gains an "also on" badge linking to
 *      the suppressed artifact (e.g. IG card + "News of the Day" badge
 *      → /news; app post + "Also on Instagram" badge → the IG post).
 *   4. News-of-the-Week edition cards are aggregates (a whole journal
 *      edition), not a single dispatch, so they claim no constituent
 *      URLs and are never suppressed by / never suppress an IG card;
 *      they dedupe only by their own edition id.
 *   5. Dedupe runs only among the sources the current filter includes
 *      (and after per-source filters), so e.g. ?source=news still
 *      shows headlines whose IG originals exist, and an IG item
 *      filtered out by account/search lets its headline surface.
 *
 * Ordering: one chronological stream, newest first. IG/news dates are
 * day-granular (YYYY-MM-DD) and are placed at UTC noon so same-day app
 * posts interleave by their real timestamps instead of clustering at
 * midnight. Ties break app > instagram > news, then id descending —
 * fully deterministic for a given input set.
 */

import type { IgFeedItem } from "@/lib/instagram/types";
import type { Post } from "@/lib/types";

export type FeedSource = "all" | "instagram" | "app" | "news";
export type FeedKind = "app" | "instagram" | "news";

export function parseFeedSource(value: string | null | undefined): FeedSource {
  return value === "instagram" || value === "app" || value === "news"
    ? value
    : "all";
}

export function sourceIncludes(source: FeedSource, kind: FeedKind): boolean {
  return source === "all" || source === kind;
}

/* ------------------------------------------------------------------ */
/* URL normalization / extraction                                      */
/* ------------------------------------------------------------------ */

/**
 * Canonical form for dedupe comparison only (never for display):
 * https, no "www.", no query/fragment/trailing slash, lowercase host,
 * and Instagram /reel//reels//tv/ folded to /p/ (same post, different
 * share path). Returns "" for anything that is not an http(s) URL.
 */
export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim().replace(/[),.;\]]+$/, "");
  if (!trimmed) return "";
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^(www\.)?instagram\.com\//i.test(trimmed)
      ? `https://${trimmed}`
      : "";
  if (!withScheme) return "";
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return "";
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  let path = url.pathname.replace(/\/+$/, "");
  if (host === "instagram.com") {
    path = path.replace(/^\/(reel|reels|tv)\//, "/p/");
  }
  return `https://${host}${path}`;
}

const URL_RE =
  /https?:\/\/[^\s<>"')\]]+|(?:www\.)?instagram\.com\/(?:p|reel|reels|tv)\/[A-Za-z0-9_-]+\/?/gi;

/** Every normalized URL mentioned in free text (post title/body). */
export function extractNormalizedUrls(text: string): string[] {
  if (!text) return [];
  const found = new Set<string>();
  for (const match of text.match(URL_RE) ?? []) {
    const normalized = normalizeUrl(match);
    if (normalized) found.add(normalized);
  }
  return [...found];
}

/* ------------------------------------------------------------------ */
/* News cards (static JSON → feed entries)                             */
/* ------------------------------------------------------------------ */

export interface NewsCard {
  id: string;
  kind: "day" | "week";
  /** Headline text (day) or edition title (week). */
  title: string;
  /** YYYY-MM-DD the card sorts by (item date / week ending). */
  date: string;
  sy: number;
  category: string;
  account: string;
  author: string;
  /** Edition dispatch summary line (week); "" for headlines. */
  summary: string;
  /** Original IG post URL (day headlines); "" for editions. */
  url: string;
  /** In-app destination; always the journal. */
  href: "/news";
}

interface HeadlinesFile {
  date: string;
  sy: number;
  title: string;
  headlines: {
    headline: string;
    account: string;
    author: string;
    date: string;
    sy: number;
    category: string;
    url: string;
  }[];
}

interface EditionsFile {
  editions: {
    id: string;
    weekEnding: string;
    sy: number;
    title: string;
    quietWeek?: boolean;
    captionDraft?: string;
    sections: { category: string; items: { summary: string; url: string }[] }[];
  }[];
}

export function buildNewsCards(
  headlinesData: unknown,
  editionsData: unknown
): NewsCard[] {
  const cards: NewsCard[] = [];
  const day = headlinesData as HeadlinesFile;
  for (const [index, h] of (day?.headlines ?? []).entries()) {
    cards.push({
      // Stable across regenerations: the source post URL is the identity.
      id: `news-day:${normalizeUrl(h.url) || `${day.date}:${index}`}`,
      kind: "day",
      title: h.headline,
      date: h.date,
      sy: h.sy,
      category: h.category ?? "",
      account: h.account ?? "",
      author: h.author ?? "",
      summary: "",
      url: h.url ?? "",
      href: "/news",
    });
  }
  const week = editionsData as EditionsFile;
  for (const edition of week?.editions ?? []) {
    const dispatchCount = edition.sections.reduce(
      (n, section) => n + section.items.length,
      0
    );
    const categories = edition.sections.map((s) => s.category).join(", ");
    cards.push({
      id: edition.id,
      kind: "week",
      title: edition.title,
      date: edition.weekEnding,
      sy: edition.sy,
      category: categories,
      account: "",
      author: "",
      summary: edition.quietWeek
        ? "A quiet week in the realm — no dispatches filed."
        : `${dispatchCount} dispatch${dispatchCount === 1 ? "" : "es"}${
            categories ? ` · ${categories}` : ""
          }. Full journal in News.`,
      url: "",
      href: "/news",
    });
  }
  return cards;
}

/* ------------------------------------------------------------------ */
/* Merge / dedupe / order                                              */
/* ------------------------------------------------------------------ */

export interface AlsoOnBadge {
  label: string;
  href: string;
  external: boolean;
}

export type FeedEntry =
  | {
      kind: "app";
      id: string;
      at: number;
      post: Post;
      pinned: boolean;
      alsoOn: AlsoOnBadge[];
    }
  | {
      kind: "instagram";
      id: string;
      at: number;
      item: IgFeedItem;
      alsoOn: AlsoOnBadge[];
    }
  | {
      kind: "news";
      id: string;
      at: number;
      card: NewsCard;
      alsoOn: AlsoOnBadge[];
    };

const PRIORITY: Record<FeedKind, number> = { app: 3, instagram: 2, news: 1 };

/** Day-granular date → epoch ms at UTC noon (see header note). */
export function dateToAt(date: string): number {
  const ms = Date.parse(`${date}T12:00:00Z`);
  return Number.isNaN(ms) ? 0 : ms;
}

/** Backfill + live IG items merged: live wins by id, then by URL. */
export function mergeIgItems(
  backfill: IgFeedItem[],
  live: IgFeedItem[]
): IgFeedItem[] {
  const byId = new Map<string, IgFeedItem>();
  for (const item of backfill) byId.set(item.id, item);
  for (const item of live) byId.set(item.id, item);
  const byUrl = new Map<string, IgFeedItem>();
  const urlLess: IgFeedItem[] = [];
  // Backfill first so a live item overwrites it on URL collision.
  const ordered = [...byId.values()].sort(
    (a, b) => Number(a.source === "live") - Number(b.source === "live")
  );
  for (const item of ordered) {
    const url = normalizeUrl(item.url);
    if (url) byUrl.set(url, item);
    else urlLess.push(item);
  }
  return [...byUrl.values(), ...urlLess];
}

function claimedUrls(entry: FeedEntry): string[] {
  switch (entry.kind) {
    case "app":
      return extractNormalizedUrls(
        `${entry.post.title ?? ""}\n${entry.post.body ?? ""}`
      );
    case "instagram": {
      const url = normalizeUrl(entry.item.url);
      return url ? [url] : [];
    }
    case "news": {
      // Headlines claim their source post; edition aggregates claim none.
      if (entry.card.kind !== "day") return [];
      const url = normalizeUrl(entry.card.url);
      return url ? [url] : [];
    }
  }
}

/** Badge the winner wears for a suppressed loser. */
function badgeFor(loser: FeedEntry): AlsoOnBadge | null {
  switch (loser.kind) {
    case "instagram":
      return loser.item.url
        ? { label: "Also on Instagram", href: loser.item.url, external: true }
        : null;
    case "news":
      return {
        label:
          loser.card.kind === "day" ? "News of the Day" : "News of the Week",
        href: loser.card.href,
        external: false,
      };
    case "app":
      // An app post only loses to another app post (same id/URL); the
      // survivor already is the app artifact, so no badge is needed.
      return null;
  }
}

export interface MergeFeedInput {
  source: FeedSource;
  /** Already city/following-filtered by the caller. */
  posts: Post[];
  /** Already account/category/search-filtered; backfill+live pre-merged. */
  igItems: IgFeedItem[];
  newsCards: NewsCard[];
  /** Oldest-first is only meaningful for the fully-loaded IG archive. */
  newestFirst?: boolean;
}

export function mergeFeed(input: MergeFeedInput): FeedEntry[] {
  const candidates: FeedEntry[] = [];

  if (sourceIncludes(input.source, "app")) {
    const seen = new Set<string>();
    for (const post of input.posts) {
      if (seen.has(post.id)) continue;
      seen.add(post.id);
      candidates.push({
        kind: "app",
        id: post.id,
        at: post.createdAt?.toMillis?.() ?? 0,
        post,
        pinned: Boolean(post.pinned && post.type === "announcement"),
        alsoOn: [],
      });
    }
  }
  if (sourceIncludes(input.source, "instagram")) {
    const seen = new Set<string>();
    for (const item of input.igItems) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      candidates.push({
        kind: "instagram",
        id: item.id,
        at: dateToAt(item.date),
        item,
        alsoOn: [],
      });
    }
  }
  if (sourceIncludes(input.source, "news")) {
    const seen = new Set<string>();
    for (const card of input.newsCards) {
      if (seen.has(card.id)) continue;
      seen.add(card.id);
      candidates.push({
        kind: "news",
        id: card.id,
        at: dateToAt(card.date),
        card,
        alsoOn: [],
      });
    }
  }

  // Cross-source dedupe: highest priority claims each id / URL first;
  // a later (lower-or-equal priority) claimant is suppressed and, when
  // it represents a different surface, leaves a badge on the winner.
  const byPriority = [...candidates].sort(
    (a, b) => PRIORITY[b.kind] - PRIORITY[a.kind] || b.at - a.at
  );
  const idWinner = new Map<string, FeedEntry>();
  const urlWinner = new Map<string, FeedEntry>();
  const kept = new Set<FeedEntry>();
  for (const entry of byPriority) {
    const urls = claimedUrls(entry);
    // Cross-source only: two app posts linking the same article (or two
    // headlines citing one post) are distinct artifacts and both stay;
    // same-source duplicates were already removed by id above.
    const crossSource = (other: FeedEntry | undefined) =>
      other && other.kind !== entry.kind ? other : undefined;
    const winner =
      crossSource(idWinner.get(entry.id)) ??
      urls.map((url) => crossSource(urlWinner.get(url))).find(Boolean);
    if (winner && winner !== entry) {
      const badge = badgeFor(entry);
      if (
        badge &&
        !winner.alsoOn.some(
          (b) => b.label === badge.label && b.href === badge.href
        )
      ) {
        winner.alsoOn.push(badge);
      }
      continue;
    }
    kept.add(entry);
    if (!idWinner.has(entry.id)) idWinner.set(entry.id, entry);
    for (const url of urls) {
      if (!urlWinner.has(url)) urlWinner.set(url, entry);
    }
  }

  const direction = input.newestFirst === false ? -1 : 1;
  return candidates
    .filter((entry) => kept.has(entry))
    .sort(
      (a, b) =>
        direction *
        (b.at - a.at ||
          PRIORITY[b.kind] - PRIORITY[a.kind] ||
          b.id.localeCompare(a.id))
    );
}
