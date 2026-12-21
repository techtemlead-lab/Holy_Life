import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("V11.69 Member Dashboard overview renders hero welcome banner, clickable KPI grid, quick tiles, and localization", () => {
  const page = read("src/app/dashboard/page.tsx");

  assert.match(page, /getUiPreferences/);
  assert.match(page, /className="member-dashboard-home"/);
  assert.match(page, /className="member-hero-banner"/);
  assert.match(page, /className="member-hero-readiness"/);
  assert.match(page, /className="member-kpi-grid"/);
  assert.match(page, /href:\s*"\/dashboard\/healthcare\/appointments"/);
  assert.match(page, /href:\s*"\/dashboard\/learning\/courses"/);
  assert.match(page, /href:\s*"\/dashboard\/shopping\/orders"/);
  assert.match(page, /href:\s*"\/dashboard\/notifications"/);
  assert.match(page, /className="member-quick-tiles"/);
  assert.match(page, /unified-dashboard-grid member-workspace-grid/);
});

test("V11.69 Member Dashboard CSS scopes shell, hero, KPI, quick-tile, card, tab, and dark-mode redesign", () => {
  const css = read("src/app/globals.css");
  const startMarker = "/* === V11.69 MEMBER DASHBOARD FULL UI/UX REDESIGN === */";
  const endMarker = "/* === END V11.69 MEMBER DASHBOARD FULL UI/UX REDESIGN === */";
  const start = css.indexOf(startMarker);
  const end = css.indexOf(endMarker, start + startMarker.length);

  assert.ok(start >= 0, "V11.69 CSS start marker should exist");
  assert.ok(end > start, "V11.69 CSS end marker should follow start marker");

  const scoped = css.slice(start + startMarker.length, end);

  assert.match(scoped, /\.panel-surface-dashboard\s*\{/);
  assert.match(scoped, /\.member-hero-banner\s*\{/);
  assert.match(scoped, /\.member-kpi-grid\s*\{[\s\S]*repeat\(4/);
  assert.match(scoped, /\.member-quick-tiles\s*\{[\s\S]*repeat\(2/);
  assert.match(scoped, /\.panel-surface-dashboard \.section-card-body\s*\{[\s\S]*padding:\s*18px 20px 20px/);
  assert.match(scoped, /html\[data-theme="dark"\] \.panel-surface-dashboard/);
});
