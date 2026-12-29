import { Suspense } from "react";
import { UnifiedFeed } from "@/components/feed/UnifiedFeed";

/**
 * The one feed: app posts + Instagram + News in a single chronological
 * stream (components/feed/UnifiedFeed.tsx), source-filtered via
 * ?source=all|instagram|app|news. Suspense boundary is required for
 * useSearchParams. Posts also remain reachable at their /posts routes;
 * the News journal archive stays at /news.
 */
export default function FeedPage() {
  return (
    <Suspense
      fallback={<div className="text-center py-16 text-text-muted">Loading…</div>}
    >
      <UnifiedFeed />
    </Suspense>
  );
}
