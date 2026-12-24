import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

const patientList = read("src/app/admin/healthcare/patients/page.tsx");
const patientWorkspace = read("src/components/clinical/patients-workspace.tsx");
const visitHistory = read("src/app/admin/healthcare/patients/history/page.tsx");
const clinicalRecords = read("src/app/admin/healthcare/patients/records/page.tsx");
const patientDetail = read("src/app/admin/healthcare/patients/[patientId]/page.tsx");
const patientSearch = read("src/components/clinical/patient-directory-search.tsx");
const clinicalService = read("src/lib/clinical/service.ts");
const visitRules = read("src/lib/clinical/visits.ts");

test("clinical visit semantics exclude booking-only outcomes while preserving clinical artifacts", () => {
  assert.match(visitRules, /CHECKED_IN/);
  assert.match(visitRules, /IN_CONSULTATION/);
  assert.match(visitRules, /COMPLETED/);
  assert.doesNotMatch(visitRules, /PENDING|CONFIRMED|CANCELLED|NO_SHOW/);
  assert.match(visitRules, /clinicalEncounter:\s*\{ isNot: null \}/);
  assert.match(visitRules, /vitals:\s*\{ some: \{\} \}/);
  assert.match(visitRules, /prescriptions:\s*\{ some:/);
  assert.match(visitHistory, /AND: \[clinicalAppointmentAccessWhere\(session\.user\), clinicalVisitWhere\]/);
  assert.match(visitHistory, /No attended clinical visits yet/);
});

test("patient directories count and label attended clinical visits instead of every appointment", () => {
  assert.match(patientList, /where: clinicalVisitWhere/);
  assert.match(patientWorkspace, /Last clinical visit/);
  assert.match(patientWorkspace, /No attended visit yet/);
  assert.match(clinicalRecords, /appointments: \{ where: clinicalVisitWhere \}/);
  assert.match(clinicalRecords, /Clinical visits/);
  assert.doesNotMatch(clinicalRecords, /<th>Visits<\/th>/);
});

test("patient and clinical-record searches update automatically without Search or Reset buttons", () => {
  assert.match(patientList, /<PatientsWorkspace/);
  assert.match(patientWorkspace, /router\.replace/);
  assert.match(patientWorkspace, /320/);
  assert.match(patientWorkspace, /Clear filters/);
  assert.match(clinicalRecords, /PatientDirectorySearch initialQuery=\{query\}/);
  assert.match(patientSearch, /router\.replace/);
  assert.match(patientSearch, /setTimeout\(\(\)\s*=>\s*navigate\(\{\s*query\s*\}\),\s*320\)/);
  assert.match(patientSearch, /Clear filters/);
  assert.doesNotMatch(patientWorkspace, />Search<\/button>|>Reset<\/Link>/);
  assert.doesNotMatch(clinicalRecords, />Search<\/button>|>Reset<\/Link>/);
});

test("patient detail distinguishes attended clinical visits from unlinked prescription writing", () => {
  assert.match(patientDetail, /isClinicalVisitStatus\(appointment\.status\)/);
  assert.match(patientDetail, /item\.prescriptions\.length === 0/);
  assert.match(patientDetail, /<DoctorPrescriptionPad/);
  assert.doesNotMatch(patientDetail, /title="Visit timeline"/);
});

test("clinical visit service enforces check-in gate before linking vitals", () => {
  assert.match(clinicalService, /Vitals can be linked only after patient check-in/);
  assert.match(clinicalService, /Use an unlinked measurement for a general observation/);
});


test("patient management lists expose explicit Open actions for discoverable row navigation", () => {
  assert.match(patientWorkspace, /<TableHead className="text-right">Action<\/TableHead>/);
  assert.match(patientWorkspace, /href=\{`\/admin\/healthcare\/patients\/\$\{patient\.id\}`\}[\s\S]*Open/);

  assert.match(visitHistory, /<(?:th|TableHead)>Action<\/(?:th|TableHead)>/);
  assert.match(visitHistory, /className="ui-button ui-button-secondary"[\s\S]*href=\{`\/admin\/healthcare\/appointments\/\$\{visit\.id\}`\}[\s\S]*Open/);

  assert.match(clinicalRecords, /<(?:th|TableHead)>Action<\/(?:th|TableHead)>/);
  assert.match(clinicalRecords, /className="ui-button ui-button-secondary"[\s\S]*href=\{`\/admin\/healthcare\/patients\/\$\{patient\.id\}`\}[\s\S]*Open/);
});
