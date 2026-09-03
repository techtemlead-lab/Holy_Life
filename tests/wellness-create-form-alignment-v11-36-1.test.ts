import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("V11.36.1 keeps the Wellness create form in balanced desktop rows", () => {
  const page = read("src/app/admin/healthcare/programs/page.tsx");
  const css = read("src/app/globals.css");

  const startDate = page.indexOf('name="startDate"');
  const endDate = page.indexOf('name="endDate"');
  const cadence = page.indexOf('name="checkInCadenceDays"');
  const coach = page.indexOf('name="coachUserId"');
  const summary = page.indexOf('name="summary"');
  const summaryBn = page.indexOf('name="summaryBn"');
  const description = page.indexOf('name="description"');
  const descriptionBn = page.indexOf('name="descriptionBn"');

  assert.ok(startDate < endDate && endDate < cadence && cadence < coach);
  assert.ok(coach < summary && summary < summaryBn);
  assert.ok(summaryBn < description && description < descriptionBn);

  assert.match(css, /V11\.36\.1 — Wellness create form visual alignment/);
  assert.match(css, /\.wellness-create-grid \.wellness-create-coach\s*\{[^}]*grid-column:\s*span 1/s);
  assert.match(css, /\.wellness-create-grid \.wellness-create-summary,\s*\n\.wellness-create-grid \.wellness-create-description\s*\{[^}]*grid-column:\s*span 2/s);
});

test("V11.36.1 stacks bilingual content cleanly on tablet and mobile", () => {
  const css = read("src/app/globals.css");

  assert.match(
    css,
    /@media \(max-width: 1180px\)[\s\S]*?\.wellness-create-grid \.wellness-create-summary,[\s\S]*?grid-column:\s*1 \/ -1/,
  );
  assert.match(
    css,
    /@media \(max-width: 760px\)[\s\S]*?\.wellness-create-grid \.wellness-create-coach,[\s\S]*?grid-column:\s*auto/,
  );
  assert.match(css, /\.wellness-create-actions\s*\{[\s\S]*?border-top:\s*1px solid var\(--border\)/);
});
