import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.29.1 keeps patient filters Prisma-typed without losing appointment include inference", () => {
  const source = read("src/app/admin/healthcare/patients/page.tsx");
  assert.match(source, /import type \{ PatientStatus, Prisma \}/);
  assert.match(source, /const status: PatientStatus \| undefined/);
  assert.match(source, /const patientFilters: Prisma\.PatientProfileWhereInput\[\]/);
  assert.match(source, /patientFilters\.push\(\{/);
  assert.match(source, /const patientWhere: Prisma\.PatientProfileWhereInput/);
  assert.match(source, /AND: patientFilters/);
  assert.match(source, /where: patientWhere/);
  assert.match(source, /appointments:\s*\{/);
  assert.match(source, /_count:\s*\{/);
});

test("V11.29.1 keeps PatientDirectorySearch compatible with legacy query-only callers", () => {
  const source = read("src/components/clinical/patient-directory-search.tsx");
  assert.match(source, /initialStatus=""/);
  assert.match(source, /initialAccount=""/);
  assert.match(source, /initialStatus\?:string/);
  assert.match(source, /initialAccount\?:string/);
});

test("V11.29.1 does not import a nonexistent SupportTicketCategory generated enum", () => {
  const source = read("src/app/admin/messages/support/page.tsx");
  assert.doesNotMatch(source, /SupportTicketCategory/);
  assert.match(source, /const CATEGORIES = \["GENERAL", "ACCOUNT", "APPOINTMENT", "ORDER", "COURSE", "PAYMENT"\] as const/);
  assert.match(source, /category \? \{ category \} : \{\}/);
});
