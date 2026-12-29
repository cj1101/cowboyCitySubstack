// Shared static-data access for scripts/sim-cli.mjs + sim-export.mjs.
// Reads only committed static JSON (feed backfill, master timeline,
// world state, actions schema) — no credentials, no network. Live
// Firestore reads live in sim-cli.mjs behind --live, using the same
// credential pattern as scripts/ig-ingest.mjs.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const readJson = (p) => JSON.parse(readFileSync(resolve(process.cwd(), p), "utf8"));

export const datasets = {
  feed: () => readJson("lib/instagram/feed-items.json"),
  timeline: () => readJson("lib/timeline/master-events.json"),
  cities: () =>
    readJson("lib/world/world-state.json").cities.map((c) => ({
      id: c.id, name: c.name, region: c.region, control: c.control,
      npcStaticWhileUnassigned: c.npcStaticWhileUnassigned, ...c.simple,
    })),
  stats: () =>
    readJson("lib/world/world-state.json").cities.flatMap((c) =>
      Object.entries(c.stats).map(([stat, s]) => ({
        cityId: c.id, city: c.name, stat,
        value: typeof s.value === "object" && s.value !== null ? JSON.stringify(s.value) : s.value,
        visibility: s.visibility, source: s.source, confidence: s.confidence, note: s.note ?? "",
      }))),
  "actions-schema": () => readJson("lib/world/actions-schema.json").actions,
  chatter: () => readJson("lib/world/world-state.json").chatter,
  compatibility: () =>
    Object.entries(readJson("lib/world/world-state.json").compatibility).flatMap(([a, row]) =>
      Object.entries(row).map(([b, score]) => ({ cityA: a, cityB: b, compatibility: score }))),
};

export function toCsv(rows) {
  if (!rows.length) return "";
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const esc = (v) => {
    const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n") + "\n";
}

export function render(rows, format) {
  return format === "csv" ? toCsv(rows) : JSON.stringify(rows, null, 1) + "\n";
}
