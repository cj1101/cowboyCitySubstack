"use client";

// Outbound Instagram approval queue (sim build Phase A): data model +
// review UI only. Approving marks an item ready; nothing is sent from
// here. The Phase D sender consumes `approved` items. Sheriff-gated by
// firestore.rules (igApprovalQueue) and by living on /sheriff.
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  decideIgApprovalItem,
  proposeIgApprovalItem,
  subscribeIgApprovalQueue,
} from "@/lib/firestore/instagram";
import type { IgApprovalItem, IgApprovalKind } from "@/lib/instagram/types";

const ACCOUNTS = [
  "real_cascadia",
  "realcowboy_city",
  "evan.city",
  "keatonthemayor",
  "corals.corner_",
  "htown.tribune",
] as const;

function when(ms: number): string {
  return ms ? new Date(ms).toLocaleString() : "—";
}

export function ApprovalQueue() {
  const { user } = useAuth();
  const [items, setItems] = useState<IgApprovalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionId, setActionId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const [kind, setKind] = useState<IgApprovalKind>("post");
  const [fromAccount, setFromAccount] = useState<string>(ACCOUNTS[0]);
  const [toAccount, setToAccount] = useState("");
  const [text, setText] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [context, setContext] = useState("");
  const [proposing, setProposing] = useState(false);

  useEffect(
    () =>
      subscribeIgApprovalQueue(
        (next) => {
          setItems(next);
          setLoading(false);
          setError("");
        },
        () => {
          setLoading(false);
          setError(
            "Could not load the queue. If this is the first run, deploy firestore.rules (igApprovalQueue) first — see DEPLOY.md."
          );
        }
      ),
    []
  );

  const decide = async (item: IgApprovalItem, status: "approved" | "rejected") => {
    if (!user) return;
    if (!confirm(`${status === "approved" ? "Approve" : "Reject"} this ${item.kind}? Nothing is sent yet either way.`))
      return;
    setActionId(item.id);
    try {
      await decideIgApprovalItem(item.id, status, user.uid, notes[item.id] ?? "");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to record decision");
    } finally {
      setActionId(null);
    }
  };

  const propose = async () => {
    if (!user || !text.trim()) return;
    if (kind === "dm" && !toAccount.trim()) {
      alert("A DM needs a recipient account.");
      return;
    }
    setProposing(true);
    try {
      await proposeIgApprovalItem({
        kind,
        fromAccount,
        toAccount: kind === "dm" ? toAccount : "",
        text: text.trim(),
        mediaUrl: kind === "post" ? mediaUrl.trim() : "",
        proposedBy: user.uid,
        context: context.trim(),
      });
      setText("");
      setMediaUrl("");
      setContext("");
      setToAccount("");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to propose item");
    } finally {
      setProposing(false);
    }
  };

  const pending = items.filter((i) => i.status === "pending");
  const decided = items.filter((i) => i.status !== "pending");

  return (
    <div className="space-y-6">
      <form
        className="border border-primary-brown rounded-lg p-4 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void propose();
        }}
      >
        <h3 className="font-bold text-accent-gold">Propose an outbound item</h3>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Kind">
          {(["post", "dm"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              className={kind === k ? "btn text-sm px-4 py-2" : "btn btn-secondary text-sm px-4 py-2"}
              onClick={() => setKind(k)}
            >
              {k === "post" ? "Post" : "DM"}
            </button>
          ))}
          <select
            className="form-input py-2"
            value={fromAccount}
            onChange={(e) => setFromAccount(e.target.value)}
            aria-label="Sending account"
          >
            {ACCOUNTS.map((a) => (
              <option key={a} value={a}>
                @{a}
              </option>
            ))}
          </select>
          {kind === "dm" && (
            <input
              className="form-input py-2"
              placeholder="Recipient @username"
              value={toAccount}
              onChange={(e) => setToAccount(e.target.value)}
              aria-label="Recipient account"
            />
          )}
        </div>
        <textarea
          className="form-input w-full"
          rows={3}
          placeholder={kind === "post" ? "Caption…" : "Message…"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Text"
        />
        <div className="flex flex-wrap gap-2">
          {kind === "post" && (
            <input
              className="form-input py-2 flex-1 min-w-[200px]"
              placeholder="Media URL (optional)"
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              aria-label="Media URL"
            />
          )}
          <input
            className="form-input py-2 flex-1 min-w-[200px]"
            placeholder="Context (situation, prompt…)"
            value={context}
            onChange={(e) => setContext(e.target.value)}
            aria-label="Context"
          />
          <button type="submit" className="btn text-sm px-4 py-2 disabled:opacity-50" disabled={proposing || !text.trim()}>
            {proposing ? "Proposing…" : "Add to queue"}
          </button>
        </div>
      </form>

      {loading && <p className="text-text-muted">Loading approval queue…</p>}
      {error && <p className="text-red-400">{error}</p>}
      {!loading && !error && pending.length === 0 && (
        <p className="text-text-muted text-center py-6">
          No pending outbound items. The queue is empty.
        </p>
      )}

      {pending.map((item) => (
        <div key={item.id} className="border border-primary-brown rounded-lg p-4 space-y-2">
          <p className="text-sm">
            <span className="font-bold text-accent-gold uppercase">{item.kind}</span>{" "}
            <span className="text-text-muted">
              from @{item.fromAccount}
              {item.kind === "dm" ? ` to @${item.toAccount}` : ""} · proposed {when(item.createdAtMs)}
              {item.context ? ` · ${item.context}` : ""}
            </span>
          </p>
          <p className="whitespace-pre-wrap">{item.text}</p>
          {item.mediaUrl && (
            <p className="text-sm">
              Media:{" "}
              <a href={item.mediaUrl} target="_blank" rel="noreferrer" className="text-accent-gold hover:underline break-all">
                {item.mediaUrl}
              </a>
            </p>
          )}
          <div className="flex flex-wrap gap-2 items-center">
            <input
              className="form-input py-2 flex-1 min-w-[180px]"
              placeholder="Decision note (optional)"
              value={notes[item.id] ?? ""}
              onChange={(e) => setNotes((n) => ({ ...n, [item.id]: e.target.value }))}
              aria-label="Decision note"
            />
            <button
              type="button"
              className="btn text-sm px-4 py-2 disabled:opacity-50"
              disabled={actionId === item.id}
              onClick={() => void decide(item, "approved")}
            >
              Approve
            </button>
            <button
              type="button"
              className="btn btn-danger text-sm px-4 py-2 disabled:opacity-50"
              disabled={actionId === item.id}
              onClick={() => void decide(item, "rejected")}
            >
              Reject
            </button>
          </div>
        </div>
      ))}

      {decided.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-bold text-accent-gold">Decided</h3>
          {decided.map((item) => (
            <div key={item.id} className="border border-primary-brown rounded-lg p-3 opacity-80">
              <p className="text-sm text-text-muted">
                <span className="font-bold uppercase">{item.status}</span> · {item.kind} from @
                {item.fromAccount}
                {item.kind === "dm" ? ` to @${item.toAccount}` : ""} · decided {when(item.decidedAtMs)}
                {item.decisionNote ? ` · “${item.decisionNote}”` : ""}
              </p>
              <p className="whitespace-pre-wrap mt-1">{item.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
