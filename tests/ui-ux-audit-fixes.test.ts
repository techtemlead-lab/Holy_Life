import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  classifyBloodPressure,
  computeNiceChartTicks,
  formatCleanStrength,
  formatCompactNumber,
  formatPaymentReferenceCode,
  getPersonInitials,
  humanizeAuditTarget,
  humanizeModuleTitle,
} from "../src/lib/clinical/vitals-classification";

function read(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

test("classifyBloodPressure returns clinically accurate labels and tones", () => {
  assert.deepEqual(classifyBloodPressure(null, null), {
    label: "mmHg (top / bottom)",
    tone: "neutral",
  });
  assert.deepEqual(classifyBloodPressure(120, 80), {
    label: "Normal range (≤120/80 mmHg)",
    tone: "health",
  });
  assert.deepEqual(classifyBloodPressure(115, 75), {
    label: "Normal range (≤120/80 mmHg)",
    tone: "health",
  });
  assert.deepEqual(classifyBloodPressure(125, 82), {
    label: "Elevated (121–129 / 81–84 mmHg)",
    tone: "warning",
  });
  assert.deepEqual(classifyBloodPressure(135, 85), {
    label: "High · Stage 1 (mmHg)",
    tone: "warning",
  });
  assert.deepEqual(classifyBloodPressure(145, 92), {
    label: "High · Stage 2 (mmHg)",
    tone: "danger",
  });
});

test("formatPaymentReferenceCode humanizes raw CUIDs while keeping HL codes intact", () => {
  assert.equal(
    formatPaymentReferenceCode("LEARNING", "cmxu1j1vb000301ta9up0iukn"),
    "HL-CRS-P0IUKN",
  );
  assert.equal(
    formatPaymentReferenceCode("HEALTHCARE", "HL-20261219-552689"),
    "HL-20261219-552689",
  );
  assert.equal(
    formatPaymentReferenceCode("COMMERCE", "HL-20261217-EB83FF"),
    "HL-20261217-EB83FF",
  );
});

test("computeNiceChartTicks and formatCompactNumber produce clean rounded axis labels", () => {
  const ticks = computeNiceChartTicks(0, 152196);
  assert.equal(ticks.yMin, 0);
  assert.ok(ticks.yMax >= 152196);
  assert.ok(ticks.ticks.length >= 2);
  assert.equal(ticks.ticks[0], 0);
  assert.equal(formatCompactNumber(150000), "150k");
  assert.equal(formatCompactNumber(75000), "75k");
  assert.equal(formatCompactNumber(120830), "121k");
  assert.equal(formatCompactNumber(950), "950");
});

test("humanizeAuditTarget converts internal target identifiers to readable labels", () => {
  assert.equal(humanizeAuditTarget("PageVisit"), "Page view");
  assert.equal(humanizeAuditTarget("PrescriptionPdf"), "Prescription PDF");
  assert.equal(humanizeAuditTarget("OwnPrescriptionPrint"), "Prescription print");
  assert.equal(humanizeAuditTarget("PatientClinicalRecord"), "Patient chart");
  assert.equal(humanizeAuditTarget("CustomAuditEvent"), "Custom Audit Event");
});

test("getPersonInitials ignores honorific prefixes for consistent avatar initials", () => {
  assert.equal(getPersonInitials("Dr. Sadia Rahman"), "SR");
  assert.equal(getPersonInitials("Dr. Kawsar Ahmed"), "KA");
  assert.equal(getPersonInitials("Prof. Ayesha Islam"), "AI");
  assert.equal(getPersonInitials("Demo Member"), "DM");
  assert.equal(getPersonInitials(""), "HL");
});

test("formatCleanStrength drops bogus zero-only medicine strengths", () => {
  assert.equal(formatCleanStrength("00mg"), "");
  assert.equal(formatCleanStrength("0 mg"), "");
  assert.equal(formatCleanStrength("500 mg"), "500 mg");
  assert.equal(formatCleanStrength(null), "");
});

test("humanizeModuleTitle formats slug-like course module names cleanly", () => {
  assert.equal(humanizeModuleTitle("week-1"), "Week 1");
  assert.equal(humanizeModuleTitle("module_2"), "Module 2");
  assert.equal(humanizeModuleTitle("Core Foundations"), "Core Foundations");
});

test("patient clinical chart binds Rx Pad appointments to the authenticated doctor and sorts newest first", () => {
  const source = read("src/app/admin/healthcare/patients/[patientId]/page.tsx");
  assert.match(source, /!doctorProfile \|\| item\.doctorId === doctorProfile\.id/);
  assert.match(source, /b\.appointmentDate\.getTime\(\) - a\.appointmentDate\.getTime\(\)/);
});

test("member health records use accurate BP classifier, collapsible log form, and preserve multiline advice", () => {
  const source = read("src/app/dashboard/healthcare/records/page.tsx");
  assert.match(source, /classifyBloodPressure/);
  assert.match(source, /whitespace-pre-line/);
  assert.match(source, /title="Health records"/);
  assert.match(source, /open=\{patient\.vitals\.length === 0\}/);
});

test("member payments exclude cancelled orders, map Shop label, and restrict Receipt to verified paid rows", () => {
  const payments = read("src/app/dashboard/payments/page.tsx");
  assert.match(payments, /cancelledOrderIds/);
  assert.match(payments, /cancelledAppointmentIds/);
  assert.match(payments, /account\.balance\.netPaid > 0 && Boolean\(verifiedReceiptTx\)/);
  assert.match(payments, /formatPaymentReferenceCode/);
  assert.match(payments, /account\.domain === "COMMERCE" \? "Shop"/);
  const orders = read("src/components/commerce/order-list.tsx");
  assert.match(orders, /item\.paymentStatus === "PAID" && item\.status !== "CANCELLED"/);
  assert.match(orders, /Pay now/);
});

test("doctor dashboard surfaces live queue above charts, filters PAGE_VIEW, and explains permission redirects", () => {
  const adminPage = read("src/app/admin/page.tsx");
  assert.match(adminPage, /query\.error === "permission-denied"/);
  assert.match(adminPage, /action: \{ not: "PAGE_VIEW" \}/);
  const queueIdx = adminPage.indexOf("<DoctorTodayQueueCard");
  const earningsIdx = adminPage.indexOf("Doctor earnings and consultation revenue");
  assert.ok(queueIdx > 0 && earningsIdx > queueIdx, "Live queue must appear before analytics");
});

test("public site Pass 2 metadata, filters, emerald primary buttons, and footer hairline are applied", () => {
  const appt = read("src/app/appointment/page.tsx");
  assert.doesNotMatch(appt, /Doctors & Appointment \| Holy Life/);
  const bookingForm = read("src/components/appointments/booking-mode-form.tsx");
  assert.match(bookingForm, /<Video /);
  assert.match(bookingForm, /=== 1 \? "slot" : "slots"/);
  const productDetail = read("src/app/shop/[slug]/page.tsx");
  assert.match(productDetail, /export async function generateMetadata/);
  const courseDetail = read("src/app/courses/[slug]/page.tsx");
  assert.match(courseDetail, /export async function generateMetadata/);
  assert.match(courseDetail, /humanizeModuleTitle/);
  const expertise = read("src/app/our-expertise/page.tsx");
  assert.match(expertise, /AutoFilterForm/);
  const home = read("src/components/home/home-experience.tsx");
  assert.match(home, /dept\._count\.doctors > 0/);
  assert.match(home, /Open My Dashboard/);
  const theme = read("src/app/shadcn-theme.css");
  assert.match(theme, /--primary:\s*#0f766e;/);
  const css = read("src/app/admin/doctor-workspace.css");
  assert.match(css, /\.rx-pad-rail-patient-mini > label:first-child[\s\S]*grid-column:\s*1 \/ -1/);
  const superAdmin = read("src/app/super-admin/page.tsx");
  assert.match(superAdmin, /title="Super Admin Dashboard"/);
  assert.match(superAdmin, /href="\/super-admin\/settings"/);
  assert.match(superAdmin, /href="\/super-admin\/payment-gateways"/);
});
