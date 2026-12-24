import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");
const exists = (path: string) => existsSync(join(root, path));

test("target navigation no longer falls through to implementation placeholders", () => {
  const adminCatchAll = read("src/app/admin/[...segments]/page.tsx");
  const dashboardCatchAll = read("src/app/dashboard/[...segments]/page.tsx");
  const ownerCatchAll = read("src/app/super-admin/[...segments]/page.tsx");

  for (const source of [adminCatchAll, dashboardCatchAll, ownerCatchAll]) {
    assert.match(source, /notFound\(\)/);
    assert.doesNotMatch(source, /dedicated implementation phase|will be connected/i);
  }

  for (const path of [
    "src/app/admin/healthcare/programs/page.tsx",
    "src/app/admin/settings/page.tsx",
    "src/app/admin/messages/support/page.tsx",
    "src/app/dashboard/healthcare/programs/page.tsx",
    "src/app/dashboard/support/page.tsx",
    "src/app/super-admin/backup/page.tsx",
    "src/app/super-admin/departments/healthcare/page.tsx",
    "src/app/super-admin/departments/commerce/page.tsx",
    "src/app/super-admin/departments/learning/page.tsx",
    "src/app/super-admin/control/dashboard/page.tsx",
    "src/app/super-admin/control/admin-panel/page.tsx",
    "src/app/super-admin/control/public-site/page.tsx",
    "src/app/super-admin/control/navigation/page.tsx",
    "src/app/super-admin/control/departments/page.tsx",
    "src/app/super-admin/settings/page.tsx",
  ]) {
    assert.ok(exists(path), `missing target route: ${path}`);
  }
});

test("local wellness and support workflows are persisted with an additive migration", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260811030000_application_completion/migration.sql");

  assert.match(schema, /model WellnessProgram \{/);
  assert.match(schema, /model WellnessEnrollment \{/);
  assert.match(schema, /model SupportTicket \{/);
  assert.match(schema, /model SupportMessage \{/);
  assert.match(migration, /CREATE TABLE "WellnessProgram"/);
  assert.match(migration, /CREATE TABLE "SupportTicket"/);
  assert.doesNotMatch(migration, /DROP TABLE|DROP COLUMN|TRUNCATE/i);
});

test("support and wellness member mutations enforce session, origin and ownership boundaries", () => {
  const createTicket = read("src/app/api/dashboard/support/route.ts");
  const replyTicket = read("src/app/api/dashboard/support/[ticketId]/reply/route.ts");
  const selfEnroll = read("src/app/api/dashboard/healthcare/programs/[programId]/enroll/route.ts");

  for (const source of [createTicket, replyTicket, selfEnroll]) {
    assert.match(source, /assertSameOrigin\(request\)/);
    assert.match(source, /getCurrentSession\(\)/);
  }

  assert.match(replyTicket, /userId:\s*session\.user\.id/);
  assert.match(selfEnroll, /allowSelfEnrollment:\s*true/);
});

test("application settings are enforced server-side instead of being display-only toggles", () => {
  const settings = read("src/lib/settings/runtime.ts");
  const register = read("src/app/api/auth/register/route.ts");
  const support = read("src/app/api/dashboard/support/route.ts");
  const wellness = read("src/app/api/dashboard/healthcare/programs/[programId]/enroll/route.ts");

  assert.match(settings, /memberRegistrationEnabled/);
  assert.match(settings, /supportTicketsEnabled/);
  assert.match(settings, /wellnessSelfEnrollmentEnabled/);
  assert.match(settings, /maxOpenSupportTicketsPerMember/);
  assert.match(register, /memberRegistrationEnabled/);
  assert.match(support, /supportTicketsEnabled/);
  assert.match(support, /maxOpenSupportTicketsPerMember/);
  assert.match(wellness, /wellnessSelfEnrollmentEnabled/);
});

test("Super Admin can control visibility without weakening owner-only routing", () => {
  const runtime = read("src/lib/navigation/runtime.ts");
  const api = read("src/app/api/super-admin/navigation/visibility/route.ts");
  const departmentApi = read("src/app/api/super-admin/departments/[department]/visibility/route.ts");
  const adminLayout = read("src/app/admin/layout.tsx");
  const dashboardLayout = read("src/app/dashboard/layout.tsx");
  const publicShell = read("src/components/layout/public-shell.tsx");

  assert.match(runtime, /navigation\.visibility\.v1/);
  assert.match(runtime, /PROTECTED_HREFS/);
  for (const source of [api, departmentApi]) {
    assert.match(source, /isSuperAdmin/);
    assert.match(source, /assertSameOrigin\(request\)/);
  }
  assert.match(adminLayout, /configuredNavigation\("ADMIN_PANEL"/);
  assert.match(dashboardLayout, /configuredNavigation\("USER_DASHBOARD"/);
  assert.match(publicShell, /hiddenNavigationHrefs\("PUBLIC_SITE"\)/);
});

test("shared Admin and Super Admin form system includes responsive operational layouts", () => {
  const tailwind = read("src/app/tailwind.css");
  const css = read("src/app/globals.css");
  assert.match(tailwind, /\.admin-form-stack/);
  assert.match(tailwind, /\.panel-form/);
  assert.match(css, /\.platform-control-grid/);
  assert.match(css, /\.navigation-control-table/);
  assert.match(css, /@media \(max-width: 680px\)/);
});
