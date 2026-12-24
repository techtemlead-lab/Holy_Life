import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("doctor create and edit form exposes login registration section 04 after biography and photo", () => {
  const form = read("src/components/appointments/doctor-form.tsx");
  const sec03 = form.indexOf('doctor-form-section-number">03');
  const sec04 = form.indexOf('doctor-form-section-number">04');
  assert.ok(sec03 >= 0, "section 03 must exist");
  assert.ok(sec04 > sec03, "section 04 must follow section 03");
  assert.match(form, /<DoctorAccountFields/);
  assert.match(form, /Doctor login &amp; portal access/);

  const accountFields = read("src/components/appointments/doctor-account-fields.tsx");
  for (const name of [
    'name="accountMode"',
    'name="loginEmail"',
    'name="loginPassword"',
    'name="linkUserId"',
    'name="resetPassword"',
  ]) {
    assert.ok(accountFields.includes(name), `DoctorAccountFields must include ${name}`);
  }
  assert.match(accountFields, /\/admin-login/);
  assert.match(accountFields, /Create login account/);
  assert.match(accountFields, /Link existing user/);
  assert.match(accountFields, /Generate/);
});

test("doctor account helper enforces DOCTOR ASSIGNED role, blocks super admins, and hashes passwords", () => {
  const helper = read("src/lib/appointments/doctor-account.ts");
  assert.match(helper, /hashPassword\(plan\.password\)/);
  assert.match(helper, /code: "DOCTOR", status: "ACTIVE"/);
  assert.match(helper, /dataScope: "ASSIGNED"/);
  assert.match(helper, /target\.isSuperAdmin/);
  assert.match(helper, /target\.doctorProfile/);
  assert.match(helper, /session\.updateMany/);
  assert.match(helper, /sessionVersion: \{ increment: 1 \}/);
  assert.match(helper, /tx\.user\.findUnique\(\{\s*where: \{ phone: context\.doctorPhone \}/);
});

test("doctor create and update APIs link userId atomically inside Prisma transactions with audit metadata", () => {
  const createApi = read("src/app/api/admin/healthcare/doctors/route.ts");
  const updateApi = read("src/app/api/admin/healthcare/doctors/[doctorId]/route.ts");

  for (const src of [createApi, updateApi]) {
    assert.match(src, /resolveDoctorAccountPlan/);
    assert.match(src, /applyDoctorAccountInTransaction/);
    assert.match(src, /accountAction: accountResult\.action/);
    assert.match(src, /linkedUserId:/);
  }
  assert.match(createApi, /userId: accountResult\.userId/);
  assert.match(updateApi, /userId: result\.userId \?\? existing\.userId/);
});

test("doctor create page suggests next DOC code and provides unlinked active users for optional linking", () => {
  const createPage = read("src/app/admin/healthcare/doctors/create/page.tsx");
  assert.match(createPage, /suggestNextDoctorCode/);
  assert.match(createPage, /isSuperAdmin: false/);
  assert.match(createPage, /doctorProfile: null/);
  assert.match(createPage, /suggestedCode=\{suggestedCode\}/);
  assert.match(createPage, /linkableUsers=\{linkableUsers\}/);

  const detailPage = read("src/app/admin/healthcare/doctors/[doctorId]/page.tsx");
  assert.match(detailPage, /linkedUser=\{doctor\.user\}/);
  assert.match(detailPage, /Login account/);
});
