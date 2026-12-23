import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

test("CourseEnrollment Super Admin approval schema and migration are strictly additive", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read(
    "prisma/migrations/20260918100000_course_super_admin_approval/migration.sql",
  );

  assert.match(schema, /superAdminApprovedAt\s+DateTime\?/);
  assert.match(schema, /superAdminApprovedById\s+String\?/);
  assert.match(schema, /superAdminApprovalReason\s+String\?/);
  assert.match(schema, /courseEnrollmentsSuperAdminApproved\s+CourseEnrollment\[\]/);
  assert.doesNotMatch(schema, /paymentAccess|coursePaymentStatus/);

  assert.match(migration, /ADD COLUMN "superAdminApprovedAt"/);
  assert.match(migration, /ADD COLUMN "superAdminApprovedById"/);
  assert.match(migration, /ADD COLUMN "superAdminApprovalReason"/);
  assert.doesNotMatch(migration, /DROP TABLE|DROP COLUMN|TRUNCATE|DELETE FROM/i);
});

test("course payment access gate unlocks paid courses when Approved by Super Admin", () => {
  const access = read("src/lib/learning/access.ts");
  assert.match(access, /approvedBySuperAdmin:\s*boolean/);
  assert.match(access, /APPROVED_BY_SUPER_ADMIN/);
  assert.match(access, /superAdminApprovedAt/);
  assert.match(access, /outstanding:\s*0/);
});

test("Super Admin approval API is owner-only, CSRF-protected, audited, and notifies student", () => {
  const approveRoute = read(
    "src/app/api/admin/learning/enrollments/[enrollmentId]/super-admin-approve/route.ts",
  );
  assert.match(approveRoute, /assertSameOrigin\(request\)/);
  assert.match(approveRoute, /session\.user\.isSuperAdmin/);
  assert.match(approveRoute, /writeAuditLog\(/);
  assert.match(approveRoute, /createDashboardNotification\(/);
  assert.match(approveRoute, /action:\s*"STATUS_CHANGE"/);
  assert.match(approveRoute, /approved_by_super_admin/);
  assert.match(approveRoute, /revoke_super_admin_approval/);

  const csvRoute = read(
    "src/app/api/admin/learning/reports/super-admin-approvals.csv/route.ts",
  );
  assert.match(csvRoute, /Approved by Super Admin/);
  assert.match(csvRoute, /SuperAdminCourseApprovalReport/);
  assert.match(csvRoute, /learning\.courses\.course\.view/);

  const enrollRoute = read("src/app/api/admin/learning/enrollments/route.ts");
  assert.match(enrollRoute, /approveWithoutPayment/);
  assert.match(enrollRoute, /session\.user\.isSuperAdmin/);
});

test("Approved by Super Admin label appears across enrollments, learning reports, finance reports, analytics, CSV, and student views", () => {
  const files = [
    "src/app/admin/learning/enrollments/page.tsx",
    "src/app/admin/learning/reports/page.tsx",
    "src/app/api/admin/learning/reports/super-admin-approvals.csv/route.ts",
    "src/lib/finance/clinic-service.ts",
    "src/app/admin/reports/page.tsx",
    "src/app/admin/analytics/page.tsx",
    "src/app/api/admin/analytics/export.csv/route.ts",
    "src/components/learning/student-course-list.tsx",
    "src/app/dashboard/payments/page.tsx",
  ];
  for (const file of files) {
    assert.match(read(file), /Approved by Super Admin/, `Missing label in ${file}`);
  }
});
