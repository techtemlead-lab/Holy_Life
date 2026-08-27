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
    /\.medical-department-layout\.medical-department-layout-v11-24\s*>\s*\.section-card\s*\{[\s\S]*?width:\s*100%;[\s\S]*?max-width:\s*none;/,
  );
  assert.match(
    css,
    /\.medical-department-layout\.medical-department-layout-v11-24\s+\.medical-department-table-wrap,[\s\S]*?\.medical-department-layout\.medical-department-layout-v11-24\s+\.medical-department-table\s*\{[\s\S]*?width:\s*100%;/,
  );
});

test("V11.28 keeps the historical responsive rules but overrides their narrow card cap for the Data/Add layout", () => {
  assert.match(css, /@media \(max-width: 1600px\)[\s\S]*?\.medical-department-layout > \.section-card:last-child/);
  assert.match(css, /\.medical-department-layout\.medical-department-layout-v11-24 > \.section-card/);
});
