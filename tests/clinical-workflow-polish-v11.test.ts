import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

function read(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

test("appointment detail stops exposing normal reschedule after check-in", () => {
  const source = read("src/app/admin/healthcare/appointments/[appointmentId]/page.tsx");
  assert.match(source, /const rescheduleAllowed = appointment\.status === "PENDING" \|\| appointment\.status === "CONFIRMED";/);
  assert.match(source, /\{rescheduleAllowed \? \(/);
  assert.match(source, /Rescheduling is available only before patient check-in/);
  assert.doesNotMatch(source, /\{!finalStatus \? <SectionCard[^\n]+title="Reschedule"/);
});

test("appointment clinical actions open only after attended workflow begins", () => {
  const source = read("src/app/admin/healthcare/appointments/[appointmentId]/page.tsx");
  assert.match(source, /CLINICAL_EDITABLE_STATUSES = \["CHECKED_IN", "IN_CONSULTATION", "COMPLETED"\]/);
  assert.match(source, /const clinicalFormEditable = canEditClinical && clinicalVisitStarted;/);
  assert.match(source, /canCreatePrescription && clinicalVisitStarted && appointment\.prescriptions\.length === 0/);
  assert.match(source, /Completed visit/);
  assert.match(source, /Corrections remain permission-gated and audited/);
});

test("prescription editor is dynamic instead of rendering five permanent rows", () => {
  const source = read("src/components/clinical/prescription-form.tsx");
  assert.match(source, /^"use client";/);
  assert.match(source, /const MAX_MEDICINES = 12;/);
  assert.match(source, /useState<MedicineRow\[\]>/);
  assert.match(source, /\+ Add medicine/);
  assert.match(source, /Remove/);
  assert.match(source, /current\.length >= MAX_MEDICINES/);
  assert.doesNotMatch(source, /EMPTY_ROWS/);
  assert.doesNotMatch(source, /Array\.from\(\{ length: Math\.max\(5/);
});

test("patient detail embeds Telemedicine DoctorPrescriptionPad with print and modal triggers", () => {
  const source = read("src/app/admin/healthcare/patients/[patientId]/page.tsx");
  assert.match(source, /title="Write Prescription"/);
  assert.match(source, /<DoctorPrescriptionPad/);
  assert.match(source, /<PrescriptionPadModalTrigger/);
  assert.match(source, /defaultPatient=\{defaultPatient\}/);
  assert.match(source, /patient-bottom-cards-grid/);
});

test("signed prescription controls preserve immutable revision and void workflows", () => {
  const source = read("src/app/admin/healthcare/prescriptions/[prescriptionId]/page.tsx");
  assert.match(source, /title="Prescription controls"/);
  assert.match(source, /Create revision/);
  assert.match(source, /Void signed version/);
  assert.match(source, /Signed history stays immutable/);
  assert.match(source, /prescription-signed-table/);
});

test("clinical workflow polish includes responsive layout rules", () => {
  const css = read("src/app/globals.css");
  for (const selector of [
    ".clinical-appointment-grid",
    ".clinical-patient-grid",
    ".prescription-medicine-editor",
    ".prescription-medicine-main-grid",
    ".prescription-control-grid",
  ]) {
    assert.ok(css.includes(selector), `missing ${selector}`);
  }
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /@media \(max-width: 520px\)/);
});
