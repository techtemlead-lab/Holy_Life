import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

test("PendingCourseEnrollment schema and migration are strictly additive", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read(
    "prisma/migrations/20260918120000_pending_course_enrollment_email/migration.sql",
  );

  assert.match(schema, /enum PendingCourseEnrollmentStatus/);
  assert.match(schema, /model PendingCourseEnrollment \{/);
  assert.match(schema, /@@unique\(\[courseId, email\]\)/);
  assert.doesNotMatch(schema, /paymentAccess|coursePaymentStatus/);

  assert.match(migration, /CREATE TYPE "PendingCourseEnrollmentStatus"/);
  assert.match(migration, /CREATE TABLE "PendingCourseEnrollment"/);
  assert.doesNotMatch(migration, /DROP TABLE|DROP COLUMN|TRUNCATE|DELETE FROM/i);
});

test("pending email enrollment service claims courses on register, login, and dashboard load", () => {
  const service = read("src/lib/learning/pending-enrollments.ts");
  assert.match(service, /claimPendingCourseEnrollmentsForUser/);
  assert.match(service, /normalizeEmail/);
  assert.match(service, /superAdminApprovedAt/);
  assert.match(service, /Approved by Super Admin/);
  assert.match(service, /reconcilePaymentAccountForReference/);
  assert.match(service, /status:\s*"CLAIMED"/);
  assert.match(service, /createDashboardNotification/);
  assert.match(service, /writeAuditLog\(/);

  assert.match(read("src/app/api/auth/register/route.ts"), /claimPendingCourseEnrollmentsForUser/);
  assert.match(read("src/app/api/auth/login/route.ts"), /claimPendingCourseEnrollmentsForUser/);
  assert.match(read("src/lib/learning/queries.ts"), /claimPendingCourseEnrollmentsForUser/);
});

test("admin enrollment API and UI support manual email pre-enrollment and cancellation", () => {
  const enrollApi = read("src/app/api/admin/learning/enrollments/route.ts");
  assert.match(enrollApi, /studentEmail/);
  assert.match(enrollApi, /isValidEmail/);
  assert.match(enrollApi, /pendingCourseEnrollment\.upsert/);
  assert.match(enrollApi, /reconcilePaymentAccountForReference/);

  const cancelApi = read(
    "src/app/api/admin/learning/enrollments/pending/[pendingId]/cancel/route.ts",
  );
  assert.match(cancelApi, /assertSameOrigin\(request\)/);
  assert.match(cancelApi, /learning\.enrollments\.enrollment\.manage/);
  assert.match(cancelApi, /isSuperAdmin/);
  assert.match(cancelApi, /writeAuditLog\(/);

  const page = read("src/app/admin/learning/enrollments/page.tsx");
  assert.match(page, /Or enroll manually by email/);
  assert.match(page, /name="studentEmail"/);
  assert.match(page, /name="studentName"/);
  assert.match(page, /Pending email enrollments/);
  assert.match(page, /\/api\/admin\/learning\/enrollments\/pending\//);
});
