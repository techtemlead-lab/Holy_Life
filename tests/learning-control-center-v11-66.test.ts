import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function source(path: string) { return readFileSync(path, "utf8"); }

test("V11.66 adds one connected course department control center", () => {
  const overview = source("src/app/admin/learning/page.tsx");
  const nav = source("src/config/navigation.ts");
  assert.match(overview, /Course control center/);
  assert.match(overview, /Course revenue & payment control/);
  assert.match(overview, /Assignments/);
  assert.match(overview, /Payments/);
  assert.match(overview, /Reports/);
  assert.match(nav, /href: "\/admin\/learning"/);
  assert.match(nav, /admin-learning-reports/);
  assert.match(nav, /admin-learning-reviews/);
});

test("V11.66 makes the curated Linux course a real paid course without overwriting later admin pricing", () => {
  const migration = source("prisma/migrations/20260912170000_v11_66_learning_control_center_real_course_pricing/migration.sql");
  assert.match(migration, /linux-devops-security-practical-bootcamp/);
  assert.match(migration, /"price" = 999\.00/);
  assert.match(migration, /"compareAtPrice" = 1499\.00/);
  assert.match(migration, /AND "price" = 0\.00/);
  assert.doesNotMatch(migration, /DELETE FROM|TRUNCATE|DROP TABLE/i);
});

test("V11.66 keeps course payments on the canonical learning finance ledger and filters them per course", () => {
  const workspace = source("src/components/finance/department-payment-workspace.tsx");
  const finance = source("src/lib/finance/queries.ts");
  const gateway = source("src/lib/payments/gateway/queries.ts");
  const course = source("src/app/admin/learning/courses/[courseId]/page.tsx");
  assert.match(workspace, /learningCourseFilter/);
  assert.match(workspace, /courseId/);
  assert.match(finance, /referenceIds/);
  assert.match(gateway, /referenceIds/);
  assert.match(course, /Course payment control/);
  assert.match(course, /payments\/manual\?courseId=/);
  assert.match(course, /payments\/online\?courseId=/);
  assert.match(course, /payments\/transactions\?courseId=/);
});

test("V11.66 gives admins audited learner-access and review-moderation controls", () => {
  const enrollmentRoute = source("src/app/api/admin/learning/enrollments/[enrollmentId]/route.ts");
  const reviewRoute = source("src/app/api/admin/learning/reviews/[reviewId]/route.ts");
  assert.match(enrollmentRoute, /assertSameOrigin/);
  assert.match(enrollmentRoute, /learning\.enrollments\.enrollment\.manage/);
  assert.match(enrollmentRoute, /STATUS_CHANGE/);
  assert.match(enrollmentRoute, /Completed enrollment history cannot be reopened/);
  assert.match(reviewRoute, /assertSameOrigin/);
  assert.match(reviewRoute, /learning\.courses\.course\.edit/);
  assert.match(reviewRoute, /STATUS_CHANGE/);
});

test("V11.66 public paid course explains price discount and verified payment access", () => {
  const detail = source("src/app/courses/[slug]/page.tsx");
  const card = source("src/components/learning/course-card.tsx");
  assert.match(detail, /compareAtPrice/);
  assert.match(detail, /Payment options/);
  assert.match(detail, /Verified payment unlocks lessons, quizzes, assignments, resources, and certificate eligibility/);
  assert.match(card, /compareAtPrice/);
});

test("V11.66 provides department reporting and owner-level learning finance visibility", () => {
  const report = source("src/app/admin/learning/reports/page.tsx");
  const owner = source("src/app/super-admin/departments/learning/page.tsx");
  assert.match(report, /Course department reports/);
  assert.match(report, /Learning revenue/);
  assert.match(report, /Course performance/);
  assert.match(owner, /Net verified course revenue/);
  assert.match(owner, /Course control center|course control center/i);
});
