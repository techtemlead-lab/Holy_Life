import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

function read(path: string): string {
  return fs.readFileSync(path, "utf8");
}

test("V11.55 stores explicit coach and doctor feedback plus private before/after images additively", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260910150000_v11_55_advanced_wellness_tracking/migration.sql");
  assert.match(schema, /enum WellnessTransformationImageKind \{[\s\S]*BEFORE[\s\S]*AFTER[\s\S]*\}/);
  assert.match(schema, /model WellnessCheckIn \{[\s\S]*coachFeedback\s+String\?[\s\S]*doctorFeedback\s+String\?/);
  assert.match(schema, /model WellnessTransformationImage \{[\s\S]*data\s+Bytes\s+@db\.ByteA[\s\S]*@@unique\(\[enrollmentId, kind\]\)/);
  assert.match(migration, /CREATE TABLE "WellnessTransformationImage"/);
  assert.match(migration, /FOREIGN KEY \("enrollmentId"\).*"WellnessEnrollment"/s);
});

test("V11.55 builds weight BMI BP and blood-glucose progress series from the patient's longitudinal vitals", () => {
  const tracking = read("src/lib/wellness/tracking.ts");
  const charts = read("src/components/wellness/progress-charts.tsx");
  assert.match(tracking, /loadWellnessTrackingSeries/);
  assert.match(tracking, /weightKg/);
  assert.match(tracking, /bmi/);
  assert.match(tracking, /systolicMmHg/);
  assert.match(tracking, /diastolicMmHg/);
  assert.match(tracking, /bloodGlucoseMgDl/);
  assert.match(charts, /title="Weight"/);
  assert.match(charts, /title="BMI"/);
  assert.match(charts, /Blood pressure progress chart/);
  assert.match(charts, /title="Blood glucose"/);
});

test("V11.55 records weekly progress notes with explicit coach and doctor feedback", () => {
  const route = read("src/app/api/admin/healthcare/programs/[programId]/enrollments/[enrollmentId]/check-ins/route.ts");
  const page = read("src/app/admin/healthcare/programs/[programId]/participants/[enrollmentId]/page.tsx");
  assert.match(route, /coachFeedback = optionalWellnessText/);
  assert.match(route, /doctorFeedback = optionalWellnessText/);
  assert.match(route, /coachFeedback,/);
  assert.match(route, /doctorFeedback,/);
  assert.match(page, /Weekly progress note/);
  assert.match(page, /Coach feedback/);
  assert.match(page, /Doctor feedback/);
});

test("V11.55 keeps transformation images private and validates bytes before persistence", () => {
  const helper = read("src/lib/wellness/transformation-image.ts");
  const adminRoute = read("src/app/api/admin/healthcare/programs/[programId]/enrollments/[enrollmentId]/transformation-images/[kind]/route.ts");
  const memberRoute = read("src/app/api/dashboard/healthcare/programs/enrollments/[enrollmentId]/transformation-images/[kind]/route.ts");
  assert.match(helper, /5 \* 1024 \* 1024/);
  assert.match(helper, /image\/jpeg/);
  assert.match(helper, /image\/png/);
  assert.match(helper, /image\/webp/);
  assert.match(helper, /detectedMimeType/);
  assert.match(helper, /createHash\("sha256"\)/);
  assert.match(adminRoute, /healthcare\.wellness\.program\.view/);
  assert.match(adminRoute, /wellnessProgramAccessWhere/);
  assert.match(memberRoute, /userId: session\.user\.id/);
  assert.match(adminRoute, /Cache-Control": "private, no-store/);
  assert.match(memberRoute, /Cache-Control": "private, no-store/);
});

test("V11.55 protects image mutations with same-origin, ownership or RBAC, and audit logs", () => {
  const adminRoute = read("src/app/api/admin/healthcare/programs/[programId]/enrollments/[enrollmentId]/transformation-images/[kind]/route.ts");
  const memberRoute = read("src/app/api/dashboard/healthcare/programs/enrollments/[enrollmentId]/transformation-images/[kind]/route.ts");
  assert.match(adminRoute, /assertSameOrigin\(request\)/);
  assert.match(adminRoute, /healthcare\.wellness\.program\.manage/);
  assert.match(adminRoute, /writeAuditLog/);
  assert.match(memberRoute, /assertSameOrigin\(request\)/);
  assert.match(memberRoute, /userId: session\.user\.id/);
  assert.match(memberRoute, /writeAuditLog/);
});

test("V11.55 gives the member a complete transformation workspace", () => {
  const list = read("src/app/dashboard/healthcare/programs/page.tsx");
  const detail = read("src/app/dashboard/healthcare/programs/[enrollmentId]/page.tsx");
  assert.match(list, /Open tracking/);
  assert.match(detail, /Health progress charts/);
  assert.match(detail, /Before \/ after images/);
  assert.match(detail, /Weekly progress & feedback/);
  assert.match(detail, /Completion status/);
  assert.match(detail, /Transformation report/);
});

test("V11.55 provides ownership-protected and RBAC-protected transformation reports", () => {
  const memberReport = read("src/app/dashboard/healthcare/programs/[enrollmentId]/transformation-report/page.tsx");
  const adminReport = read("src/app/admin/healthcare/programs/[programId]/participants/[enrollmentId]/transformation-report/page.tsx");
  const report = read("src/components/wellness/transformation-report.tsx");
  assert.match(memberReport, /userId: session\.user\.id/);
  assert.match(adminReport, /requirePermission\("healthcare\.wellness\.program\.view"/);
  assert.match(adminReport, /wellnessProgramAccessWhere\(session\.user\)/);
  assert.match(report, /Transformation report/);
  assert.match(report, /Print \/ Save PDF/);
  assert.match(report, /Health progress/);
  assert.match(report, /Before \/ after/);
  assert.match(report, /Weekly progress & feedback/);
});

test("V11.55 preserves existing wellness completion lifecycle while surfacing completion in tracking and report", () => {
  const lifecycle = read("src/app/api/admin/healthcare/programs/[programId]/enrollments/[enrollmentId]/route.ts");
  const memberDetail = read("src/app/dashboard/healthcare/programs/[enrollmentId]/page.tsx");
  const report = read("src/components/wellness/transformation-report.tsx");
  assert.match(lifecycle, /lifecycleState === "COMPLETED" \? 100/);
  assert.match(lifecycle, /completedAt: lifecycleState === "COMPLETED" \? now : null/);
  assert.match(memberDetail, /Completion status/);
  assert.match(report, /completedAt/);
  assert.match(report, /progressPercent/);
});


test("V11.55.1 keeps program enrollment actions and member transformation images on non-conflicting App Router segments", () => {
  const legacyConflictingRoute = "src/app/api/dashboard/healthcare/programs/[enrollmentId]/transformation-images/[kind]/route.ts";
  const memberImageRoute = "src/app/api/dashboard/healthcare/programs/enrollments/[enrollmentId]/transformation-images/[kind]/route.ts";
  const programEnrollRoute = "src/app/api/dashboard/healthcare/programs/[programId]/enroll/route.ts";
  const memberDetail = read("src/app/dashboard/healthcare/programs/[enrollmentId]/page.tsx");
  const memberReport = read("src/app/dashboard/healthcare/programs/[enrollmentId]/transformation-report/page.tsx");

  assert.equal(fs.existsSync(legacyConflictingRoute), false);
  assert.equal(fs.existsSync(memberImageRoute), true);
  assert.equal(fs.existsSync(programEnrollRoute), true);
  assert.match(memberDetail, /\/api\/dashboard\/healthcare\/programs\/enrollments\/\$\{enrollment\.id\}\/transformation-images/);
  assert.match(memberReport, /\/api\/dashboard\/healthcare\/programs\/enrollments\/\$\{enrollmentId\}\/transformation-images/);
});
