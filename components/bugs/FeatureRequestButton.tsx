"use client";

/**
 * Feature-upgrade button (CJ dashboard phase): maximal-detail capture into
 * the `feature_requests` queue. Routing (design: sim-build/BUG-ROUTING.md):
 * bugs -> Discord #bug-fixes, features -> #swe-room, and CJ confirms before
 * anything enters the pod queue. The app never posts to Discord directly —
 * a fabric runner drains the queue with credentials held host-side.
 */
import { useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { useAuth } from "@/components/auth/AuthProvider";
import { getClientDb } from "@/lib/firebase";
import { getBuildId } from "@/lib/bugs/build-info";

export function FeatureRequestButton() {
  const { user, profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [note, setNote] = useState("");
  if (!user) return null;

  const submit = async () => {
    if (!title.trim() || detail.trim().length < 10) { setNote("Give it a title and a sentence or two of detail."); return; }
    const payload = {
      kind: "feature",
      title: title.trim().slice(0, 200),
      detail: detail.trim().slice(0, 4000),
      route: typeof window !== "undefined" ? window.location.pathname.slice(0, 300) : "",
      buildId: getBuildId().slice(0, 80),
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 300) : "",
      viewport: typeof window !== "undefined" ? { w: window.innerWidth, h: window.innerHeight } : null,
      reporterUid: user.uid,
      reporterName: (profile?.displayName ?? "Member").slice(0, 80),
      status: "awaiting-cj-confirmation",
      discordTarget: "#swe-room",
      createdAt: serverTimestamp(),
    };
    try {
      await addDoc(collection(getClientDb(), "feature_requests"), payload);
      setNote("Queued. CJ confirms before it goes to #swe-room / the pod queue.");
      setTitle(""); setDetail("");
    } catch {
      setNote("Queue write blocked — updated Firestore rules need deploying. Your text is still here; copy it to CJ meanwhile.");
    }
  };

  return (
    <span className="inline-flex flex-col gap-2">
      <button type="button" className="underline underline-offset-2 hover:text-accent-gold" onClick={() => setOpen(!open)}>
        Suggest a feature
      </button>
      {open && (
        <span className="flex flex-col gap-2 max-w-md">
          <input className="form-input" placeholder="Feature title" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Feature title" />
          <textarea className="form-input" rows={3} placeholder="What should it do? Who is it for? Any examples?" value={detail} onChange={(e) => setDetail(e.target.value)} aria-label="Feature detail" />
          <span className="text-xs">Page, build, browser and viewport attach automatically. Bugs: use “Report a bug” (routes to #bug-fixes).</span>
          <button type="button" className="btn btn-primary text-xs px-3 py-1 self-start" onClick={submit}>Queue feature request</button>
          {note ? <span role="status">{note}</span> : null}
        </span>
      )}
    </span>
  );
}
