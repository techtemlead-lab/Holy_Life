import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("V11.34.2 Admin dashboard is a permission-aware system summary rather than a static task board", () => {
  const page = read("src/app/admin/page.tsx");

  assert.match(page, /title=(?:"Admin dashboard"|\{isDoctor \? "Doctor dashboard" : "Admin dashboard"\})/);
  assert.match(page, /dashboard-summary-grid/);
  assert.match(page, /title="Healthcare"/);
  assert.match(page, /title="E-commerce"/);
  assert.match(page, /title="Course & learning"/);
  assert.match(page, /title="Website & content"/);
  assert.match(page, /title="Communications"/);
  assert.match(page, /title="Finance"/);

  assert.match(page, /db\.doctorProfile\.count/);
  assert.match(page, /db\.patientProfile\.count/);
  assert.match(page, /db\.appointment\.count/);
  assert.match(page, /db\.product\.count/);
  assert.match(page, /db\.commerceOrder\.count/);
  assert.match(page, /db\.course\.count/);
  assert.match(page, /db\.websitePage\.count/);
  assert.match(page, /db\.blogPost\.count/);
  assert.match(page, /db\.supportTicket\.count/);
  assert.match(page, /db\.paymentTransaction\.count/);

  assert.doesNotMatch(page, /title="Needs attention"/);
  assert.doesNotMatch(page, /Queue clear/);
  assert.doesNotMatch(page, /title="Workspace access"/);
  assert.doesNotMatch(page, /member-workspace-card/);
});

test("V11.34.2 every Admin summary area has a direct destination", () => {
  const page = read("src/app/admin/page.tsx");

  assert.match(page, /href=\{healthcareHref\}/);
  assert.match(page, /href=\{commerceHref\}/);
  assert.match(page, /href=\{learningHref\}/);
  assert.match(page, /href="\/admin\/website"/);
  assert.match(page, /href="\/admin\/messages"/);
  assert.match(page, /href="\/admin\/finance\/transactions"/);
});

test("V11.34.2 Super Admin overview summarizes the actual Holy Life system once", () => {
  const page = read("src/app/super-admin/page.tsx");

  assert.match(page, /title="Accounts & access"/);
  assert.match(page, /title="Healthcare"/);
  assert.match(page, /title="E-commerce"/);
  assert.match(page, /title="Course & learning"/);
  assert.match(page, /title="Website & content"/);
  assert.match(page, /title="Operations & assurance"/);

  assert.match(page, /db\.user\.count/);
  assert.match(page, /db\.doctorProfile\.count/);
  assert.match(page, /db\.patientProfile\.count/);
  assert.match(page, /db\.commerceOrder\.count/);
  assert.match(page, /db\.courseEnrollment\.count/);
  assert.match(page, /db\.websitePage\.count/);
  assert.match(page, /db\.supportTicket\.count/);
  assert.match(page, /continuityEvidence/);

  assert.doesNotMatch(page, /title="Needs attention"/);
  assert.doesNotMatch(page, /title="Platform surfaces"/);
  assert.doesNotMatch(page, /title="Security & continuity"/);
  assert.doesNotMatch(page, /member-workspace-card/);
});

test("V11.34.2/V11.34.4 keeps recent data compact and avoids duplicate owner sections", () => {
  const owner = read("src/app/super-admin/page.tsx");
  const admin = read("src/app/admin/page.tsx");

  assert.doesNotMatch(owner, /title="Recent admin accounts"/);
  assert.match(owner, /title="Recent audit activity"/);
  assert.match(owner, /href="\/super-admin\/audit"/);
  assert.match(owner, /dashboard-activity-list dashboard-activity-grid/);

  assert.match(admin, /title=(?:"Recent admin activity"|\{isDoctor \? "Recent clinical activity" : "Recent admin activity"\})/);
  assert.match(admin, /dashboard-activity-list dashboard-activity-grid/);
  assert.match(admin, /take: 6/);
});

test("V11.34.2 dashboard layout removes dead space with responsive summary grids", () => {
  const css = read("src/app/globals.css");
  const startMarker = "/* === V11.34.2 DYNAMIC SUMMARY DASHBOARDS === */";
  const endMarker = "/* === END V11.34.2 DYNAMIC SUMMARY DASHBOARDS === */";
  const start = css.indexOf(startMarker);
  const end = css.indexOf(endMarker, start + startMarker.length);

  assert.ok(start >= 0, "V11.34.2 CSS start marker should exist");
  assert.ok(end > start, "V11.34.2 CSS end marker should follow the start marker");

  const scoped = css.slice(start + startMarker.length, end);

  assert.match(scoped, /\.dashboard-summary-grid[\s\S]*repeat\(3/);
  assert.match(scoped, /\.dashboard-detail-grid[\s\S]*grid-template-columns/);
  assert.match(scoped, /align-items:\s*start/);
  assert.match(scoped, /@media \(max-width: 1180px\)/);
  assert.match(scoped, /@media \(max-width: 760px\)/);
  assert.match(scoped, /@media \(max-width: 520px\)/);
});
