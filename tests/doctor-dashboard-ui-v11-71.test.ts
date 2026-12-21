import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("V11.71 provides a dedicated clinical UI kit and scoped stylesheet for Doctor routes", () => {
  const ui = read("src/components/clinical/doctor-ui.tsx");
  const css = read("src/app/admin/doctor-workspace.css");
  const layout = read("src/app/admin/layout.tsx");

  assert.match(ui, /export function ClinicalStatStrip/);
  assert.match(ui, /export function DoctorHeroBanner/);
  assert.match(ui, /export function DoctorTodayQueueCard/);

  assert.match(layout, /import "\.\/doctor-workspace\.css";/);
  assert.match(layout, /"Doctor panel"/);

  for (const selector of [
    /\.doctor-workspace-page/,
    /\.doctor-hero-banner/,
    /\.clinical-stat-strip/,
    /\.doctor-today-queue-card/,
    /\.doctor-mobile-cards/,
    /html\[data-theme="dark"\]/,
    /@media \(max-width: 960px\)/,
    /@media \(max-width: 760px\)/,
    /@media print/,
  ]) {
    assert.match(css, selector);
  }
});

test("V11.71 upgrades Doctor overview with clinical hero banner and upcoming queue while keeping RBAC summary", () => {
  const overview = read("src/app/admin/page.tsx");

  assert.match(overview, /isDoctorUser/);
  assert.match(overview, /<DoctorHeroBanner/);
  assert.match(overview, /<DoctorTodayQueueCard/);
  assert.match(overview, /doctor-workspace-page/);
});

test("V11.71 upgrades all Doctor accessible appointment, patient, prescription, and blog routes", () => {
  const statStripFiles = [
    "src/app/admin/healthcare/appointments/[appointmentId]/page.tsx",
    "src/app/admin/healthcare/patients/history/page.tsx",
    "src/app/admin/healthcare/patients/records/page.tsx",
    "src/app/admin/healthcare/prescriptions/library/manage/page.tsx",
    "src/app/admin/healthcare/prescriptions/[prescriptionId]/page.tsx",
    "src/app/admin/website/blog/page.tsx",
  ];

  for (const file of statStripFiles) {
    const content = read(file);
    assert.match(content, /doctor-workspace-page/, `${file} should use doctor-workspace-page`);
    assert.match(content, /<ClinicalStatStrip/, `${file} should render ClinicalStatStrip`);
  }

  const patientDetail = read("src/app/admin/healthcare/patients/[patientId]/page.tsx");
  assert.match(patientDetail, /doctor-workspace-page/);
  assert.match(patientDetail, /<PatientChartSidePanel/);
  assert.match(patientDetail, /<DoctorPrescriptionPad/);

  assert.match(read("src/components/appointments/admin-appointment-list.tsx"), /<AppointmentsWorkspace/);
  assert.match(read("src/app/admin/healthcare/patients/page.tsx"), /<PatientsWorkspace/);
  assert.match(read("src/app/admin/healthcare/prescriptions/page.tsx"), /<PrescriptionsWorkspace/);

  for (const file of [
    "src/app/admin/healthcare/prescriptions/library/page.tsx",
    "src/app/admin/healthcare/prescriptions/create/page.tsx",
    "src/app/admin/healthcare/prescriptions/compare/page.tsx",
    "src/app/admin/website/blog/create/page.tsx",
    "src/app/admin/website/blog/[postId]/page.tsx",
  ]) {
    const content = read(file);
    assert.match(content, /doctor-workspace-page/, `${file} should use doctor-workspace-page`);
  }
});

test("V11.75 converts telemedicine prescription pad to native Holy Life stack and integrates Pad Mode into prescription library", () => {
  const pad = read("src/components/telemedicine/DoctorPrescriptionPad.tsx");
  const modal = read("src/components/telemedicine/PrescriptionPadModal.tsx");
  const confirmModal = read("src/components/telemedicine/DoctorConfirmModal.tsx");
  const historyModal = read("src/components/telemedicine/PatientHistoryModal.tsx");
  const libraryPage = read("src/app/admin/healthcare/prescriptions/library/page.tsx");
  const css = read("src/app/admin/doctor-workspace.css");

  for (const content of [pad, modal, confirmModal, historyModal]) {
    assert.doesNotMatch(content, /lucide-react|motion\/react|sonner|qrcode\.react|pharmacyApi|@\/types\/schema/);
  }

  assert.match(pad, /resolvedFormAction = formAction \?\? "\/api\/admin\/healthcare\/prescriptions"/);
  assert.match(pad, /Viral Fever/);
  assert.match(pad, /detectAllergyConflicts/);
  assert.match(pad, /Print Pad/);

  assert.match(modal, /PrescriptionPadModalTrigger/);
  assert.match(libraryPage, /title="Prescription Pad Mode"/);
  assert.match(libraryPage, /<DoctorPrescriptionPad/);
  assert.match(libraryPage, /<PrescriptionPadModalTrigger/);

  assert.match(css, /\.rx-pad-sheet/);
  assert.match(css, /\.rx-pad-body-grid/);
  assert.match(css, /\.rx-pad-modal/);

  const patientPage = read("src/app/admin/healthcare/patients/[patientId]/page.tsx");
  assert.match(patientPage, /<PatientChartTabs/);
  assert.match(patientPage, /<DoctorPrescriptionPad/);
  assert.match(patientPage, /defaultPatient=\{defaultPatient\}/);
  assert.match(patientPage, /title="Vitals & measurements"/);
  assert.match(patientPage, /title="Appointment & clinical timeline"/);
});
