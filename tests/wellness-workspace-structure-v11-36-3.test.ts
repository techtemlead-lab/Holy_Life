import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("V11.36.3 consolidates program overview and milestone creation to remove dead grid space", () => {
  const page = read("src/app/admin/healthcare/programs/[programId]/page.tsx");
  const css = read("src/app/globals.css");

  assert.match(page, /wellness-program-overview-single/);
  assert.match(page, /wellness-operations-inline/);
  assert.match(page, /wellness-plan-grid wellness-plan-stack/);
  assert.match(page, /wellness-milestone-add-disclosure/);
  assert.match(page, /open=\{!program\.milestones\.length\}/);
  assert.doesNotMatch(page, /<SectionCard title=\{locale === "bn" \? "অপারেশন সারাংশ" : "Operations snapshot"\}>/);
  assert.match(css, /V11\.36\.3 — Wellness workspace structural visual polish/);
  assert.match(css, /\.wellness-program-overview-single\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/s);
  assert.match(css, /\.wellness-plan-stack\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/s);
  assert.match(css, /\.wellness-operations-inline\s*\{[^}]*repeat\(4,/s);
});

test("V11.36.3 removes participant split-row whitespace with a compact stacked workflow", () => {
  const page = read("src/app/admin/healthcare/programs/[programId]/participants/[enrollmentId]/page.tsx");
  const css = read("src/app/globals.css");

  assert.match(page, /wellness-participant-plan-goal/);
  assert.match(page, /wellness-participant-plan-notes/);
  assert.match(page, /wellness-participant-plan-submit/);
  assert.match(page, /wellness-checkin-note/);
  assert.match(css, /\.wellness-participant-workspace\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/s);
  assert.match(css, /\.wellness-participant-plan-form\s*\{[^}]*repeat\(3,/s);
  assert.match(css, /\.wellness-participant-plan-notes\s*\{[^}]*grid-column:\s*span 2/s);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.wellness-participant-plan-form[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)/s);
});
