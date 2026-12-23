import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("rebuilt Appointment, Patient, and Prescription workspaces use pure Tailwind + shadcn without legacy global CSS classes", () => {
  const workspaces = [
    "src/components/clinical/appointments-workspace.tsx",
    "src/components/clinical/patients-workspace.tsx",
    "src/components/clinical/prescriptions-workspace.tsx",
  ];
  const pages = [
    "src/components/appointments/admin-appointment-list.tsx",
    "src/app/admin/healthcare/patients/page.tsx",
    "src/app/admin/healthcare/prescriptions/page.tsx",
  ];

  for (const file of [...workspaces, ...pages]) {
    const src = read(file);
    assert.doesNotMatch(src, /doctor-workspace-page/, `${file} must not use legacy doctor-workspace-page`);
    assert.doesNotMatch(src, /data-table-wrap/, `${file} must not use legacy data-table-wrap`);
    assert.doesNotMatch(src, /className="data-table"/, `${file} must not use legacy data-table`);
    assert.doesNotMatch(src, /className="filter-panel"/, `${file} must not use legacy filter-panel`);
    assert.doesNotMatch(src, /ManagementModeTabs/, `${file} must not use legacy ManagementModeTabs`);
  }
});

test("Appointment management delivers real-time alerts, payment status, patient requirement, history dialog, online confirm modal, and Write Rx action", () => {
  const src = read("src/components/clinical/appointments-workspace.tsx");
  assert.match(src, /holylife:notifications/);
  assert.match(src, /data-realtime-appointment-alert="true"/);
  assert.match(src, /router\.refresh\(\)/);
  assert.match(src, /Review history/);
  assert.match(src, /Confirm online/);
  assert.match(src, /\/consultation\//);
  assert.match(src, /Patient requirement/);
  assert.match(src, /Payment review/);
  assert.match(src, /Write Rx/);
  assert.match(src, /<Dialog/);
  assert.match(src, /<Table>/);
  assert.match(src, /!text-white/);

  const panelShell = read("src/components/layout/panel-shell.tsx");
  assert.match(panelShell, /pathname === "\/admin\/healthcare\/appointments\/all"/);
  assert.match(panelShell, /pathname === "\/admin\/healthcare\/appointments\/pending"/);
});

test("Prescription create/update/sign APIs and pad support 1-click Save & Publish to Patient Dashboard with live refresh", () => {
  const createApi = read("src/app/api/admin/healthcare/prescriptions/route.ts");
  const updateApi = read("src/app/api/admin/healthcare/prescriptions/[prescriptionId]/route.ts");
  const signApi = read("src/app/api/admin/healthcare/prescriptions/[prescriptionId]/sign/route.ts");
  const pad = read("src/components/telemedicine/DoctorPrescriptionPad.tsx");
  const rxRefresh = read("src/components/clinical/patient-rx-live-refresh.tsx");
  const patientRxPage = read("src/app/dashboard/healthcare/prescriptions/page.tsx");

  for (const api of [createApi, updateApi]) {
    assert.match(api, /publishToPatient/);
    assert.match(api, /signPrescription/);
    assert.match(api, /createDashboardNotification/);
    assert.match(api, /revalidatePath\("\/dashboard\/healthcare\/prescriptions"\)/);
  }
  assert.match(signApi, /safeReturnTo/);
  assert.match(signApi, /revalidatePath\("\/dashboard\/healthcare\/prescriptions"\)/);

  assert.match(pad, /name="publishToPatient"/);
  assert.match(pad, /Save &amp; Publish to Patient|Save & Publish to Patient/);
  assert.match(pad, /Save Draft/);

  assert.match(rxRefresh, /holylife:notifications/);
  assert.match(patientRxPage, /<PatientRxLiveRefresh/);
  assert.match(patientRxPage, /Download PDF/);
});
