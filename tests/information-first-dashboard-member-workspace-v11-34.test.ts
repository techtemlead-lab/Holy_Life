import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("V11.34/V11.34.2 keeps the Admin dashboard permission-aware and information-first", () => {
  const page = read("src/app/admin/page.tsx");

  assert.match(page, /title=(?:"Admin dashboard"|\{isDoctor \? "Doctor dashboard" : "Admin dashboard"\})/);
  assert.match(page, /commerceOrderAccessWhere\(session\.user\)/);
  assert.match(page, /learning\.enrollments\.enrollment\.view/);
  assert.match(page, /website\.cms\.content\.view/);
  assert.match(page, /system\.messaging\.campaign\.view/);
  assert.match(page, /system\.finance\.payment\.view/);
  assert.match(page, /dashboard-summary-grid/);
  assert.match(page, /title="Healthcare"/);
  assert.match(page, /title="E-commerce"/);
  assert.match(page, /title="Course & learning"/);
  assert.match(page, /title="Website & content"/);
  assert.match(page, /title="Communications"/);
  assert.match(page, /title="Finance"/);
  assert.match(page, /title=(?:"Recent admin activity"|\{isDoctor \? "Recent clinical activity" : "Recent admin activity"\})/);
  assert.match(page, /actorId: session\.user\.id/);
  assert.doesNotMatch(page, /title="Needs attention"/);
  assert.doesNotMatch(page, /Queue clear/);
  assert.doesNotMatch(page, /Healthcare workflow/);
  assert.doesNotMatch(page, /System status/);
});

test("V11.34/V11.34.2 keeps the owner overview live, compact, and summary-first", () => {
  const page = read("src/app/super-admin/page.tsx");

  assert.match(page, /title="System overview"/);
  assert.match(page, /title="Accounts & access"/);
  assert.match(page, /title="Healthcare"/);
  assert.match(page, /title="E-commerce"/);
  assert.match(page, /title="Course & learning"/);
  assert.match(page, /title="Website & content"/);
  assert.match(page, /title="Operations & assurance"/);
  assert.match(page, /hiddenNavigationCount/);
  assert.match(page, /suspendedAdmins/);
  assert.doesNotMatch(page, /title="Recent admin accounts"/);
  assert.match(page, /title="Recent audit activity"/);
  assert.match(page, /dashboard-activity-list dashboard-activity-grid/);
  assert.doesNotMatch(page, /title="Needs attention"/);
  assert.doesNotMatch(page, /title="Security & continuity"/);
  assert.doesNotMatch(page, /title="Platform surfaces"/);
  assert.doesNotMatch(page, /Architecture note/);
  assert.doesNotMatch(page, /Docker Compose is the correct current target/);
});

test("V11.34 gives every admin identity an explicit member workspace without duplicating accounts", () => {
  const adminLayout = read("src/app/admin/layout.tsx");
  const ownerLayout = read("src/app/super-admin/layout.tsx");
  const dashboardLayout = read("src/app/dashboard/layout.tsx");

  assert.match(adminLayout, /label: locale === "bn" \? "সদস্য অ্যাকাউন্ট" : "Member account"/);
  assert.match(adminLayout, /href: "\/dashboard"/);

  assert.match(ownerLayout, /profileHref="\/super-admin"/);
  assert.doesNotMatch(ownerLayout, /href: "\/dashboard"/);
  assert.doesNotMatch(ownerLayout, /Member account/);

  assert.match(dashboardLayout, /isAdminUser\(session\.user\)/);
  assert.match(dashboardLayout, /session\.user\.isSuperAdmin \? "\/super-admin" : "\/admin"/);
  assert.match(dashboardLayout, /"Super Admin workspace"/);
  assert.match(dashboardLayout, /"Admin workspace"/);
});

test("V11.34 member workspace continues to use the same authenticated user and own-data dashboard", () => {
  const auth = read("src/lib/auth/authorization.ts");
  const dashboard = read("src/lib/dashboard/queries.ts");

  assert.match(auth, /export async function requireAuthenticatedSession/);
  assert.doesNotMatch(auth, /MEMBER.*required/i);

  assert.match(dashboard, /where: \{\s*userId,/);
  assert.match(dashboard, /db\.commerceOrder\.count\(\{ where: \{ userId/);
  assert.match(dashboard, /db\.courseEnrollment\.count\(\{ where: \{ userId/);
  assert.match(dashboard, /db\.dashboardNotification\.count\(\{ where: \{ userId/);
});

test("V11.34 dashboard CSS is scoped and responsive", () => {
  const css = read("src/app/globals.css");
  const startMarker =
    "/* === V11.34 INFORMATION-FIRST DASHBOARDS + MEMBER WORKSPACE === */";
  const endMarker =
    "/* === END V11.34 INFORMATION-FIRST DASHBOARDS + MEMBER WORKSPACE === */";
  const start = css.indexOf(startMarker);
  const end = css.indexOf(endMarker, start + startMarker.length);

  assert.ok(start >= 0, "V11.34 CSS start marker should exist");
  assert.ok(end > start, "V11.34 CSS end marker should follow the start marker");

  const scoped = css.slice(start + startMarker.length, end);

  assert.match(scoped, /\.information-dashboard-grid/);
  assert.match(scoped, /\.member-workspace-callout/);
  assert.match(scoped, /\.owner-admin-access-table/);
  assert.match(scoped, /@media \(max-width: 760px\)/);
  assert.match(scoped, /@media \(max-width: 520px\)/);
});
