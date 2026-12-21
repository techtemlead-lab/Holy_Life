import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("DoctorPrescriptionPad renders 3-column bilingual clinic letterhead with Holy Life emblem", () => {
  const pad = read("src/components/telemedicine/DoctorPrescriptionPad.tsx");
  assert.match(pad, /import \{ HolyLifeMark \} from "@\/components\/brand\/holy-life-brand";/);
  assert.match(pad, /className="rx-pad-letterhead-bn"/);
  assert.match(pad, /className="rx-pad-center-emblem"/);
  assert.match(pad, /<HolyLifeMark size=\{48\} title="Holy Life" \/>/);
  assert.match(pad, /className="rx-pad-emblem-caption">HOLY LIFE</);
  assert.match(pad, /className="rx-pad-letterhead-en"/);
});

test("DoctorPrescriptionPad renders single-row Bangladeshi patient strip and Write/Paper Preview toggle", () => {
  const pad = read("src/components/telemedicine/DoctorPrescriptionPad.tsx");
  for (const label of ["নামঃ", "ID:", "ঠিকানাঃ", "বয়সঃ", "তারিখঃ"]) {
    assert.ok(pad.includes(`<span>${label}</span>`), `Missing patient strip label: ${label}`);
  }
  assert.match(pad, /Write Mode/);
  assert.match(pad, /Paper Preview/);
  assert.match(pad, /previewMode \? \(/);
  assert.match(pad, /<input name="diagnosis" type="hidden" value=\{diagnosis\} \/>/);
  assert.match(pad, /<input name="investigationAdvice" type="hidden" value=\{investigationAdvice\} \/>/);
  assert.match(pad, /<input name="advice" type="hidden" value=\{advice\} \/>/);
  assert.match(pad, /<input name="followUpDate" type="hidden" value=\{followUpDate\} \/>/);
});

test("DoctorPrescriptionPad matches 2-column Bangladeshi Rx structure, reminders, and chamber footer", () => {
  const pad = read("src/components/telemedicine/DoctorPrescriptionPad.tsx");
  for (const marker of [
    "Chief Complaint",
    "On Examinations",
    "Diagnosis",
    "Investigation",
    "Rx,",
    "উপদেশঃ",
    "পরবর্তী সাক্ষাতঃ",
    "Signature",
    "দিন/সপ্তাহ/মাস পরে আসবেন।",
    "পরবর্তী সাক্ষাতের সময় প্রেসক্রিপশনসহ যাবতীয় পরীক্ষার কাগজ সঙ্গে আনবেন।",
    "চেম্বারঃ",
    "সিরিয়ালের জন্যঃ",
    "রোগী দেখার সময়ঃ",
    "Ortho / Back Pain",
    "খাওয়ার পরে",
    "১ + ০ + ১ টি",
  ]) {
    assert.ok(pad.includes(marker), `Missing prescription pad marker: ${marker}`);
  }
  assert.match(pad, /className="rx-pad-chamber-footer"/);
  assert.match(pad, /className="rx-pad-reminders"/);
});

test("prescription library and patient chart pass bilingual doctor and patient address metadata", () => {
  const libraryPage = read("src/app/admin/healthcare/prescriptions/library/page.tsx");
  const patientPage = read("src/app/admin/healthcare/patients/[patientId]/page.tsx");
  const queries = read("src/lib/clinical/queries.ts");

  for (const file of [libraryPage, patientPage]) {
    assert.match(file, /patientAddress: /);
    assert.match(file, /doctorNameBn: /);
    assert.match(file, /doctorQualificationsBn: /);
    assert.match(file, /doctorLocationBn: /);
    assert.match(file, /visitingHours: /);
  }
  assert.match(queries, /nameBn: true/);
  assert.match(queries, /qualificationsBn: true/);
  assert.match(queries, /locationBn: true/);
});

test("doctor-workspace.css styles crisp white A4 stationery, continuous divider, and chamber footer", () => {
  const css = read("src/app/admin/doctor-workspace.css");
  for (const selector of [
    ".rx-pad-studio",
    ".rx-pad-main-stage",
    ".rx-pad-side-rail",
    ".rx-pad-letterhead",
    ".rx-pad-emblem-box",
    ".rx-pad-patient-strip",
    ".rx-pad-body-grid",
    ".rx-pad-med-line1",
    ".rx-pad-med-line2",
    ".rx-pad-reminders",
    ".rx-pad-chamber-footer",
    ".rx-pad-mode-switch",
    ".rx-pad-print-only",
  ]) {
    assert.ok(css.includes(selector), `Missing CSS selector: ${selector}`);
  }
});

test("prescription library mounts workspace header and controls inside the right-side rail", () => {
  const libraryPage = read("src/app/admin/healthcare/prescriptions/library/page.tsx");
  const managePage = read("src/app/admin/healthcare/prescriptions/library/manage/page.tsx");
  const pad = read("src/components/telemedicine/DoctorPrescriptionPad.tsx");
  const css = read("src/app/admin/doctor-workspace.css");

  assert.match(libraryPage, /sidebarMeta=\{/);
  assert.match(libraryPage, /title="Prescription Pad Mode"/);
  assert.doesNotMatch(libraryPage, /<PageHeader/);
  assert.doesNotMatch(libraryPage, /Manage medicine catalog &amp; reusable templates/);
  assert.doesNotMatch(libraryPage, /rx-library-manager-drawer/);
  assert.match(managePage, /Medicine database/);
  assert.match(managePage, /Back to Prescription Pad/);
  assert.match(pad, /className="rx-pad-studio"/);
  assert.match(pad, /className="rx-pad-main-stage"/);
  assert.match(pad, /className="rx-pad-side-rail rx-pad-ribbon no-print"/);
  assert.match(css, /min-height:\s*calc\(100dvh - 92px\)/);
  assert.match(css, /min-height:\s*calc\(100vh - 92px\)/);
});

test("DoctorPrescriptionPad formats numeric strength as mg with 1rem gap in print and preview", () => {
  const pad = read("src/components/telemedicine/DoctorPrescriptionPad.tsx");
  const css = read("src/app/admin/doctor-workspace.css");

  assert.match(pad, /function formatMedicineStrength\(/);
  assert.match(pad, /`\$\{trimmed\}mg`/);
  assert.match(pad, /className="rx-pad-med-list no-print"/);
  assert.match(pad, /className=\{`rx-pad-paper-med-list\$\{\s*!previewMode \? " rx-pad-print-only" : ""\s*\}`\}/);
  assert.match(pad, /className="rx-pad-paper-med-title"/);
  assert.match(pad, /className="rx-pad-paper-med-strength"/);
  assert.match(css, /\.rx-pad-paper-med-title\s*\{[\s\S]*gap:\s*1rem;/);
  assert.match(css, /\.rx-pad-paper-med-list\.rx-pad-print-only\s*\{\s*display:\s*grid !important;/);
});

test("A4 @media print keeps letterhead logo centered and medicine dosage on 1 row", () => {
  const css = read("src/app/admin/doctor-workspace.css");
  const printBlock = css.slice(css.indexOf("@media print"), css.indexOf("/* 8. Authentic Bangladeshi"));

  assert.match(printBlock, /\.rx-pad-center-emblem\s*\{\s*order:\s*0 !important;/);
  assert.match(printBlock, /\.rx-pad-letterhead\s*\{[\s\S]*minmax\(0,\s*1fr\)\s+104px\s+minmax\(0,\s*1fr\)\s*!important;/);
  assert.match(printBlock, /\.rx-pad-paper-med-line2\s*\{[\s\S]*grid-template-columns:\s*1\.15fr 1\.15fr 0\.85fr !important;/);
  assert.match(printBlock, /\.rx-pad-col-left\s*\{[\s\S]*border-right:\s*2px solid #2b6b56 !important;/);
  assert.match(printBlock, /\.rx-pad-col-right\s*\{[\s\S]*background:\s*transparent !important;/);
  assert.match(printBlock, /\.rx-pad-chamber-right[\s\S]*text-align:\s*right !important;/);
});

test("DoctorPrescriptionPad auto-generates unique HLP walk-in ID for Template / Preview Pad", () => {
  const pad = read("src/components/telemedicine/DoctorPrescriptionPad.tsx");
  assert.match(pad, /function generateWalkInPatientId\(\): string/);
  assert.match(pad, /return `HLP-\$\{randomDigits\(8\)\}`;/);
  assert.match(pad, /function generateWalkInRefNo\(\): string/);
  assert.match(pad, /setPatientCodeText\(generateWalkInPatientId\(\)\)/);
  assert.match(pad, /setReferenceNo\(generateWalkInRefNo\(\)\)/);
  assert.match(pad, /className="rx-pad-new-id-btn"/);
  assert.doesNotMatch(pad, /"PREVIEW"/);
  assert.doesNotMatch(pad, /"HL-PAD-TEMPLATE"/);
});
