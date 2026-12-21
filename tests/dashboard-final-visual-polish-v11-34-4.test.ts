import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("V11.34.4 removes redundant dashboard intro strips while preserving live module summaries", () => {
  const admin = read("src/app/admin/page.tsx");
  const owner = read("src/app/super-admin/page.tsx");

  assert.doesNotMatch(admin, /dashboard-summary-intro/);
  assert.doesNotMatch(owner, /dashboard-summary-intro/);

  assert.match(admin, /dashboard-summary-grid/);
  assert.match(owner, /owner-system-summary-grid/);
  assert.match(admin, /db\.commerceOrder\.count/);
  assert.match(owner, /db\.user\.count/);
});

test("V11.34.4 presents direct module actions as compact buttons", () => {
  const admin = read("src/app/admin/page.tsx");
  const owner = read("src/app/super-admin/page.tsx");

  assert.match(admin, /href=\{healthcareHref\} variant="secondary"/);
  assert.match(admin, /href="\/admin\/website" variant="secondary"/);
  assert.match(owner, /href="\/super-admin\/departments\/healthcare" variant="secondary"/);
  assert.match(owner, /href="\/admin\/website" variant="secondary"/);
});

test("V11.34.4 removes duplicate recent-admin detail from owner dashboard", () => {
  const owner = read("src/app/super-admin/page.tsx");

  assert.doesNotMatch(owner, /title="Recent admin accounts"/);
  assert.doesNotMatch(owner, /recentAdmins/);
  assert.match(owner, /title="Recent audit activity"/);
  assert.match(owner, /dashboard-activity-list dashboard-activity-grid/);
  assert.match(owner, /take: 6/);
});

test("V11.34.4 compacts Admin recent activity into a responsive two-column grid", () => {
  const admin = read("src/app/admin/page.tsx");
  const css = read("src/app/globals.css");

  assert.match(admin, /title=(?:"Recent admin activity"|\{isDoctor \? "Recent clinical activity" : "Recent admin activity"\})/);
  assert.match(admin, /dashboard-activity-list dashboard-activity-grid/);
  assert.match(admin, /take: 6/);

  const startMarker = "/* === V11.34.4 DASHBOARD FINAL VISUAL POLISH === */";
  const endMarker = "/* === END V11.34.4 DASHBOARD FINAL VISUAL POLISH === */";
  const start = css.indexOf(startMarker);
  const end = css.indexOf(endMarker, start + startMarker.length);

  assert.ok(start >= 0);
  assert.ok(end > start);

  const scoped = css.slice(start + startMarker.length, end);

  assert.match(scoped, /\.dashboard-activity-grid[\s\S]*repeat\(2/);
  assert.match(scoped, /@media \(max-width: 820px\)/);
  assert.match(scoped, /\.owner-recent-audit-card/);
});

test("V11.34.4 keeps Member account switching and database logic outside the visual polish scope", () => {
  const adminLayout = read("src/app/admin/layout.tsx");
  const ownerLayout = read("src/app/super-admin/layout.tsx");

  assert.match(adminLayout, /href: "\/dashboard"/);
  assert.match(ownerLayout, /profileHref="\/super-admin"/);
  assert.doesNotMatch(ownerLayout, /href: "\/dashboard"/);
});
