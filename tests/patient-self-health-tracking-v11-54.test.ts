import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

function read(path: string): string {
  return fs.readFileSync(path, "utf8");
}

test("V11.54 models member self-reported vitals additively without weakening clinical vitals", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260910173000_v11_54_patient_self_health_tracking/migration.sql");
  const service = read("src/lib/clinical/service.ts");
  assert.match(schema, /enum PatientVitalSource \{[\s\S]*CLINICAL[\s\S]*MEMBER_SELF[\s\S]*\}/);
  assert.match(schema, /model PatientVital \{[\s\S]*source\s+PatientVitalSource @default\(CLINICAL\)/);
  assert.match(schema, /@@index\(\[patientId, source, recordedAt\]\)/);
  assert.match(migration, /CREATE TYPE "PatientVitalSource" AS ENUM \('CLINICAL', 'MEMBER_SELF'\)/);
  assert.match(migration, /ADD COLUMN "source" "PatientVitalSource" NOT NULL DEFAULT 'CLINICAL'/);
  assert.match(service, /source: "CLINICAL"/);
});

test("V11.54 validates a narrow patient self-update surface for weight BP glucose and height", () => {
  const validation = read("src/lib/clinical/member-tracking-validation.ts");
  assert.match(validation, /weightKg/);
  assert.match(validation, /systolicMmHg/);
  assert.match(validation, /diastolicMmHg/);
  assert.match(validation, /bloodGlucoseMgDl/);
  assert.match(validation, /Enter both systolic and diastolic blood pressure values/);
  assert.match(validation, /Systolic blood pressure must be higher than diastolic blood pressure/);
  assert.match(validation, /Enter at least one health measurement/);
  assert.doesNotMatch(validation, /temperatureC|pulseBpm|oxygenSaturation|appointmentId/);
});

test("V11.54 records only the signed-in member's linked patient measurement and derives BMI server-side", () => {
  const service = read("src/lib/clinical/member-tracking.ts");
  assert.match(service, /findUnique\(\{[\s\S]*where: \{ userId \}/);
  assert.match(service, /source: "MEMBER_SELF"/);
  assert.match(service, /recordedById: userId/);
  assert.match(service, /appointmentId: null/);
  assert.match(service, /calculateMemberBmi/);
  assert.match(service, /weightKg \/ \(heightM \* heightM\)/);
  assert.doesNotMatch(service, /patientId:\s*input\./);
});

test("V11.54 protects the member health mutation with same-origin and authenticated-session checks", () => {
  const route = read("src/app/api/dashboard/healthcare/records/vitals/route.ts");
  assert.match(route, /assertSameOrigin\(request\)/);
  assert.match(route, /getCurrentSession\(\)/);
  assert.match(route, /recordOwnHealthMeasurement\(session\.user\.id, input\)/);
  assert.match(route, /targetType: "SelfHealthMeasurement"/);
  assert.match(route, /source: "MEMBER_SELF"/);
});

test("V11.54 exposes progress history latest metrics and a self-health form in the patient portal", () => {
  const page = read("src/app/dashboard/healthcare/records/page.tsx");
  assert.match(page, /title="Update my health"/);
  assert.match(page, /name="weightKg"/);
  assert.match(page, /name="systolicMmHg"/);
  assert.match(page, /name="diastolicMmHg"/);
  assert.match(page, /name="bloodGlucoseMgDl"/);
  assert.match(page, /title="Progress history"/);
  assert.match(page, /Latest weight/);
  assert.match(page, /Latest BMI/);
  assert.match(page, /Latest blood pressure/);
  assert.match(page, /Latest blood glucose/);
  assert.match(page, /Self reported/);
});

test("V11.54 provides a real follow-up reminder view and assigned wellness plan tracking", () => {
  const page = read("src/app/dashboard/healthcare/records/page.tsx");
  assert.match(page, /title="Follow-up reminders"/);
  assert.match(page, /followUpDate/);
  assert.match(page, /Due today/);
  assert.match(page, /overdue/);
  assert.match(page, /title="Assigned plans"/);
  assert.match(page, /currentMilestone/);
  assert.match(page, /nextCheckInAt/);
  assert.match(page, /targetDate/);
  assert.match(page, /<ProgressBar label="Progress"/);
});

test("V11.54 downloads only the signed-in member's health history with safe CSV handling", () => {
  const route = read("src/app/api/dashboard/healthcare/records/history.csv/route.ts");
  assert.match(route, /getCurrentSession\(\)/);
  assert.match(route, /where: \{ userId: session\.user\.id \}/);
  assert.match(route, /csvRows\(rows\)/);
  assert.match(route, /text\/csv; charset=utf-8/);
  assert.match(route, /attachment; filename=/);
  assert.match(route, /OwnHealthHistoryExport/);
  assert.match(route, /Cache-Control": "private, no-store"/);
});

test("V11.54 keeps self-reported measurement input separate from protected clinical profile editing", () => {
  const memberRoute = read("src/app/api/dashboard/healthcare/records/vitals/route.ts");
  const memberService = read("src/lib/clinical/member-tracking.ts");
  assert.doesNotMatch(memberRoute, /updatePatientClinicalProfile|saveClinicalEncounter|recordPatientVital/);
  assert.doesNotMatch(memberService, /diabetesStatus|hypertensionStatus|diagnosis|clinicalNotes|currentMedications/);
});
