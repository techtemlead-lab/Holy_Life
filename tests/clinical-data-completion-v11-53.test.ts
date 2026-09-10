import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { buildPrescriptionPdf } from "../src/lib/clinical/prescription-pdf";

function read(path: string): string {
  return fs.readFileSync(path, "utf8");
}

test("V11.53 models diabetes, hypertension, BMI and structured prescription advice additively", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260910120000_v11_53_clinical_data_completion/migration.sql");
  assert.match(schema, /enum ClinicalConditionStatus \{[\s\S]*UNKNOWN[\s\S]*NO[\s\S]*YES[\s\S]*CONTROLLED[\s\S]*\}/);
  assert.match(schema, /model PatientClinicalProfile \{[\s\S]*diabetesStatus\s+ClinicalConditionStatus[\s\S]*hypertensionStatus\s+ClinicalConditionStatus/);
  assert.match(schema, /model PatientVital \{[\s\S]*bmi\s+Decimal\? @db\.Decimal\(7, 2\)/);
  assert.match(schema, /model Prescription \{[\s\S]*lifestyleAdvice\s+String\?[\s\S]*dietAdvice\s+String\?[\s\S]*exerciseAdvice\s+String\?[\s\S]*investigationAdvice\s+String\?/);
  assert.match(migration, /CREATE TYPE "ClinicalConditionStatus" AS ENUM/);
  assert.match(migration, /ADD COLUMN "bmi" DECIMAL\(7,2\)/);
  assert.match(migration, /UPDATE "PatientVital"[\s\S]*POWER/);
});

test("V11.53 validates condition statuses and structured prescription advice", () => {
  const validation = read("src/lib/clinical/validation.ts");
  assert.match(validation, /conditionStatus\(form, "diabetesStatus"\)/);
  assert.match(validation, /conditionStatus\(form, "hypertensionStatus"\)/);
  assert.match(validation, /lifestyleAdvice: optionalText\(form\.get\("lifestyleAdvice"\), 8000\)/);
  assert.match(validation, /dietAdvice: optionalText\(form\.get\("dietAdvice"\), 8000\)/);
  assert.match(validation, /exerciseAdvice: optionalText\(form\.get\("exerciseAdvice"\), 8000\)/);
  assert.match(validation, /investigationAdvice: optionalText\(form\.get\("investigationAdvice"\), 8000\)/);
});

test("V11.53 calculates and stores BMI rather than trusting a user-provided BMI", () => {
  const service = read("src/lib/clinical/service.ts");
  const patient = read("src/app/admin/healthcare/patients/[patientId]/page.tsx");
  assert.match(service, /function calculateBmi\(/);
  assert.match(service, /weightKg \/ \(heightM \* heightM\)/);
  assert.match(service, /bmi = calculateBmi\(heightCm, weightKg\)/);
  assert.match(service, /\n\s*bmi,\n/);
  assert.doesNotMatch(patient, /name="bmi"/);
  assert.match(patient, /BMI \$\{Number\(vital\.bmi\)\.toFixed\(2\)\}/);
});

test("V11.53 exposes structured diabetes and hypertension status in the clinical profile", () => {
  const page = read("src/app/admin/healthcare/patients/[patientId]/page.tsx");
  assert.match(page, /name="diabetesStatus"/);
  assert.match(page, /name="hypertensionStatus"/);
  assert.match(page, /Yes · controlled/);
  assert.match(page, /conditionLabel\(patient\.clinicalProfile\?\.diabetesStatus\)/);
  assert.match(page, /conditionLabel\(patient\.clinicalProfile\?\.hypertensionStatus\)/);
});

test("V11.53 persists structured advice through create, edit and revision workflows", () => {
  const form = read("src/components/clinical/prescription-form.tsx");
  const service = read("src/lib/clinical/service.ts");
  for (const name of ["lifestyleAdvice", "dietAdvice", "exerciseAdvice", "investigationAdvice"]) {
    assert.match(form, new RegExp(`name="${name}"`));
    assert.match(service, new RegExp(`${name}: input\\.${name}`));
    assert.match(service, new RegExp(`${name}: current\\.${name}`));
  }
});

test("V11.53 provides real application/pdf download endpoints with server-side ownership and RBAC", () => {
  const admin = read("src/app/api/admin/healthcare/prescriptions/[prescriptionId]/pdf/route.ts");
  const member = read("src/app/api/dashboard/healthcare/prescriptions/[prescriptionId]/pdf/route.ts");
  assert.match(admin, /healthcare\.prescriptions\.prescription\.print/);
  assert.match(admin, /getAdminPrescription\(session\.user, prescriptionId\)/);
  assert.match(member, /status: "SIGNED"/);
  assert.match(member, /patient: \{ userId: session\.user\.id \}/);
  for (const route of [admin, member]) {
    assert.match(route, /"Content-Type": "application\/pdf"/);
    assert.match(route, /"Content-Disposition": `attachment;/);
    assert.match(route, /"Cache-Control": "private, no-store"/);
  }
});

test("V11.53 PDF builder emits a real PDF document and includes structured advice", () => {
  const pdf = buildPrescriptionPdf({
    code: "RX-TEST-001",
    version: 1,
    status: "SIGNED",
    diagnosis: "Hypertension",
    advice: "General advice",
    lifestyleAdvice: "Sleep well",
    dietAdvice: "Reduce salt",
    exerciseAdvice: "Walk daily",
    investigationAdvice: "Check creatinine",
    followUpDate: new Date("2026-09-20T00:00:00Z"),
    signedAt: new Date("2026-09-10T04:00:00Z"),
    patient: { name: "Test Patient", patientCode: "PT-001", phone: "01700000000" },
    doctor: { name: "Dr Test", specialization: "Medicine", qualifications: "MBBS" },
    appointment: { code: "APT-001", appointmentDate: new Date("2026-09-10T00:00:00Z"), serviceType: "Consultation" },
    items: [{ medicineName: "Medicine A", genericName: null, strength: "10 mg", dose: "1 tablet", route: "Oral", frequency: "Daily", duration: "7 days", quantity: "7", instructions: "After food" }],
    signedBy: { name: "Dr Test" },
  });
  const text = new TextDecoder().decode(pdf);
  assert.ok(text.startsWith("%PDF-1.4"));
  assert.match(text, /Diet advice/i);
  assert.match(text, /Reduce salt/);
  assert.match(text, /Investigation advice/i);
  assert.match(text, /%%EOF/);
});

test("V11.53 surfaces download and structured advice in both admin and patient prescription views", () => {
  const admin = read("src/app/admin/healthcare/prescriptions/[prescriptionId]/page.tsx");
  const member = read("src/app/dashboard/healthcare/prescriptions/[prescriptionId]/page.tsx");
  const adminPrint = read("src/app/admin/healthcare/prescriptions/[prescriptionId]/print/page.tsx");
  const memberPrint = read("src/app/dashboard/healthcare/prescriptions/[prescriptionId]/print/page.tsx");
  assert.match(admin, /Download PDF/);
  assert.match(member, /Download PDF/);
  for (const source of [admin, member, adminPrint, memberPrint]) {
    assert.match(source, /Lifestyle advice/);
    assert.match(source, /Diet advice/);
    assert.match(source, /Exercise advice/);
    assert.match(source, /Investigation advice/);
  }
});
