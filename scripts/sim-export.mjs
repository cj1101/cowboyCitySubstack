// Maximal CSV/JSON export of static realm data (Phase E).
// Usage:
//   node scripts/sim-export.mjs <dataset|all> [--format csv|json] [--out dir]
// Datasets: feed timeline cities stats actions-schema actions-registry headlines chatter compatibility buildings building-overlay
//   institutions trade-routes material-flows workflows residuals history city-economy
//   movement-cities tourist-flows domestic-tourism migration-flows commuting-matrix
//   movement-corridors location-districts institution-locations transport-nodes displacement-signals
//   shadow-sectors crime-corruption
// Default: JSON to stdout; --out writes cowboy-city-<dataset>.<format> files.
// Unknown values stay blank/null — exports never invent (Nether rule).
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { datasets, render } from "./sim-data.mjs";

const args = process.argv.slice(2);
const format = args.includes("--format") ? args[args.indexOf("--format") + 1] : "json";
const outDir = args.includes("--out") ? args[args.indexOf("--out") + 1] : null;
const name = args.find((a) => !a.startsWith("--") && a !== format && a !== outDir) ?? "all";
if (!["csv", "json"].includes(format)) { console.error("--format must be csv or json"); process.exit(1); }
const names = name === "all" ? Object.keys(datasets) : [name];
for (const n of names) {
  if (!datasets[n]) { console.error(`unknown dataset "${n}" (have: ${Object.keys(datasets).join(" ")})`); process.exit(1); }
  const text = render(datasets[n](), format);
  if (outDir) {
    mkdirSync(resolve(process.cwd(), outDir), { recursive: true });
    const path = resolve(process.cwd(), outDir, `cowboy-city-${n}.${format}`);
    writeFileSync(path, text);
    console.log(`${path} (${text.length} bytes)`);
  } else if (names.length === 1) process.stdout.write(text);
  else console.log(JSON.stringify({ dataset: n, bytes: text.length, hint: "pass --out dir to write all" }));
}
