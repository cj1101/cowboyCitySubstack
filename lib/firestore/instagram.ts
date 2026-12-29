import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { getClientDb } from "@/lib/firebase";
import type {
  IgApprovalItem,
  IgApprovalKind,
  IgApprovalStatus,
  IgFeedItem,
} from "@/lib/instagram/types";

/**
 * Live Instagram feed items (`igFeedItems/{postId}`), written only by the
 * monitor ingestion script (Admin SDK, bypasses rules) and read by
 * members. The embedded backfill covers history; this collection carries
 * everything newer. See sim-build/MONITOR.md for the ingestion contract.
 */
export function subscribeIgFeedItems(
  onItems: (items: IgFeedItem[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(getClientDb(), "igFeedItems"),
    orderBy("date", "desc"),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) =>
      onItems(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            account: String(data.account ?? ""),
            author: String(data.author ?? ""),
            date: String(data.date ?? ""),
            sy: Number(data.sy ?? 0),
            media: String(data.media ?? "image"),
            url: String(data.url ?? ""),
            summary: String(data.summary ?? ""),
            category: String(data.category ?? "announcement"),
            likes: Number(data.likes ?? 0),
            comments: Number(data.comments ?? 0),
            source: "live" as const,
          };
        })
      ),
    (err) => onError(err)
  );
}

/** Outbound approval queue (`igApprovalQueue`), sheriff-gated by rules. */
export function subscribeIgApprovalQueue(
  onItems: (items: IgApprovalItem[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(getClientDb(), "igApprovalQueue"),
    orderBy("createdAt", "desc"),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) =>
      onItems(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            kind: (data.kind === "dm" ? "dm" : "post") as IgApprovalKind,
            fromAccount: String(data.fromAccount ?? ""),
            toAccount: String(data.toAccount ?? ""),
            text: String(data.text ?? ""),
            mediaUrl: String(data.mediaUrl ?? ""),
            status: String(data.status ?? "pending") as IgApprovalStatus,
            proposedBy: String(data.proposedBy ?? ""),
            context: String(data.context ?? ""),
            createdAtMs: data.createdAt?.toMillis?.() ?? 0,
            decidedBy: String(data.decidedBy ?? ""),
            decidedAtMs: data.decidedAt?.toMillis?.() ?? 0,
            decisionNote: String(data.decisionNote ?? ""),
          };
        })
      ),
    (err) => onError(err)
  );
}

export async function proposeIgApprovalItem(input: {
  kind: IgApprovalKind;
  fromAccount: string;
  toAccount: string;
  text: string;
  mediaUrl: string;
  proposedBy: string;
  context: string;
}): Promise<string> {
  const ref = await addDoc(collection(getClientDb(), "igApprovalQueue"), {
    kind: input.kind,
    fromAccount: input.fromAccount.replace(/^@/, "").trim(),
    toAccount: input.toAccount.replace(/^@/, "").trim(),
    text: input.text,
    mediaUrl: input.mediaUrl,
    status: "pending",
    proposedBy: input.proposedBy,
    context: input.context,
    createdAt: serverTimestamp(),
    decidedBy: "",
    decidedAt: null,
    decisionNote: "",
  });
  return ref.id;
}

export async function decideIgApprovalItem(
  id: string,
  status: Extract<IgApprovalStatus, "approved" | "rejected">,
  decidedBy: string,
  decisionNote: string
): Promise<void> {
  await updateDoc(doc(getClientDb(), "igApprovalQueue", id), {
    status,
    decidedBy,
    decidedAt: serverTimestamp(),
    decisionNote,
  });
}
