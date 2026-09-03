import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("V11.36.2 keeps Wellness program detail cards compact without changing workflow markup", () => {
  const page = read("src/app/admin/healthcare/programs/[programId]/page.tsx");
  const css = read("src/app/globals.css");

  assert.match(page, /wellness-program-overview-grid/);
  assert.match(page, /wellness-plan-grid/);
  assert.match(page, /wellness-milestone-create-form/);
  assert.match(page, /wellness-assign-member-form/);

  assert.match(css, /V11\.36\.2 — Wellness detail \+ participant workspace density polish/);
  assert.match(css, /\.wellness-program-overview-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1\.62fr\)/s);
  assert.match(css, /\.wellness-plan-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1\.68fr\)/s);
  assert.match(css, /\.wellness-operations-snapshot > div\s*\{[^}]*min-height:\s*66px/s);
  assert.match(css, /\.wellness-milestone-create-form\s*\{[^}]*grid-template-columns:\s*repeat\(2,/s);
});

test("V11.36.2 balances participant summary, plan, check-in and mobile stacking", () => {
  const page = read("src/app/admin/healthcare/programs/[programId]/participants/[enrollmentId]/page.tsx");
  const css = read("src/app/globals.css");

  assert.match(page, /wellness-participant-hero/);
  assert.match(page, /wellness-participant-workspace/);
  assert.match(page, /wellness-participant-plan-form/);
  assert.match(page, /wellness-checkin-form/);

  assert.match(css, /\.wellness-participant-hero\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1\.58fr\)/s);
  assert.match(css, /\.wellness-participant-workspace\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1\.18fr\)/s);
  assert.match(css, /\.wellness-participant-plan-form\s*\{[^}]*padding:\s*14px 16px 16px/s);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.wellness-milestone-create-form\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/s);
});
