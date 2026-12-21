import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("createPrescriptionDraft keeps check-in gate by default and enforces RBAC on autoCheckIn", () => {
  const service = read("src/lib/clinical/service.ts");
  assert.match(service, /options\?: \{ autoCheckIn\?: boolean \}/);
  assert.match(service, /A prescription can be created only after patient check-in\./);
  assert.match(
    service,
    /appointment\.status === "CONFIRMED" &&[\s\S]*hasPermission\(user, "healthcare\.appointments\.appointment\.edit"\)/,
  );
  assert.match(
    service,
    /appointment\.status === "PENDING" &&[\s\S]*hasPermission\(user, "healthcare\.appointments\.appointment\.confirm"\)/,
  );
});

test("prescriptions POST route reads autoCheckIn and restricts returnTo to /admin/healthcare/", () => {
  const route = read("src/app/api/admin/healthcare/prescriptions/route.ts");
  assert.match(route, /function safePrescriptionReturnTo\(/);
  assert.match(route, /value\.startsWith\("\/admin\/healthcare\/"\)/);
  assert.match(route, /autoCheckIn/);
  assert.match(route, /createPrescriptionDraft\(session\.user, readPrescriptionForm\(form\), \{\s*autoCheckIn,\s*\}\)/);
});

test("DoctorPrescriptionPad submits only filled medicine rows, autoCheckIn, and returnTo cleanly", () => {
  const pad = read("src/components/telemedicine/DoctorPrescriptionPad.tsx");
  assert.match(pad, /const filledMedRows = useMemo\([\s\S]*row\.medicineName\.trim\(\)\.length >= 2/);
  assert.match(pad, /name="autoCheckIn"/);
  assert.match(pad, /name="returnTo"/);
  assert.match(pad, /\{filledMedRows\.map\(\(row\) => \(/);
  assert.doesNotMatch(pad, /lucide-react|motion\/react|sonner|qrcode\.react|pharmacyApi|@\/types\/schema/);
});

test("patient clinical chart and prescription library include CONFIRMED and PENDING unprescribed visits for pad saving", () => {
  const patientPage = read("src/app/admin/healthcare/patients/[patientId]/page.tsx");
  const libraryPage = read("src/app/admin/healthcare/prescriptions/library/page.tsx");

  assert.match(patientPage, /!\["CANCELLED", "NO_SHOW"\]\.includes\(item\.status\)/);
  assert.match(patientPage, /status: item\.status/);
  assert.match(patientPage, /returnTo=\{padReturnTo\}/);

  assert.match(libraryPage, /"CHECKED_IN", "IN_CONSULTATION", "COMPLETED", "CONFIRMED", "PENDING"/);
  assert.match(libraryPage, /status: item\.status/);
  assert.match(libraryPage, /returnTo=\{padReturnTo\}/);
});
