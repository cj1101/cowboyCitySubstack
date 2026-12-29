"use client";

import { useState } from "react";

/**
 * Lazy document embed: nothing loads until the reader clicks, so the
 * Information tab stays fast. Download links are plain anchors.
 */
export function DocEmbed({ docId, title }: { docId: string; title: string }) {
  const [loaded, setLoaded] = useState(false);
  const base = `https://docs.google.com/document/d/${docId}`;
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {!loaded && (
          <button type="button" className="btn btn-secondary text-sm px-4 py-2" onClick={() => setLoaded(true)}>
            Load this page
          </button>
        )}
        {(["pdf", "txt", "docx"] as const).map((format) => (
          <a
            key={format}
            href={`${base}/export?format=${format}`}
            className="btn btn-secondary text-sm px-4 py-2"
            download
          >
            Download {format === "docx" ? "Word" : format.toUpperCase()}
          </a>
        ))}
      </div>
      {loaded && (
        <iframe
          src={`${base}/preview`}
          title={title}
          loading="lazy"
          className="w-full mt-3 rounded border border-accent-gold"
          style={{ height: "70vh" }}
        />
      )}
    </div>
  );
}
