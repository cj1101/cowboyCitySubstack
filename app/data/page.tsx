/**
 * /data — Data section (nav reorganization): data agent beside exports,
 * intuitive selector, merged timeline/map/lore views. Static server
 * component: slim rows from committed JSON, fog/private excluded here.
 */
import world from "@/lib/world/world-state.json";
import economy from "@/lib/world/economy.json";
import buildings from "@/lib/world/buildings.json";
import history from "@/lib/world/history.json";
import rescaled from "@/lib/world/rescaled.json";
import { DataHub, type Dataset, type Row } from "@/components/data/DataHub";

const slim = (rows: Record<string, unknown>[], keys: string[]): Row[] =>
  rows.map((r) => Object.fromEntries(keys.map((k) => [k, (typeof r[k] === "number" || typeof r[k] === "string" ? r[k] : null) as string | number | null])));

export default async function DataPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view = "" } = await searchParams;
  const datasets: Dataset[] = [
    { id: "cities", label: "Cities", category: "World", description: "City headline stats (GDP, vibrancy, titles).",
      rows: world.cities.map((c) => ({ name: c.name, region: c.region, gdpRubars: c.simple.gdpRubars, vibrancy: c.simple.vibrancy, titles: c.simple.titles })) },
    { id: "institutions", label: "Institutions", category: "Economy", description: "Every institution: revenue, tourist/local split, employment, confidence.",
      rows: slim(economy.institutions as Record<string, unknown>[], ["name", "city", "sector", "revenueRubarsPerYearMid", "touristRevenueRubars", "localRevenueRubars", "surplusRubars", "employment", "confidence", "visibility"]) },
    { id: "trade-routes", label: "Trade routes", category: "Economy", description: "Routes and material flows between cities.",
      rows: slim(economy.tradeRoutes as Record<string, unknown>[], ["id", "fromCity", "toCity", "goods", "volumeRubarsPerYear", "confidence"]) },
    { id: "buildings", label: "Buildings", category: "World", description: "Building registry with type, status, confidence.",
      rows: slim(buildings.buildings as Record<string, unknown>[], ["name", "city", "type", "status", "confidence", "scale"]) },
    { id: "rescaled-beds", label: "Rescaled to beds", category: "World", description: "Population = housing capacity (1 bed = 1 person, big bed = 2; mayor-commissioned only). GDP/economy/movement scaled by the same factor; 0 = no standing registered homes yet.",
      rows: rescaled.cities.map((c) => ({ city: c.city, beds: c.bedsStanding, population: c.population, referencePopulation: c.referencePopulationMid, gdpRescaledRubars: c.gdpRubarsRescaled, gdpSnapshotSY395: c.gdpRubarsSnapshotSY395, jobsRescaled: c.institutionJobsRescaled })) },
    { id: "history", label: "History observations", category: "History", description: "SY-timestamped canonical observations (public/reported only).",
      rows: slim((history.observations as Record<string, unknown>[]).filter((o) => o.visibility === "public" || o.visibility === "reported"), ["entityId", "metric", "sy", "value", "unit", "confidence", "visibility"]) },
  ];
  return (
    <div className="wood-texture min-h-[calc(100vh-4rem)] p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="glass-panel p-6">
          <h1 className="text-3xl font-bold text-accent-gold">Data</h1>
          <p className="text-text-muted mt-2">Pick a dataset, field, and graph — or ask the data agent. Deep tables: <a className="underline" href="/economy">Economy</a>, <a className="underline" href="/movement">Movement</a>, <a className="underline" href="/buildings">Buildings</a>, <a className="underline" href="/world">World</a>. Exports carry confidence/visibility; fog stays fog.</p>
        </div>
        <DataHub datasets={datasets} view={view} />
      </div>
    </div>
  );
}
