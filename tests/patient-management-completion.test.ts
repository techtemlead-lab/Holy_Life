import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  normalizePatientProfileUpdate,
  PatientProfileValidationError,
  resolveInitialPatientTab,
} from "../src/lib/clinical/patient-tabs";

const read = (path: string) => readFileSync(path, "utf8");

test("resolveInitialPatientTab respects explicit tab query parameters", () => {
  assert.equal(resolveInitialPatientTab({ tab: "prescription" }), "prescription");
  assert.equal(resolveInitialPatientTab({ tab: "profile" }), "profile");
  assert.equal(resolveInitialPatientTab({ tab: "vitals" }), "vitals");
  assert.equal(resolveInitialPatientTab({ tab: "history" }), "history");
});

test("resolveInitialPatientTab infers tab from clinical flash messages and falls back to prescription", () => {
  assert.equal(resolveInitialPatientTab({ success: "Vitals recorded." }), "vitals");
  assert.equal(resolveInitialPatientTab({ error: "Vitals could not be recorded." }), "vitals");
  assert.equal(resolveInitialPatientTab({ success: "Clinical history updated." }), "profile");
  assert.equal(resolveInitialPatientTab({ success: "Patient profile updated." }), "profile");
  assert.equal(resolveInitialPatientTab({ error: "Visit history filter failed." }), "history");
  assert.equal(resolveInitialPatientTab({ tab: "unknown" }), "prescription");
  assert.equal(resolveInitialPatientTab({}), "prescription");
});

test("normalizePatientProfileUpdate validates and normalizes valid demographic fields", () => {
  const form = new FormData();
  form.set("name", "  Amina Rahman  ");
  form.set("phone", "  01712345678 ");
  form.set("email", " AMINA@Example.com ");
  form.set("gender", "female");
  form.set("dateOfBirth", "1992-05-14");
  form.set("bloodGroup", "b+");
  form.set("allergies", " Penicillin, Dust ");
  form.set("address", " House 12, Road 4, Rangpur ");
  form.set("emergencyContactName", " Karim Rahman ");
  form.set("emergencyContactPhone", " 01812345678 ");

  const normalized = normalizePatientProfileUpdate(form);
  assert.equal(normalized.name, "Amina Rahman");
  assert.equal(normalized.phone, "01712345678");
  assert.equal(normalized.email, "amina@example.com");
  assert.equal(normalized.gender, "FEMALE");
  assert.equal(normalized.dateOfBirth?.toISOString(), "1992-05-14T00:00:00.000Z");
  assert.equal(normalized.bloodGroup, "B+");
  assert.equal(normalized.allergies, "Penicillin, Dust");
  assert.equal(normalized.address, "House 12, Road 4, Rangpur");
  assert.equal(normalized.emergencyContactName, "Karim Rahman");
  assert.equal(normalized.emergencyContactPhone, "01812345678");
});

test("normalizePatientProfileUpdate allows clearing optional fields to null", () => {
  const form = new FormData();
  form.set("name", "Demo Member");
  form.set("phone", "01700000000");

  const normalized = normalizePatientProfileUpdate(form);
  assert.equal(normalized.email, null);
  assert.equal(normalized.gender, null);
  assert.equal(normalized.dateOfBirth, null);
  assert.equal(normalized.bloodGroup, null);
  assert.equal(normalized.allergies, null);
  assert.equal(normalized.address, null);
});

test("normalizePatientProfileUpdate rejects invalid name, phone, email, blood group, gender, and dates", () => {
  const makeForm = (overrides: Record<string, string>) => {
    const f = new FormData();
    f.set("name", "Valid Patient");
    f.set("phone", "01700000000");
    for (const [k, v] of Object.entries(overrides)) f.set(k, v);
    return f;
  };

  assert.throws(() => normalizePatientProfileUpdate(makeForm({ name: "A" })), PatientProfileValidationError);
  assert.throws(() => normalizePatientProfileUpdate(makeForm({ phone: "123" })), PatientProfileValidationError);
  assert.throws(() => normalizePatientProfileUpdate(makeForm({ email: "not-an-email" })), PatientProfileValidationError);
  assert.throws(() => normalizePatientProfileUpdate(makeForm({ bloodGroup: "Z+" })), PatientProfileValidationError);
  assert.throws(() => normalizePatientProfileUpdate(makeForm({ gender: "INVALID" })), PatientProfileValidationError);
  assert.throws(() => normalizePatientProfileUpdate(makeForm({ dateOfBirth: "2020-02-31" })), PatientProfileValidationError);
  assert.throws(() => normalizePatientProfileUpdate(makeForm({ dateOfBirth: "2099-01-01" })), PatientProfileValidationError);
});

test("patient profile update route enforces CSRF origin, RBAC, data scope, and audit logging", () => {
  const route = read("src/app/api/admin/healthcare/patients/[patientId]/route.ts");
  assert.match(route, /assertSameOrigin\(request\)/);
  assert.match(route, /healthcare\.patients\.patient\.edit/);
  assert.match(route, /healthcare\.patients\.clinical-record\.edit/);
  assert.match(route, /clinicalPatientAccessWhere\(session\.user/);
  assert.match(route, /normalizePatientProfileUpdate/);
  assert.match(route, /writeAuditLog\(/);
  assert.match(route, /targetType: "PatientProfile"/);
});

test("patient clinical record page unifies Prescription Pad, Profile, Vitals, and Visit History in 4 tabs", () => {
  const page = read("src/app/admin/healthcare/patients/[patientId]/page.tsx");
  assert.match(page, /<PatientChartTabs/);
  assert.match(page, /<DoctorPrescriptionPad/);
  assert.match(page, /title="Patient profile & allergies"/);
  assert.match(page, /title="Clinical profile & follow-up notes"/);
  assert.match(page, /title="Vitals & measurements"/);
  assert.match(page, /title="Appointment & clinical timeline"/);
  assert.match(page, /action=\{`\/api\/admin\/healthcare\/patients\/\$\{patient\.id\}`\}/);
});
