import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.22 keeps internal KPI cards compact and in one desktop row when space allows", () => {
  const tailwind = read("src/app/tailwind.css");
  const panelUi = read("src/components/ui/panel-ui.tsx");

  assert.match(tailwind, /\.metric-grid,\s*\n\s*\.metric-grid-four\s*\{[\s\S]*xl:grid-cols-4/);
  assert.match(panelUi, /export function MetricCard/);
  assert.match(panelUi, /@\/components\/ui\/card/);
});

test("V11.22 keeps metric information visible instead of decorative empty space", () => {
  const tailwind = read("src/app/tailwind.css");
  const panelUi = read("src/components/ui/panel-ui.tsx");

  assert.match(panelUi, /tabular-nums/);
  assert.match(tailwind, /\.rbac-summary-card\s*\{/);
});

test("V11.22 is scoped to panel content and remains responsive without touching public-site cards", () => {
  const tailwind = read("src/app/tailwind.css");

  assert.match(tailwind, /\.metric-grid[\s\S]*grid-cols-1[\s\S]*sm:grid-cols-2[\s\S]*xl:grid-cols-4/);
  assert.doesNotMatch(tailwind, /\.public-site \.metric-card/);
});
