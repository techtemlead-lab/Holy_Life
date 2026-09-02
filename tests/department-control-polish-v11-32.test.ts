import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("V11.32 gives all Super Admin department detail pages one scoped layout system", () => {
  const healthcare = read("src/app/super-admin/departments/healthcare/page.tsx");
  const commerce = read("src/app/super-admin/departments/commerce/page.tsx");
  const learning = read("src/app/super-admin/departments/learning/page.tsx");

  for (const source of [healthcare, commerce, learning]) {
    assert.match(source, /department-control-page/);
    assert.match(source, /department-control-metrics/);
    assert.match(source, /department-operational-card/);
    assert.match(source, /department-action-grid/);
    assert.match(source, /department-data-card/);
  }

  assert.match(healthcare, /department-healthcare-grid/);
  assert.match(healthcare, /department-boundary-card/);
  assert.match(commerce, /department-action-grid-wide/);
  assert.match(learning, /department-action-grid-wide/);
});

test("V11.32 keeps the department pages data-driven and preserves existing operational destinations", () => {
  const healthcare = read("src/app/super-admin/departments/healthcare/page.tsx");
  const commerce = read("src/app/super-admin/departments/commerce/page.tsx");
  const learning = read("src/app/super-admin/departments/learning/page.tsx");

  assert.match(healthcare, /db\.doctorProfile\.count/);
  assert.match(healthcare, /db\.patientProfile\.count/);
  assert.match(healthcare, /href="\/admin\/healthcare\/appointments"/);
  assert.match(healthcare, /href="\/admin\/healthcare\/departments"/);

  assert.match(commerce, /db\.product\.count/);
  assert.match(commerce, /db\.commerceOrder\.findMany/);
  assert.match(commerce, /href="\/admin\/commerce\/orders"/);
  assert.match(commerce, /href="\/admin\/commerce\/products"/);

  assert.match(learning, /db\.course\.count/);
  assert.match(learning, /db\.course\.findMany/);
  assert.match(learning, /href="\/admin\/learning\/courses"/);
  assert.match(learning, /href="\/admin\/learning\/enrollments"/);
});

test("V11.32 uses compact responsive actions and hides only scrollbar chrome on department data tables", () => {
  const css = read("src/app/globals.css");
  const startMarker = "/* === V11.32 DEPARTMENT CONTROL PREMIUM LAYOUT === */";
  const endMarker = "/* === END V11.32 DEPARTMENT CONTROL PREMIUM LAYOUT === */";
  const start = css.indexOf(startMarker);
  const end = css.indexOf(endMarker, start + startMarker.length);

  assert.ok(start >= 0, "V11.32 CSS start marker should exist");
  assert.ok(end > start, "V11.32 CSS end marker should follow the start marker");

  const scoped = css.slice(start + startMarker.length, end);

  assert.match(scoped, /\.department-control-page\s*\{/);
  assert.match(scoped, /\.department-healthcare-grid[\s\S]*grid-template-columns:/);
  assert.match(scoped, /\.department-action-grid-wide[\s\S]*auto-fit/);
  assert.match(scoped, /\.department-control-page \.data-table-wrap[\s\S]*scrollbar-width:\s*none/);
  assert.match(scoped, /@media \(max-width: 760px\)/);
  assert.match(scoped, /@media \(max-width: 520px\)/);
});
