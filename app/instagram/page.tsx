import { InstagramFeed } from "@/components/instagram/InstagramFeed";

/**
 * The realm's Instagram accounts as one feed (sim build Phase A):
 * embedded 476-post backfill plus live monitor-ingested items.
 * Member gating comes from MembershipGate in the root layout, same as
 * the other tabs.
 */
export default function InstagramPage() {
  return <InstagramFeed />;
}
