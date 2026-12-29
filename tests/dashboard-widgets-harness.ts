import assert from "node:assert";
import {
  WIDGET_CATALOG, defaultWidgetLayout, normalizeWidgetLayout, exportPreset,
  importPreset, generateWidgetConfig, validateCustomStat,
} from "../lib/dashboard/widgets";

assert.ok(WIDGET_CATALOG.length >= 14, "catalog covers starter widgets");
assert.ok(WIDGET_CATALOG.every((c) => c.verified), "starter widgets verified");
const base = defaultWidgetLayout();
assert.equal(base.widgets[0].kind, "realm-clock", "realm-first base");
assert.deepEqual(normalizeWidgetLayout(null).widgets.map((w) => w.kind), base.widgets.map((w) => w.kind));
assert.equal(normalizeWidgetLayout({ widgets: [{ kind: "nope" }, { kind: "news" }] }).widgets.length, 1);
const round = importPreset(exportPreset(base, "t"));
assert.deepEqual(round.widgets.map((w) => w.kind), base.widgets.map((w) => w.kind), "preset round-trip");
assert.equal(generateWidgetConfig("compare Cascadia vs Kelpington GDP").config.kind, "chart-comparison");
assert.equal(generateWidgetConfig("heatmap of vibrancy").config.kind, "chart-heatmap");
assert.equal(generateWidgetConfig("latest instagram feed").config.kind, "feed-latest");
assert.ok(generateWidgetConfig("something entirely new please").needsClarification, "agent asks follow-up");
assert.ok(validateCustomStat({ name: "X", definition: "short", unit: "", formula: "" }).length >= 2);
assert.ok(validateCustomStat({ name: "Spy index", definition: "Measures true military strength of rivals precisely", unit: "index", formula: "fog data" })
  .some((e) => e.includes("Fairness")), "fog-based public stat rejected");
assert.equal(validateCustomStat({ name: "Port index", definition: "Reported ship calls per year at the harbor", unit: "calls/yr", formula: "tariff receipts" }).length, 0);
console.log("dashboard-widgets harness OK");
