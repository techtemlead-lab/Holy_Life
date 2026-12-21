import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("deletePrescriptionDraft restricts deletion to scoped DRAFT prescriptions and is audited", () => {
  const service = read("src/lib/clinical/service.ts");
  const route = read("src/app/api/admin/healthcare/prescriptions/[prescriptionId]/delete/route.ts");

  assert.match(service, /export async function deletePrescriptionDraft\(/);
  assert.match(service, /prescription\.status !== "DRAFT"/);
  assert.match(service, /Only draft prescriptions can be deleted\. Void signed prescriptions instead\./);
  assert.match(service, /tx\.prescription\.delete\(/);

  assert.match(route, /assertSameOrigin\(request\)/);
  assert.match(route, /healthcare\.prescriptions\.prescription\.edit/);
  assert.match(route, /deletePrescriptionDraft\(session\.user, prescriptionId\)/);
  assert.match(route, /action: "DELETE"/);
});

test("prescription detail and create pages both open directly in Bangladeshi A4 Pad View", () => {
  const detail = read("src/app/admin/healthcare/prescriptions/[prescriptionId]/page.tsx");
  const create = read("src/app/admin/healthcare/prescriptions/create/page.tsx");
  const pad = read("src/components/telemedicine/DoctorPrescriptionPad.tsx");
  const delBtn = read("src/components/telemedicine/PrescriptionDraftDeleteButton.tsx");

  assert.match(detail, /<DoctorPrescriptionPad/);
  assert.match(detail, /mode=\{canEdit \? "edit" : "view"\}/);
  assert.match(detail, /submitLabel="Save Draft Changes"/);
  assert.match(detail, /PrescriptionDraftDeleteButton/);
  assert.match(pad, /Save & Publish to Patient/);
  assert.match(detail, /Create revision/);
  assert.match(detail, /className="rx-record-drawer no-print"/);

  assert.match(create, /<DoctorPrescriptionPad/);
  assert.match(create, /mode="create"/);
  assert.match(create, /loadPrescriptionFormLibrary\(\)/);

  assert.match(pad, /export function parseClinicalNotesVitals\(/);
  assert.match(pad, /form=\{formId\}/);
  assert.match(pad, /className="rx-pad-locked-visit"/);
  assert.match(delBtn, /\/delete`/);
  assert.doesNotMatch(delBtn, /lucide-react|motion\/react|sonner|qrcode\.react|pharmacyApi|@\/types\/schema/);
});
