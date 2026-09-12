import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const queries = readFileSync("src/lib/analytics/queries.ts", "utf8");
const page = readFileSync("src/app/admin/analytics/page.tsx", "utf8");
const exportRoute = readFileSync("src/app/api/admin/analytics/export.csv/route.ts", "utf8");
const schema = readFileSync("prisma/schema.prisma", "utf8");

const requiredQueryContracts = [
  "appointmentAnalytics",
  "patientGrowth",
  "doctorPerformance",
  "programPerformance",
  "productSales",
  "courseSales",
  "monthlyPerformance",
  'referenceType: { in: ["CourseEnrollment", "WellnessEnrollment"] }',
  'status: "VERIFIED"',
  'type: { in: ["PAYMENT", "REFUND"] }',
];

test("V11.60 completes advanced analytics from existing operational data without a schema change", () => {
  for (const contract of requiredQueryContracts) {
    assert.match(queries, new RegExp(contract.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(queries, /Math\.max\(0, courseRevenueByCourse/);
  assert.match(queries, /Math\.max\(0, programRevenueByProgram/);
  assert.match(queries, /status: \{ notIn: \["CANCELLED", "REFUNDED"\] \}/);
});

test("V11.60 analytics UI exposes all proposal reporting groups with automatic date filters", () => {
  for (const heading of [
    "Appointment analytics",
    "Doctor-wise performance",
    "Program-wise performance",
    "Product sales",
    "Course sales",
    "Monthly performance dashboard",
  ]) {
    assert.match(page, new RegExp(heading));
  }
  assert.match(page, /<AutoFilterForm/);
  assert.doesNotMatch(page, />Search</);
  assert.doesNotMatch(page, />Filter</);
});

test("V11.60 keeps platform analytics behind global view and export permissions", () => {
  assert.match(page, /requireGlobalPermission\("system\.analytics\.platform\.view"/);
  assert.match(page, /hasGlobalPermission\(session\.user, "system\.analytics\.platform\.export"\)/);
  assert.match(exportRoute, /hasGlobalPermission\(session\.user, "system\.analytics\.platform\.export"\)/);
  assert.match(exportRoute, /writeAuditLog/);
  assert.match(exportRoute, /targetType: "PlatformAnalyticsExport"/);
});

test("V11.60 CSV export carries doctor program product course and monthly details", () => {
  for (const section of [
    "Doctor-wise performance",
    "Program-wise performance",
    "Product sales",
    "Course sales",
    "Monthly performance",
  ]) {
    assert.match(exportRoute, new RegExp(section));
  }
  assert.match(exportRoute, /doctorPerformance\.map/);
  assert.match(exportRoute, /programPerformance\.map/);
  assert.match(exportRoute, /productSales\.map/);
  assert.match(exportRoute, /courseSales\.map/);
  assert.match(exportRoute, /monthlyPerformance\.map/);
});

test("V11.60 patient growth comparison is bounded to an equal previous period", () => {
  assert.match(queries, /function previousRange/);
  assert.match(queries, /previousPeriodPatients/);
  assert.match(queries, /growthRate: patientGrowthRate/);
});

test("V11.60 monthly dashboard is capped while preserving Asia Dhaka month boundaries", () => {
  assert.match(queries, /DHAKA_TIME_ZONE = "Asia\/Dhaka"/);
  assert.match(queries, /PERFORMANCE_WINDOW_MS = 366 \* ONE_DAY_MS/);
  assert.match(queries, /if \(keys\.length >= 13\) break/);
});

test("V11.60 preserves the current Prisma schema contract", () => {
  assert.match(schema, /model Appointment \{/);
  assert.match(schema, /model CommerceOrder \{/);
  assert.match(schema, /model CourseEnrollment \{/);
  assert.match(schema, /model WellnessEnrollment \{/);
  assert.match(schema, /model PaymentTransaction \{/);
});
