import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildCohortBuckets,
  buildProgramPatientHealthRows,
  calculateBmi,
  calculateWhRatio,
  classifyBloodGlucose,
  classifyBmi,
  classifyHba1c,
  classifyWhRatio,
  parseHealthLogPayload,
  summarizeHealthLogs,
  type SerializedHealthLog,
} from "../src/lib/programs/health-tracking";

test("auto-calculates BMI and WH Ratio with accurate clinical classifications", () => {
  const bmi = calculateBmi(70, 170);
  assert.equal(bmi, 24.22);
  assert.equal(classifyBmi(bmi).tone, "health");
  assert.equal(classifyBmi(27.5).tone, "warning");
  assert.equal(classifyBmi(32).tone, "danger");

  const whr = calculateWhRatio(80, 100);
  assert.equal(whr, 0.8);
  assert.equal(classifyWhRatio(whr).tone, "health");
  assert.equal(classifyWhRatio(0.9).tone, "warning");
  assert.equal(classifyWhRatio(0.98).tone, "danger");

  assert.equal(classifyBloodGlucose(92, "FASTING").tone, "health");
  assert.equal(classifyBloodGlucose(115, "FASTING").tone, "warning");
  assert.equal(classifyBloodGlucose(150, "FASTING").tone, "danger");
  assert.equal(classifyHba1c(5.4).tone, "health");
  assert.equal(classifyHba1c(6.8).tone, "danger");
});

test("parseHealthLogPayload validates ranges and auto-computes BMI and WH ratio", () => {
  assert.equal(parseHealthLogPayload({}).ok, false);
  assert.equal(parseHealthLogPayload({ systolicMmHg: 120 }).ok, false);
  assert.equal(parseHealthLogPayload({ systolicMmHg: 80, diastolicMmHg: 120 }).ok, false);

  const okRes = parseHealthLogPayload(
    {
      heightCm: "175",
      weightKg: "80",
      waistCm: "90",
      hipCm: "100",
      systolicMmHg: "130",
      diastolicMmHg: "85",
      bloodGlucoseMgDl: "110",
      glucoseContext: "FASTING",
      hba1cPercent: "5.9",
      patientNote: "Feeling more energetic",
      doctorNote: "Walk 30 mins daily",
    },
    { allowDoctorNote: true },
  );
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.data.bmi, 26.12);
    assert.equal(okRes.data.whRatio, 0.9);
    assert.equal(okRes.data.systolicMmHg, 130);
    assert.equal(okRes.data.diastolicMmHg, 85);
    assert.equal(okRes.data.glucoseContext, "FASTING");
    assert.equal(okRes.data.doctorNote, "Walk 30 mins daily");
  }

  // Patients cannot inject doctorNote
  const patientRes = parseHealthLogPayload(
    { weightKg: "75", doctorNote: "Injected advice" },
    { allowDoctorNote: false },
  );
  assert.equal(patientRes.ok, true);
  if (patientRes.ok) assert.equal(patientRes.data.doctorNote, null);
});

test("computes per-patient improvement summaries and program cohort averages by date and class", () => {
  const logs: SerializedHealthLog[] = [
    {
      id: "l1",
      programId: "p1",
      enrollmentId: "e1",
      userId: "u1",
      liveSessionId: "s1",
      liveSessionTitle: "Class 1",
      recordedByName: "Patient A",
      source: "MEMBER_SELF",
      recordedAt: "2027-01-01T08:00:00.000Z",
      heightCm: 170,
      weightKg: 82,
      bmi: 28.4,
      waistCm: 96,
      hipCm: 100,
      whRatio: 0.96,
      bodyFatPercent: 28,
      systolicMmHg: 138,
      diastolicMmHg: 88,
      pulseBpm: 78,
      oxygenSaturation: 98,
      bloodGlucoseMgDl: 124,
      glucoseContext: "FASTING",
      hba1cPercent: 6.2,
      sleepHours: 6,
      waterLiters: 1.5,
      patientNote: "Start",
      doctorNote: null,
    },
    {
      id: "l2",
      programId: "p1",
      enrollmentId: "e1",
      userId: "u1",
      liveSessionId: "s2",
      liveSessionTitle: "Class 2",
      recordedByName: "Patient A",
      source: "MEMBER_SELF",
      recordedAt: "2027-01-08T08:00:00.000Z",
      heightCm: 170,
      weightKg: 79,
      bmi: 27.3,
      waistCm: 92,
      hipCm: 100,
      whRatio: 0.92,
      bodyFatPercent: 26,
      systolicMmHg: 124,
      diastolicMmHg: 80,
      pulseBpm: 72,
      oxygenSaturation: 99,
      bloodGlucoseMgDl: 98,
      glucoseContext: "FASTING",
      hba1cPercent: 5.9,
      sleepHours: 7.5,
      waterLiters: 2.5,
      patientNote: "Improved",
      doctorNote: "Great progress!",
    },
    {
      id: "l3",
      programId: "p1",
      enrollmentId: "e2",
      userId: "u2",
      liveSessionId: "s1",
      liveSessionTitle: "Class 1",
      recordedByName: "Patient B",
      source: "CLINICAL",
      recordedAt: "2027-01-01T10:00:00.000Z",
      heightCm: 165,
      weightKg: 68,
      bmi: 25.0,
      waistCm: 84,
      hipCm: 100,
      whRatio: 0.84,
      bodyFatPercent: null,
      systolicMmHg: 122,
      diastolicMmHg: 80,
      pulseBpm: 70,
      oxygenSaturation: 98,
      bloodGlucoseMgDl: 100,
      glucoseContext: "FASTING",
      hba1cPercent: null,
      sleepHours: 7,
      waterLiters: 2,
      patientNote: null,
      doctorNote: null,
    },
  ];

  const p1Summary = summarizeHealthLogs(logs.filter((l) => l.enrollmentId === "e1"));
  assert.equal(p1Summary.bmi.status, "IMPROVING");
  assert.equal(p1Summary.whRatio.status, "IMPROVING");
  assert.equal(p1Summary.systolicMmHg.status, "IMPROVING");
  assert.equal(p1Summary.bloodGlucoseMgDl.status, "IMPROVING");
  assert.equal(p1Summary.weightKg.delta, -3);

  const byClass = buildCohortBuckets(logs, "class");
  assert.equal(byClass.length, 2);
  assert.equal(byClass[0]!.label, "Class 1");
  assert.equal(byClass[0]!.patientCount, 2);
  assert.equal(byClass[0]!.averages.bmi, 26.7);
  assert.equal(byClass[0]!.averages.whRatio, 0.9);
  assert.equal(byClass[0]!.averages.systolicMmHg, 130);
  assert.equal(byClass[0]!.averages.bloodGlucoseMgDl, 112);

  const rows = buildProgramPatientHealthRows(
    [
      { id: "e1", userId: "u1", status: "ACTIVE", user: { name: "Patient A", email: "a@test.com", phone: null } },
      { id: "e2", userId: "u2", status: "ACTIVE", user: { name: "Patient B", email: "b@test.com", phone: null } },
    ],
    logs,
  );
  assert.equal(rows[0]!.overallTrend, "IMPROVING");
  assert.equal(rows[0]!.latestDoctorNote, "Great progress!");
  assert.equal(rows[1]!.logCount, 1);
});

test("schema, migration, APIs, and pages wire WellnessHealthLog end-to-end", () => {
  const schema = readFileSync("prisma/schema.prisma", "utf8");
  assert.match(schema, /model WellnessHealthLog \{/);
  assert.match(schema, /enum WellnessGlucoseContext \{/);

  const migration = readFileSync(
    "prisma/migrations/20270102180000_add_program_health_logs/migration.sql",
    "utf8",
  );
  assert.match(migration, /CREATE TABLE "WellnessHealthLog"/);

  assert.match(
    readFileSync("src/app/dashboard/healthcare/programs/[enrollmentId]/page.tsx", "utf8"),
    /PatientHealthTracker/,
  );
  assert.match(
    readFileSync("src/app/admin/healthcare/programs/[programId]/page.tsx", "utf8"),
    /ProgramHealthAnalyticsStudio/,
  );
  assert.match(
    readFileSync(
      "src/app/admin/healthcare/programs/[programId]/participants/[enrollmentId]/page.tsx",
      "utf8",
    ),
    /PatientHealthTracker/,
  );
  assert.match(
    readFileSync("src/components/programs/patient-health-tracker.tsx", "utf8"),
    /\/api\/dashboard\/healthcare\/programs\/enrollments\//,
  );
  assert.match(
    readFileSync(
      "src/app/api/dashboard/healthcare/programs/enrollments/[enrollmentId]/health-logs/route.ts",
      "utf8",
    ),
    /wellnessHealthLog\.create/,
  );
});
