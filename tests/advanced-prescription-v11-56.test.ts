import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

function read(path: string): string {
  return fs.readFileSync(path, "utf8");
}

test("V11.56 adds a managed medicine database and reusable prescription templates additively", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260911170000_v11_56_advanced_prescription_system/migration.sql");

  assert.match(schema, /model MedicineCatalog \{[\s\S]*name\s+String[\s\S]*genericName\s+String\?[\s\S]*strength\s+String\?[\s\S]*isActive\s+Boolean/);
  assert.match(schema, /model PrescriptionMedicineTemplate \{[\s\S]*dose\s+String[\s\S]*frequency\s+String[\s\S]*duration\s+String/);
  assert.match(schema, /model PrescriptionAdviceTemplate \{[\s\S]*kind\s+PrescriptionAdviceTemplateKind[\s\S]*content\s+String/);
  assert.match(schema, /model PrescriptionInvestigationTemplate \{[\s\S]*content\s+String/);
  assert.match(migration, /CREATE TABLE "MedicineCatalog"/);
  assert.match(migration, /CREATE TABLE "PrescriptionMedicineTemplate"/);
  assert.match(migration, /CREATE TABLE "PrescriptionAdviceTemplate"/);
  assert.match(migration, /CREATE TABLE "PrescriptionInvestigationTemplate"/);
  assert.doesNotMatch(migration, /DROP TABLE|DROP COLUMN|TRUNCATE|DELETE FROM/i);
});

test("V11.56 prescription library is RBAC-protected, same-origin protected and audited", () => {
  const padPage = read("src/app/admin/healthcare/prescriptions/library/page.tsx");
  const page = read("src/app/admin/healthcare/prescriptions/library/manage/page.tsx");
  const route = read("src/app/api/admin/healthcare/prescriptions/library/route.ts");
  const validation = read("src/lib/clinical/validation.ts");

  assert.match(padPage, /healthcare\.prescriptions\.prescription\.edit/);
  assert.match(page, /healthcare\.prescriptions\.prescription\.edit/);
  assert.match(page, /Medicine database/);
  assert.match(page, /Common medicine template/);
  assert.match(page, /Advice template/);
  assert.match(page, /Investigation template/);
  assert.match(route, /assertSameOrigin\(request\)/);
  assert.match(route, /healthcare\.prescriptions\.prescription\.edit/);
  assert.match(route, /writeAuditLog/);
  assert.match(route, /input.action === "update"/);
  assert.match(page, /value="update"/);
  assert.match(page, /Deactivate/);
  assert.match(validation, /readPrescriptionLibraryMutation/);
  assert.match(validation, /entity: "medicine"/);
  assert.match(validation, /entity: "medicine-template"/);
  assert.match(validation, /entity: "advice-template"/);
  assert.match(validation, /entity: "investigation-template"/);
});

test("V11.56 prescription editor consumes medicine, medicine-template, advice and investigation libraries", () => {
  const form = read("src/components/clinical/prescription-form.tsx");
  const create = read("src/app/admin/healthcare/prescriptions/create/page.tsx");
  const detail = read("src/app/admin/healthcare/prescriptions/[prescriptionId]/page.tsx");

  assert.match(form, /Medicine database/);
  assert.match(form, /prescription-medicine-catalog/);
  assert.match(form, /Search or enter medicine name/);
  assert.match(form, /Common medicine template/);
  assert.match(form, /General advice template/);
  assert.match(form, /Lifestyle advice template/);
  assert.match(form, /Diet advice template/);
  assert.match(form, /Exercise advice template/);
  assert.match(form, /Investigation template/);
  assert.match(form, /applyMedicineCatalog/);
  assert.match(form, /addMedicineTemplate/);
  assert.match(create, /loadPrescriptionFormLibrary/);
  assert.match(create, /library=\{library\}/);
  assert.match(detail, /library=\{library\}/);
});

test("V11.56 repeat prescription creates a separate draft for a new eligible visit and preserves signed source history", () => {
  const service = read("src/lib/clinical/service.ts");
  const route = read("src/app/api/admin/healthcare/prescriptions/[prescriptionId]/repeat/route.ts");
  const detail = read("src/app/admin/healthcare/prescriptions/[prescriptionId]/page.tsx");

  assert.match(service, /repeatPrescriptionDraft/);
  assert.match(service, /source\.status !== "SIGNED"/);
  assert.match(service, /patientId: source\.patientId/);
  assert.match(service, /appointmentDate: \{ gte: source\.appointment\.appointmentDate \}/);
  assert.match(service, /destination\.prescriptions\.length > 0/);
  assert.match(service, /items: \{[\s\S]*create: source\.items\.map/);
  assert.doesNotMatch(service.match(/repeatPrescriptionDraft[\s\S]*?export async function voidPrescription/)?.[0] ?? "", /supersedes:/);
  assert.match(route, /assertSameOrigin\(request\)/);
  assert.match(route, /healthcare\.prescriptions\.prescription\.create/);
  assert.match(route, /repeatFromPrescriptionId/);
  assert.match(detail, /Repeat prescription/);
  assert.match(detail, /Create repeat draft/);
});

test("V11.56 provides explicit side-by-side prescription history comparison within the patient's data scope", () => {
  const compare = read("src/app/admin/healthcare/prescriptions/compare/page.tsx");
  const index = `${read("src/app/admin/healthcare/prescriptions/page.tsx")}\n${read("src/components/clinical/prescriptions-workspace.tsx")}`;
  const detail = read("src/app/admin/healthcare/prescriptions/[prescriptionId]/page.tsx");

  assert.match(compare, /requirePermission\("healthcare\.prescriptions\.prescription\.view"/);
  assert.match(compare, /prescriptionAccessWhere\(session\.user\)/);
  assert.match(compare, /patientId: left\.patientId/);
  assert.match(compare, /Compare prescription history/);
  assert.match(compare, /PrescriptionColumn prescription=\{left\}/);
  assert.match(compare, /PrescriptionColumn prescription=\{right\}/);
  assert.match(compare, /Regimens added\/changed/);
  assert.match(index, /Compare history/);
  assert.match(detail, /Compare history/);
});

test("V11.56 keeps immutable revision semantics separate from repeat-prescription semantics", () => {
  const service = read("src/lib/clinical/service.ts");
  const detail = read("src/app/admin/healthcare/prescriptions/[prescriptionId]/page.tsx");

  assert.match(service, /createPrescriptionRevision/);
  assert.match(service, /supersedes: \{ connect: \{ id: current\.id \} \}/);
  assert.match(service, /repeatPrescriptionDraft/);
  assert.match(detail, /correction must be created as a new revision/i);
  assert.match(detail, /Repeat prescription creates a separate new draft/i);
});
