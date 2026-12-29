/**
 * /buildings — realm building registry browser (Phase 2b).
 * Static server shell over lib/world/buildings.json (lore seed);
 * filtering/search/export are one client island. Coordinates and
 * city borders stay null until a BlueMap/world snapshot lands —
 * the registry never invents a location. Pipeline design:
 * sim-build/BUILDING-REGISTRY.md.
 */
import Link from "next/link";
import { BuildingsBrowser } from "@/components/world/BuildingsBrowser";
import { buildings, cityBorders, effectModel, registryNote } from "@/lib/world/buildings";

export default function BuildingsPage() {
  const recorded = buildings.filter((b) => b.confidence === "recorded").length;
  const placed = buildings.filter((b) => b.coordinates).length;
  const districts = cityBorders.reduce((n, c) => n + c.districts.length, 0);
  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="glass-panel p-6">
          <h1 className="text-3xl font-bold text-accent-gold">Building Registry</h1>
          <p className="text-text-muted mt-2">
            Every named building and place the lore records — {buildings.length} entries
            ({recorded} recorded, the rest inferred from franchises/institutions or flagged
            uncertain where sources conflict), {districts} districts, {placed} with recorded
            coordinates. New Minecraft builds will be recognized from world snapshots, matched
            to signs and lore, reviewed, and fed into the simulation — a new restaurant in
            Cascadia becomes jobs, food and vibrancy, not just blocks. City stats live on{" "}
            <Link href="/world" className="underline hover:text-accent-gold">World</Link>;
            hand-placed pins and borders on the{" "}
            <Link href="/maps" className="underline hover:text-accent-gold">Realm Map</Link>.
          </p>
          <p className="text-text-muted mt-2 text-sm">{registryNote}</p>
          <p className="text-text-muted mt-2 text-sm">
            Sim effects are modeled bands, not canon: {effectModel.formula}
          </p>
          <p className="text-text-muted mt-2 text-sm">
            How new builds enter: the GM classifies each recognized building and its
            effects apply automatically — the city owner may override the classification
            or argue the stats with the GM. Owners are authoritative on their city
            borders, and land is disputable and conquerable. A build stays off the
            public registry only if its owner clarifies that with the GM.
          </p>
        </div>
        <BuildingsBrowser />
      </div>
    </div>
  );
}
