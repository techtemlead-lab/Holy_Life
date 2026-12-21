import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

function read(path: string): string {
  return fs.readFileSync(path, "utf8");
}

test("health records page integrates live BMI/BP enhancer, trend chart, source filter, and range guidance", () => {
  const page = read("src/app/dashboard/healthcare/records/page.tsx");
  const helper = read("src/components/healthcare/health-records-interactive.tsx");

  assert.match(page, /VitalsFormEnhancer/);
  assert.match(page, /HealthTrendChart/);
  assert.match(page, /ProgressHistoryFilter/);
  assert.match(page, /data-vital-group="body"/);
  assert.match(page, /data-vital-group="bp"/);
  assert.match(page, /data-vital-group="glucose"/);
  assert.match(page, /action="\/api\/dashboard\/healthcare\/records\/vitals"/);
  assert.match(page, /\/api\/dashboard\/healthcare\/records\/history\.csv/);
  assert.match(page, /Healthy range|healthy range/i);
  assert.match(page, /style=\{TEAL_BUTTON_STYLE\}/);

  assert.match(helper, /Healthy reference guide/);
  assert.match(helper, /Live health preview/);
  assert.match(helper, /Systolic \(top\) BP must be higher than diastolic/);
  assert.match(helper, /export function HealthTrendChart/);
  assert.match(helper, /export function ProgressHistoryFilter/);
});

test("wellness programs page integrates 3-step guide, filterable card grid, bilingual labels, and direct pay modal links", () => {
  const page = read("src/app/dashboard/healthcare/programs/page.tsx");
  const grid = read("src/components/healthcare/filterable-card-grid.tsx");

  assert.match(page, /FilterableCardGrid/);
  assert.match(page, /Choose a plan/);
  assert.match(page, /Follow milestones & check-ins/);
  assert.match(page, /Review transformation/);
  assert.match(page, /\/dashboard\/payments\?pay=\$\{payment\.id\}/);
  assert.match(page, /Complete payment/);
  assert.match(page, /Open tracking/);
  assert.match(page, /Transformation report/);
  assert.match(page, /Join & pay/);
  assert.match(page, /style=\{TEAL_BUTTON_STYLE\}/);
  assert.match(page, /isBn/);

  assert.match(grid, /role="tablist"/);
  assert.match(grid, /type="search"/);
});
