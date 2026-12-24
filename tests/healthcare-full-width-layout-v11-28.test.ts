import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync("src/app/globals.css", "utf8");

test("V11.28 lets healthcare filter controls use the full filter panel width", () => {
  assert.match(
    css,
    /\.healthcare-filter-panel\s*\{[\s\S]*?display:\s*block;[\s\S]*?width:\s*100%;/,
  );
  assert.match(
    css,
    /\.healthcare-filter-panel\s*>\s*\.healthcare-auto-filter\s*\{[\s\S]*?width:\s*100%;/,
  );
  assert.match(
    css,
    /\.healthcare-filter-state:empty\s*\{[\s\S]*?display:\s*none;/,
  );
});

test("V11.28 makes Medical Departments Data/Add cards full width", () => {
  assert.match(
    css,
    /\.medical-department-layout\.medical-department-layout-v11-24\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\);/,
  );
  assert.match(
    css,
    /\.medical-department-layout\.medical-department-layout-v11-24\s*\{[\s\S]*?width:\s*100%;/,
  );
  assert.match(
    css,
    /\.medical-department-table\s*\{[\s\S]*?width:\s*100%/,
  );
});

test("V11.28 keeps the Data/Add layout free of narrow side-by-side column caps", () => {
  assert.match(css, /\.medical-department-layout\.medical-department-layout-v11-24\s*\{[\s\S]*?width:\s*100%/);
  const panelUi = readFileSync("src/components/ui/panel-ui.tsx", "utf8");
  assert.match(panelUi, /section-card overflow-hidden rounded-2xl/);
});
