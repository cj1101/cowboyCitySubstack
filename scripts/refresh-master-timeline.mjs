// Regenerates lib/timeline/master-events.json from the timeline-visual
// working data (events.json + events-compressed.json). Run after the
// master chronology changes: node scripts/refresh-master-timeline.mjs [srcDir]
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const src = process.argv[2] ?? join(homedir(), "workspace/cowboy-city/timeline-visual");
const events = JSON.parse(readFileSync(join(src, "events.json"), "utf8"));
const compressed = JSON.parse(readFileSync(join(src, "events-compressed.json"), "utf8"));
const key = new Set(compressed.map((e) => `${e.title}|${e.sy_year}`));
const out = events.map((e) => ({
  title: e.title,
  summary: e.summary,
  category: e.category,
  importance: Number(e.importance),
  // The intro/"now" card sorts at SY415 (bottom), not first.
  syYear: e.title.startsWith("How to read") ? 415 : e.title.startsWith("Anarchy survival") ? -13.9 : Number(e.sy_year),
  sbLabel: e.sb_label,
  realDate: e.real_date,
  canon: e.canon,
  key: key.has(`${e.title}|${e.sy_year}`),
}));
out.sort((a, b) => a.syYear - b.syYear);
writeFileSync("lib/timeline/master-events.json", JSON.stringify(out, null, 1) + "\n");
console.log(`Wrote ${out.length} events (${out.filter((e) => e.key).length} compressed).`);
