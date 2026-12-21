import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("patient photo helper stores patient images privately without schema migration", () => {
  const helper = read("src/lib/clinical/patient-photo.ts");
  assert.match(helper, /PATIENT_PHOTO_MAX_BYTES\s*=\s*2\s*\*\s*1024\s*\*\s*1024/);
  assert.match(helper, /db\.storedMediaAsset\.findMany/);
  assert.match(helper, /isPublic:\s*false/);
  assert.match(helper, /export async function loadPatientPhotoVersions/);
  assert.match(helper, /export async function savePatientPhoto/);
  assert.match(helper, /export async function deletePatientPhoto/);
});

test("patient photo API route enforces authentication, RBAC scope, and safe headers", () => {
  const route = read("src/app/api/admin/healthcare/patients/[patientId]/photo/route.ts");
  assert.match(route, /getCurrentSession\(\)/);
  assert.match(route, /hasPermission\(session\.user,\s*"healthcare\.patients\.patient\.view"\)/);
  assert.match(route, /clinicalPatientAccessWhere\(session\.user,\s*"healthcare\.patients\.patient\.view"\)/);
  assert.match(route, /"X-Content-Type-Options":\s*"nosniff"/);
  assert.match(route, /"Cache-Control":\s*"private, max-age=300"/);
  assert.match(route, /assertSameOrigin\(request\)/);
  assert.match(route, /writeAuditLog/);
});

test("patient directory renders PatientAvatar and enriched clinical metadata while preserving Open actions", () => {
  const list = read("src/app/admin/healthcare/patients/page.tsx");
  const workspace = read("src/components/clinical/patients-workspace.tsx");
  assert.match(workspace, /<PatientAvatar/);
  assert.match(list, /loadPatientPhotoVersions/);
  assert.match(workspace, /<TableHead className="text-right">Action<\/TableHead>/);
  assert.match(workspace, /Last clinical visit/);
  assert.match(workspace, /No attended visit yet/);
  assert.match(list, /prescriptions:\s*true/);
  assert.match(workspace, /<Table>/);
});

test("patient detail page displays PatientAvatar and supports multipart patient photo uploads", () => {
  const detail = read("src/app/admin/healthcare/patients/[patientId]/page.tsx");
  const updateRoute = read("src/app/api/admin/healthcare/patients/[patientId]/route.ts");
  assert.match(detail, /<PatientAvatar/);
  assert.match(detail, /encType="multipart\/form-data"/);
  assert.match(detail, /name="patientPhoto"/);
  assert.match(detail, /name="removePatientPhoto"/);
  assert.match(updateRoute, /readPatientPhotoSelection/);
  assert.match(updateRoute, /savePatientPhoto/);
  assert.match(updateRoute, /deletePatientPhoto/);
});

test("patient detail prescriptions section renders upgraded 2-column cards with linked visit metadata", () => {
  const queries = read("src/lib/clinical/queries.ts");
  const detail = read("src/app/admin/healthcare/patients/[patientId]/page.tsx");
  const css = read("src/app/admin/doctor-workspace.css");

  assert.match(queries, /appointment:\s*\{\s*select:\s*\{\s*code:\s*true,\s*appointmentDate:\s*true\s*\}\s*\}/);
  assert.match(detail, /patient-rx-grid/);
  assert.match(detail, /patient-rx-code-pill/);
  assert.match(detail, /patient-rx-version-pill/);
  assert.match(detail, /patient-rx-med-chips/);
  assert.match(detail, /Compare history/);
  assert.match(detail, /Open prescription/);
  assert.match(detail, /patient-vital-metric-grid/);
  assert.match(css, /\.patient-rx-grid/);
  assert.match(css, /\.clinical-prescription-card\.is-signed/);
  assert.match(css, /\.clinical-prescription-card\.is-draft/);
});
