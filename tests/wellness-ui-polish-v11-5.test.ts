import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("wellness register uses client-side auto filters with no manual Filter or Reset controls", () => {
  const page = read("src/app/admin/healthcare/programs/page.tsx");
  const filters = read("src/components/wellness/wellness-program-filters.tsx");

  assert.match(page, /WellnessProgramFilters/);
  assert.doesNotMatch(page, />\{locale === "bn" \? "ফিল্টার" : "Filter"\}</);
  assert.doesNotMatch(page, />\{locale === "bn" \? "রিসেট" : "Reset"\}</);
  assert.match(filters, /window\.setTimeout\(\(\) => navigate\(\{ query \}\), 320\)/);
  assert.match(filters, /router\.replace\([^;]+\{ scroll: false \}\)/s);
  assert.match(filters, /Clear filters/);
});

test("wellness auto filter preserves server query semantics and clears stale flash parameters", () => {
  const filters = read("src/components/wellness/wellness-program-filters.tsx");

  assert.match(filters, /params\.delete\("success"\)/);
  assert.match(filters, /params\.delete\("error"\)/);
  assert.match(filters, /params\.set\("q", trimmed\)/);
  assert.match(filters, /params\.set\("status", nextStatus\)/);
  assert.match(filters, /Boolean\(query\.trim\(\) \|\| status \|\| coachId \|\| enrollment\)/);
});

test("wellness create program is a full-width compact workspace instead of a narrow tall sidebar", () => {
  const page = read("src/app/admin/healthcare/programs/page.tsx");
  const css = read("src/app/globals.css");

  assert.match(page, /wellness-directory-layout/);
  assert.match(page, /wellness-create-grid/);
  assert.match(page, /wellness-create-actions/);
  assert.doesNotMatch(page, /admin-two-column admin-two-column-wide/);
  assert.match(css, /\.wellness-directory-layout\s*\{[^}]*display:\s*grid;[^}]*gap:\s*16px;/s);
  assert.match(css, /\.panel-form \.wellness-create-grid\s*\{[^}]*repeat\(4, minmax\(0, 1fr\)\)/s);
});

test("wellness admin polish keeps tablet and mobile form layouts bounded", () => {
  const css = read("src/app/globals.css");

  assert.match(css, /@media \(max-width: 1180px\)[\s\S]*?\.panel-form \.wellness-create-grid\s*\{[^}]*repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.wellness-auto-filter\s*\{[^}]*minmax\(0, 1fr\)/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.panel-form \.wellness-create-grid\s*\{[^}]*minmax\(0, 1fr\)/);
});
