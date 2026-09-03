import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

const patientList = read("src/app/admin/healthcare/patients/page.tsx");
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
  assert.match(patientList, /Last clinical visit/);
  assert.match(patientList, /No attended visit yet/);
  assert.match(clinicalRecords, /appointments: \{ where: clinicalVisitWhere \}/);
  assert.match(clinicalRecords, /Clinical visits/);
  assert.doesNotMatch(clinicalRecords, /<th>Visits<\/th>/);
});

test("patient and clinical-record searches update automatically without Search or Reset buttons", () => {
  assert.match(patientList, /PatientDirectorySearch[^>]*initialQuery=\{q\}/);
  assert.match(clinicalRecords, /PatientDirectorySearch initialQuery=\{query\}/);
  assert.match(patientSearch, /router\.replace/);
  assert.match(patientSearch, /setTimeout\(\(\)\s*=>\s*navigate\(\{\s*query\s*\}\),\s*320\)/);
  assert.match(patientSearch, /Clear filters/);
  assert.doesNotMatch(patientList, />Search<\/button>|>Reset<\/Link>/);
  assert.doesNotMatch(clinicalRecords, />Search<\/button>|>Reset<\/Link>/);
});

test("patient detail distinguishes appointment history from attended clinical visits", () => {
  assert.match(patientDetail, /Appointment & clinical timeline/);
  assert.match(patientDetail, /<th>Appointment<\/th>/);
  assert.match(patientDetail, /Not an attended clinical visit/);
  assert.doesNotMatch(patientDetail, /title="Visit timeline"/);
});

test("vitals linkage clearly supports general observations and only attended appointments", () => {
  assert.match(patientDetail, /Unlinked measurement \(general record\)/);
  assert.match(patientDetail, /No attended appointment available/);
  assert.match(patientDetail, /isClinicalVisitStatus\(appointment\.status\)/);
  assert.match(clinicalService, /Vitals can be linked only after patient check-in/);
  assert.match(clinicalService, /Use an unlinked measurement for a general observation/);
});


test("patient management lists expose explicit Open actions for discoverable row navigation", () => {
  assert.match(patientList, /<th>Action<\/th>/);
  assert.match(patientList, /className="ui-button ui-button-secondary"[\s\S]*href=\{`\/admin\/healthcare\/patients\/\$\{patient\.id\}`\}[\s\S]*Open/);

  assert.match(visitHistory, /<th>Action<\/th>/);
  assert.match(visitHistory, /className="ui-button ui-button-secondary"[\s\S]*href=\{`\/admin\/healthcare\/appointments\/\$\{visit\.id\}`\}[\s\S]*Open/);

  assert.match(clinicalRecords, /<th>Action<\/th>/);
  assert.match(clinicalRecords, /className="ui-button ui-button-secondary"[\s\S]*href=\{`\/admin\/healthcare\/patients\/\$\{patient\.id\}`\}[\s\S]*Open/);
});
