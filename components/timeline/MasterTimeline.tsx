"use client";

// Master lore timeline: one continuous stream anchored by RFL Super Block
// championships. Data is generated from ~/workspace/cowboy-city/timeline-visual
// (events.json + events-compressed.json) — refresh with
// `node scripts/refresh-master-timeline.mjs` after the timeline data changes.
import { useMemo, useRef, useState } from "react";
import events from "@/lib/timeline/master-events.json";

type TimelineEvent = (typeof events)[number];

const CATEGORIES = ["all", ...Array.from(new Set(events.map((e) => e.category)))];

function isAnchor(e: TimelineEvent) {
  return /^Super Block \d+:/.test(e.title);
}
function anchorNumber(e: TimelineEvent) {
  return Number(e.title.match(/^Super Block (\d+):/)?.[1] ?? 0);
}
function syLabel(e: TimelineEvent) {
  if (e.title.startsWith("How to read")) return "SY 415 · Now";
  const y = Math.floor(e.syYear);
  return y < 0 ? `SY ${y}` : `SY ${y}`;
}

export function MasterTimeline() {
  const [complete, setComplete] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [majorOnly, setMajorOnly] = useState(false);
  const cardRefs = useRef(new Map<string, HTMLElement>());

  const anchors = useMemo(
    () => events.filter(isAnchor).sort((a, b) => anchorNumber(a) - anchorNumber(b)),
    []
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((e) => {
      if (!complete && !e.key) return false;
      if (category !== "all" && e.category !== category) return false;
      if (majorOnly && e.importance > 1 && !isAnchor(e)) return false;
      if (q && !`${e.title} ${e.summary} ${e.sbLabel}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [complete, query, category, majorOnly]);

  const jumpTo = (e: TimelineEvent) => {
    setComplete(true);
    setQuery("");
    setCategory("all");
    setMajorOnly(false);
    requestAnimationFrame(() => {
      cardRefs.current.get(e.title)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="glass-panel p-6">
          <h1 className="text-3xl font-bold text-accent-gold">Master Timeline</h1>
          <p className="text-text-muted mt-2">
            One chronicle of the realm, anchored by Super Block championships.
            Now is Settlement Year 415; 33 human days equal one in-world year.
          </p>
          <div className="flex flex-wrap gap-2 mt-4" role="group" aria-label="Timeline length">
            <button type="button" className={!complete ? "btn text-sm px-4 py-2" : "btn btn-secondary text-sm px-4 py-2"} onClick={() => setComplete(false)}>
              Compressed · 80
            </button>
            <button type="button" className={complete ? "btn text-sm px-4 py-2" : "btn btn-secondary text-sm px-4 py-2"} onClick={() => setComplete(true)}>
              Complete · {events.length}
            </button>
            <button type="button" className={majorOnly ? "btn text-sm px-4 py-2" : "btn btn-secondary text-sm px-4 py-2"} onClick={() => setMajorOnly((v) => !v)} aria-pressed={majorOnly}>
              Major only
            </button>
          </div>
          <input
            className="form-input mt-4 w-full"
            type="search"
            placeholder="Search events…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search timeline events"
          />
          <div className="flex flex-wrap gap-2 mt-3" role="group" aria-label="Category filter">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                aria-pressed={category === c}
                className={category === c ? "btn text-xs px-3 py-1 capitalize" : "btn btn-secondary text-xs px-3 py-1 capitalize"}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 mt-4" aria-label="Super Block champions">
            {anchors.map((e) => (
              <button
                key={e.title}
                type="button"
                onClick={() => jumpTo(e)}
                title={e.title}
                className="text-xs px-2 py-1 rounded border border-accent-gold text-accent-gold hover:bg-accent-gold hover:text-white transition-colors"
              >
                S{anchorNumber(e)}
              </button>
            ))}
          </div>
          <p className="text-text-muted text-sm mt-3">
            Showing {visible.length} of {events.length} events · {complete ? "complete chronology" : "compressed cut"}
          </p>
        </div>

        {visible.map((e) => {
          const anchor = isAnchor(e);
          const notCanon = e.canon !== "canon";
          return (
            <article
              key={`${e.title}-${e.syYear}`}
              ref={(el) => {
                if (el) cardRefs.current.set(e.title, el);
              }}
              className={`glass-panel p-4 scroll-mt-24 ${anchor ? "border-2 border-accent-gold" : ""} ${notCanon ? "border-dashed opacity-80" : ""}`}
            >
              <p className="text-xs font-bold text-accent-gold">
                {syLabel(e)} · {e.sbLabel}
                {e.realDate ? <span className="text-text-muted font-normal"> · {e.realDate}</span> : null}
              </p>
              <h2 className={`font-bold mt-1 ${anchor ? "text-xl" : "text-lg"}`}>{e.title}</h2>
              <p className="text-text-muted mt-1">{e.summary}</p>
              <p className="text-xs text-text-muted mt-2 capitalize">
                {e.category}
                {notCanon ? ` · ${e.canon.replace(/_/g, " ")}` : ""}
              </p>
            </article>
          );
        })}
        {visible.length === 0 && <p className="text-text-muted">No events match.</p>}
      </div>
    </div>
  );
}
