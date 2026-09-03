import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("V11.36 persists milestones, recurring check-ins, dates and paused lifecycle additively", () => {
  const schema = read("prisma/schema.prisma");
  const operationsMigration = read("prisma/migrations/20260903193000_wellness_operations_expansion/migration.sql");

  assert.match(schema, /pausedAt\s+DateTime\?/);
  assert.match(schema, /model WellnessMilestone \{/);
  assert.match(schema, /model WellnessCheckIn \{/);
  assert.match(schema, /checkInCadenceDays\s+Int\s+@default\(7\)/);
  assert.match(schema, /currentMilestoneId\s+String\?/);
  assert.match(schema, /nextCheckInAt\s+DateTime\?\s+@db\.Date/);
  assert.match(operationsMigration, /CREATE TABLE "WellnessMilestone"/);
  assert.match(operationsMigration, /CREATE TABLE "WellnessCheckIn"/);
  assert.doesNotMatch(operationsMigration, /DROP TABLE|DROP COLUMN|TRUNCATE|DELETE FROM/i);
});

test("V11.36 enforces assigned-coach program scope before wellness mutations", () => {
  const access = read("src/lib/wellness/operations.ts");
  const updateProgram = read("src/app/api/admin/healthcare/programs/[programId]/route.ts");
  const enroll = read("src/app/api/admin/healthcare/programs/[programId]/enrollments/route.ts");
  const updateEnrollment = read("src/app/api/admin/healthcare/programs/[programId]/enrollments/[enrollmentId]/route.ts");
  const checkIn = read("src/app/api/admin/healthcare/programs/[programId]/enrollments/[enrollmentId]/check-ins/route.ts");
  const milestone = read("src/app/api/admin/healthcare/programs/[programId]/milestones/route.ts");

  assert.match(access, /BROAD_SCOPES/);
  assert.match(access, /coachUserId:\s*user\.id/);
  assert.match(access, /createdById:\s*user\.id/);
  assert.match(access, /scopedWellnessCoachId/);
  for (const source of [updateProgram, enroll, updateEnrollment, checkIn, milestone]) {
    assert.match(source, /assertSameOrigin\(request\)/);
    assert.match(source, /healthcare\.wellness\.program\.manage/);
    assert.match(source, /wellnessProgramAccessWhere/);
  }

  const milestoneUpdate = read("src/app/api/admin/healthcare/programs/[programId]/milestones/[milestoneId]/route.ts");
  assert.match(milestoneUpdate, /currentMilestoneId:\s*milestoneId/);
  assert.match(milestoneUpdate, /Move participants off this milestone/);
});

test("V11.36 program workspace exposes milestones, participant Open actions and bounded participant pagination", () => {
  const list = read("src/app/admin/healthcare/programs/page.tsx");
  const detail = read("src/app/admin/healthcare/programs/[programId]/page.tsx");

  assert.match(list, /Program directory/);
  assert.match(list, /locale === "bn" \? "খুলুন" : "Open"/);
  assert.match(list, /checkInCadenceDays/);
  assert.match(list, /Description \/ member guidance/);
  assert.match(detail, /Program milestones/);
  assert.match(detail, /Participant operations/);
  assert.match(detail, /participants\/\$\{enrollment\.id\}/);
  assert.match(detail, /const pageSize = 25/);
  assert.match(detail, /take:\s*pageSize/);
  assert.match(detail, /participantPage/);
});

test("V11.36 participant workspace provides lifecycle planning and check-in history without exposing clinical vitals", () => {
  const participantPath = "src/app/admin/healthcare/programs/[programId]/participants/[enrollmentId]/page.tsx";
  assert.ok(existsSync(participantPath));
  const participant = read(participantPath);
  const checkIn = read("src/app/api/admin/healthcare/programs/[programId]/enrollments/[enrollmentId]/check-ins/route.ts");

  assert.match(participant, /Participation plan/);
  assert.match(participant, /Record check-in/);
  assert.match(participant, /Check-in history/);
  assert.match(participant, /option value="PAUSED"/);
  assert.match(participant, /currentMilestoneId/);
  assert.match(checkIn, /adherencePercent/);
  assert.match(checkIn, /energyScore/);
  assert.match(checkIn, /db\.\$transaction/);
  assert.doesNotMatch(`${participant}\n${checkIn}`, /PatientVital|bloodGlucose|systolicMmHg|diastolicMmHg/);
});

test("V11.36 wellness operations layout stays responsive and keeps existing compact create-form contracts", () => {
  const css = read("src/app/globals.css");

  assert.match(css, /V11\.36 — Wellness Program Operations Expansion/);
  assert.match(css, /\.wellness-program-overview-grid/);
  assert.match(css, /\.wellness-plan-grid/);
  assert.match(css, /\.wellness-participant-workspace/);
  assert.match(css, /\.wellness-participant-plan-form/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.wellness-participant-workspace/);
  assert.match(css, /\.panel-form \.wellness-create-grid\s*\{[^}]*repeat\(4, minmax\(0, 1fr\)\)/s);
});
