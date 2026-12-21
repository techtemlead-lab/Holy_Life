import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const appointmentDetail = readFileSync(
  "src/app/admin/healthcare/appointments/[appointmentId]/page.tsx",
  "utf8",
);
const patientDetail = readFileSync(
  "src/app/admin/healthcare/patients/[patientId]/page.tsx",
  "utf8",
);
const prescriptionPage = readFileSync(
  "src/app/admin/healthcare/prescriptions/page.tsx",
  "utf8",
);
const prescriptionFilters = readFileSync(
  "src/components/clinical/prescription-directory-filters.tsx",
  "utf8",
);
const prescriptionForm = readFileSync(
  "src/components/clinical/prescription-form.tsx",
  "utf8",
);
const css = readFileSync("src/app/globals.css", "utf8");

test("appointment detail keeps post-check-in reschedule hidden while using compact side-card hooks", () => {
  assert.match(appointmentDetail, /const rescheduleAllowed = appointment\.status === "PENDING" \|\| appointment\.status === "CONFIRMED"/);
  assert.match(appointmentDetail, /className="patient-summary-card clinical-patient-summary"/);
  assert.match(appointmentDetail, /className="status-list clinical-operational-list"/);

  assert.match(css, /\.clinical-patient-summary\s*\{[\s\S]*grid-template-columns:\s*44px minmax\(0,\s*1fr\)/);
  assert.match(css, /\.clinical-operational-list > div\s*\{[\s\S]*min-height:\s*36px/);
});

test("patient detail keeps all clinical profile, vitals, history, and Telemedicine Pad sections in tabs", () => {
  assert.match(patientDetail, /<PatientChartTabs/);
  assert.match(patientDetail, /title="Write Prescription"/);
  assert.match(patientDetail, /<DoctorPrescriptionPad/);
  assert.match(patientDetail, /defaultPatient=\{defaultPatient\}/);
  assert.match(patientDetail, /<PrescriptionPadModalTrigger/);

  for (const field of [
    "chronicConditions",
    "currentMedications",
    "pastMedicalHistory",
    "surgicalHistory",
    "familyHistory",
    "socialHistory",
    "clinicalNotes",
  ]) {
    assert.match(patientDetail, new RegExp(`name="${field}"`));
  }

  assert.match(patientDetail, /className="admin-form-actions clinical-profile-actions"/);
  assert.match(patientDetail, /className="admin-form-actions clinical-vitals-actions"/);
  assert.match(patientDetail, /name="chronicConditions"[\s\S]*rows=\{2\}/);
  assert.match(patientDetail, /name="clinicalNotes"[\s\S]*rows=\{2\}/);

  assert.match(css, /\.clinical-profile-grid\s*\{[\s\S]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.clinical-vitals-grid\s*\{[\s\S]*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
});

test("prescription register uses client-side auto filters with no manual Filter or Reset controls", () => {
  const workspace = readFileSync("src/components/clinical/prescriptions-workspace.tsx", "utf8");
  assert.match(prescriptionPage, /<PrescriptionsWorkspace/);
  assert.doesNotMatch(workspace, />Filter<\/button>/);
  assert.doesNotMatch(workspace, />Reset<\/Link>/);
  assert.match(workspace, /router\.replace/);
  assert.match(workspace, /320/);
  assert.match(workspace, /Clear filters/);

  assert.match(prescriptionFilters, /window\.setTimeout\(\(\) => navigate\(\{ query \}\), 320\)/);
  assert.match(prescriptionFilters, /router\.replace\(/);
  assert.match(prescriptionFilters, /onChange=\{\(event\) => \{[\s\S]*setStatus\(value\);[\s\S]*navigate\(\{ status: value \}\)/);
  assert.match(prescriptionFilters, /\{active \? \([\s\S]*Clear filters[\s\S]*\) : null\}/);
  assert.match(prescriptionFilters, /setQuery\(""\);[\s\S]*setStatus\(""\);[\s\S]*navigate\(\{ query: "", status: "" \}\)/);
  assert.match(prescriptionFilters, /aria-live="polite"/);
});

test("V11.2 does not regress dynamic prescription medicine rows or minimum-one-row behavior", () => {
  assert.match(prescriptionForm, /const \[rows, setRows\] = useState<MedicineRow\[]>\(\(\) =>[\s\S]*items\.length \? items\.map\(rowFromItem\) : \[emptyRow\("new-1"\)\]/);
  assert.match(prescriptionForm, /rows\.length > 1/);
  assert.match(prescriptionForm, /\+ Add medicine/);
  assert.match(prescriptionForm, /Remove/);
});

test("V11.2 responsive rules collapse compact clinical layouts safely on smaller screens", () => {
  assert.match(css, /@media \(max-width: 1024px\)[\s\S]*\.clinical-profile-grid[\s\S]*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*\.clinical-profile-grid,[\s\S]*\.prescription-auto-filter[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*\.clinical-vitals-grid[\s\S]*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /@media \(max-width: 520px\)[\s\S]*\.clinical-vitals-grid[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});
