import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

test("V11.35.7 keeps Appointment management focused on operational queues", () => {
  const navigation = read("src/config/navigation.ts");
  const pending = read("src/app/admin/healthcare/appointments/pending/page.tsx");

  assert.match(navigation, /id: "admin-appointments"[\s\S]*label: "All appointments"[\s\S]*label: "Pending requests"/);
  assert.doesNotMatch(navigation, /id: "admin-appointment-schedule"/);

  assert.match(navigation, /id: "admin-doctor-schedules"[\s\S]*href: "\/admin\/healthcare\/schedules"/);
  assert.match(pending, /preset="pending"/);
  assert.match(read("src/components/clinical/appointments-workspace.tsx"), /preset !== "pending" && permissions\.canCreateAppointment/);
});

test("V11.35.7 adds explicit Open actions to all Patient management directories", () => {
  const patientList = `${read("src/app/admin/healthcare/patients/page.tsx")}\n${read("src/components/clinical/patients-workspace.tsx")}`;
  const visitHistory = read("src/app/admin/healthcare/patients/history/page.tsx");
  const healthRecords = read("src/app/admin/healthcare/patients/records/page.tsx");

  assert.match(patientList, /<TableHead className="text-right">Action<\/TableHead>/);
  assert.match(patientList, />\s*Open\s*<\/Link>/);
  for (const source of [visitHistory, healthRecords]) {
    assert.match(source, /<(?:th|TableHead)>Action<\/(?:th|TableHead)>/);
    assert.match(source, />\s*Open\s*<\/Link>/);
  }

  assert.match(patientList, /href=\{`\/admin\/healthcare\/patients\/\$\{patient\.id\}`\}/);
  assert.match(visitHistory, /href=\{`\/admin\/healthcare\/appointments\/\$\{visit\.id\}`\}/);
  assert.match(healthRecords, /href=\{`\/admin\/healthcare\/patients\/\$\{patient\.id\}`\}/);
});

test("V11.35.7 preserves permission-aware patient detail access", () => {
  const patientList = `${read("src/app/admin/healthcare/patients/page.tsx")}\n${read("src/components/clinical/patients-workspace.tsx")}`;

  assert.match(patientList, /const canViewClinical = hasPermission/);
  assert.match(patientList, /\{canViewClinical \? \(/);
  assert.match(patientList, /aria-label=\{`Open \$\{patient\.name\}`\}/);
});
