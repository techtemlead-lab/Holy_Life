import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  demoLoginHintsEnabled,
  getDemoLoginCredentials,
  type DemoLoginEnv,
} from "../src/lib/auth/demo-credentials";
import { hidesMemberWorkspace, isDoctorOnlyUser, isDoctorUser } from "../src/lib/auth/roles";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("demoLoginHintsEnabled fails closed unless DEMO_LOGIN_HINTS=true", () => {
  assert.equal(demoLoginHintsEnabled({}), false);
  assert.equal(demoLoginHintsEnabled({ DEMO_LOGIN_HINTS: "false" }), false);
  assert.equal(demoLoginHintsEnabled({ DEMO_LOGIN_HINTS: "1" }), false);
  assert.equal(demoLoginHintsEnabled({ DEMO_LOGIN_HINTS: "true" }), true);
  assert.equal(demoLoginHintsEnabled({ DEMO_LOGIN_HINTS: " TRUE " }), true);
});

test("getDemoLoginCredentials returns empty when hints are disabled and scoped credentials when enabled", () => {
  const baseEnv: DemoLoginEnv = {
    INITIAL_MEMBER_EMAIL: "member@example.com",
    INITIAL_MEMBER_PASSWORD: "example-member-password",
    INITIAL_DOCTOR_EMAIL: "doctor@example.com",
    INITIAL_DOCTOR_PASSWORD: "example-doctor-password",
    INITIAL_SUPER_ADMIN_EMAIL: "owner@example.com",
    INITIAL_SUPER_ADMIN_PASSWORD: "example-owner-password",
  };

  assert.deepEqual(getDemoLoginCredentials("member", baseEnv), []);
  assert.deepEqual(getDemoLoginCredentials("admin", baseEnv), []);
  assert.deepEqual(getDemoLoginCredentials("super-admin", baseEnv), []);

  const enabledEnv: DemoLoginEnv = { ...baseEnv, DEMO_LOGIN_HINTS: "true" };

  const member = getDemoLoginCredentials("member", enabledEnv);
  assert.equal(member.length, 1);
  assert.equal(member[0].identifier, "member@example.com");
  assert.equal(member[0].inputName, "identifier");

  const admin = getDemoLoginCredentials("admin", enabledEnv);
  assert.equal(admin.length, 1);
  assert.equal(admin[0].roleLabel, "Doctor");
  assert.equal(admin[0].identifier, "doctor@example.com");
  assert.equal(admin[0].inputName, "identifier");

  const superAdmin = getDemoLoginCredentials("super-admin", enabledEnv);
  assert.equal(superAdmin.length, 1);
  assert.equal(superAdmin[0].identifier, "owner@example.com");
  assert.equal(superAdmin[0].inputName, "email");
});

test("production compose and production env template never enable DEMO_LOGIN_HINTS", () => {
  const prodCompose = read("compose.production.yml");
  const prodEnv = read(".env.production.example");

  assert.match(prodCompose, /DEMO_LOGIN_HINTS:\s*\$\{DEMO_LOGIN_HINTS:-false\}/);
  assert.doesNotMatch(prodCompose, /DEMO_LOGIN_HINTS:\s*["']?true["']?/i);
  assert.doesNotMatch(prodEnv, /DEMO_LOGIN_HINTS=true/i);
  assert.match(prodEnv, /DEMO_LOGIN_HINTS=false/);
});

test("login and admin-login pages wire DemoLoginPanel for member, admin, and super-admin surfaces", () => {
  const loginSource = read("src/app/login/page.tsx");
  assert.match(loginSource, /getDemoLoginCredentials\("member"\)/);
  assert.match(loginSource, /<DemoLoginPanel\b/);

  const adminLoginSource = read("src/app/admin-login/page.tsx");
  assert.match(adminLoginSource, /getDemoLoginCredentials\("admin"\)/);
  assert.match(adminLoginSource, /getDemoLoginCredentials\("super-admin"\)/);
  assert.match(adminLoginSource, /<DemoLoginPanel\b/);

  const form = read("src/components/auth/auth-redirect-form.tsx");
  assert.doesNotMatch(form, /fetch\(/);
  assert.doesNotMatch(form, /onSubmit=/);
  assert.doesNotMatch(form, /useRouter/);
});

test("seed script provisions DOCTOR role and DOC-0004 doctor profile when INITIAL_DOCTOR_EMAIL is configured", () => {
  const seed = read("prisma/seed.ts");
  assert.match(seed, /where:\s*\{\s*code:\s*"DOCTOR"\s*\}/);
  assert.match(seed, /INITIAL_DOCTOR_EMAIL/);
  assert.match(seed, /INITIAL_DOCTOR_PASSWORD/);
  assert.match(seed, /dataScope:\s*"ASSIGNED"/);
  assert.match(seed, /code:\s*"DOC-0004"/);
});

test("isDoctorOnlyUser detects DOCTOR-only sessions, isDoctorUser detects any non-owner doctor, and layouts hide Member account / Admin workspace for doctors", () => {
  assert.equal(isDoctorOnlyUser({ isSuperAdmin: false, roles: [{ code: "DOCTOR" }] }), true);
  assert.equal(isDoctorOnlyUser({ isSuperAdmin: true, roles: [{ code: "DOCTOR" }] }), false);
  assert.equal(isDoctorOnlyUser({ isSuperAdmin: false, roles: [] }), false);
  assert.equal(isDoctorOnlyUser({ isSuperAdmin: false, roles: [{ code: "MEMBER" }] }), false);
  assert.equal(
    isDoctorOnlyUser({ isSuperAdmin: false, roles: [{ code: "DOCTOR" }, { code: "MEMBER" }] }),
    false,
  );
  assert.equal(
    isDoctorOnlyUser({ isSuperAdmin: false, roles: [{ code: "DOCTOR_MANAGER" }] }),
    false,
  );

  assert.equal(isDoctorUser({ isSuperAdmin: false, roles: [{ code: "DOCTOR" }] }), true);
  assert.equal(
    isDoctorUser({ isSuperAdmin: false, roles: [{ code: "DOCTOR" }, { code: "COURSE_MANAGER" }] }),
    true,
  );
  assert.equal(
    isDoctorUser({ isSuperAdmin: false, roles: [{ code: "DOCTOR" }, { code: "BLOG_MANAGER" }] }),
    true,
  );
  assert.equal(
    isDoctorUser({ isSuperAdmin: false, roles: [{ code: "DOCTOR" }, { code: "MEMBER" }] }),
    true,
  );
  assert.equal(isDoctorUser({ isSuperAdmin: true, roles: [{ code: "DOCTOR" }] }), false);
  assert.equal(isDoctorUser({ isSuperAdmin: false, roles: [{ code: "MASTER_ADMIN" }] }), false);
  assert.equal(
    isDoctorUser({ isSuperAdmin: false, roles: [{ code: "DOCTOR" }, { code: "MASTER_ADMIN" }] }),
    false,
  );
  assert.equal(
    isDoctorUser({ isSuperAdmin: false, roles: [{ code: "DOCTOR" }, { code: "CUSTOM_ADMIN", isMasterAdmin: true }] }),
    false,
  );
  assert.equal(isDoctorUser({ isSuperAdmin: false, roles: [{ code: "DOCTOR_MANAGER" }] }), false);
  assert.equal(isDoctorUser({ isSuperAdmin: false, roles: [{ code: "MEMBER" }] }), false);
  assert.equal(isDoctorUser({ isSuperAdmin: false, roles: [{ code: "OPERATIONS_ADMIN" }] }), false);
  assert.equal(isDoctorUser({ isSuperAdmin: false, roles: [] }), false);

  const adminLayout = read("src/app/admin/layout.tsx");
  assert.match(adminLayout, /const isDoctor = isDoctorUser\(session\.user\)/);
  assert.match(adminLayout, /const hideMember = hidesMemberWorkspace\(session\.user\)/);
  assert.match(adminLayout, /const navigation = hideMember\s*\?\s*baseNavigation\s*:\s*withMemberWorkspace/);
  assert.match(adminLayout, /profileHref=\{isOwner \? "\/super-admin" : isDoctor \? "\/admin" : "\/dashboard\/profile"\}/);

  const dashboardLayout = read("src/app/dashboard/layout.tsx");
  assert.match(
    dashboardLayout,
    /if \(session\.user\.isSuperAdmin\)\s*\{\s*redirect\(isUserHost \? `\$\{appOrigin\(\)\}\/super-admin` : "\/super-admin"\)/,
  );
  assert.match(
    dashboardLayout,
    /if \(isDoctorUser\(session\.user\)\)\s*\{\s*redirect\(isUserHost \? `\$\{doctorAppOrigin\(\)\}\/admin` : "\/admin"\)/,
  );
  assert.match(dashboardLayout, /isAdminUser\(session\.user\) && !isDoctorUser\(session\.user\)/);

  const adminPage = read("src/app/admin/page.tsx");
  assert.match(adminPage, /const hideMember = hidesMemberWorkspace\(session\.user\)/);
  assert.match(adminPage, /hideMember \? undefined :\s*\(\s*<ButtonLink href="\/dashboard"/);
});

test("hidesMemberWorkspace isolates both Super Admin and Doctor accounts from Member workspace", () => {
  assert.equal(hidesMemberWorkspace({ isSuperAdmin: true, roles: [{ code: "MASTER_ADMIN" }] }), true);
  assert.equal(hidesMemberWorkspace({ isSuperAdmin: false, roles: [{ code: "DOCTOR" }] }), true);
  assert.equal(
    hidesMemberWorkspace({ isSuperAdmin: false, roles: [{ code: "DOCTOR" }, { code: "COURSE_MANAGER" }] }),
    true,
  );
  assert.equal(
    hidesMemberWorkspace({ isSuperAdmin: false, roles: [{ code: "DOCTOR" }, { code: "MEMBER" }] }),
    true,
  );
  assert.equal(hidesMemberWorkspace({ isSuperAdmin: false, roles: [{ code: "MEMBER" }] }), false);
  assert.equal(hidesMemberWorkspace({ isSuperAdmin: false, roles: [{ code: "OPERATIONS_ADMIN" }] }), false);

  const superAdminLayout = read("src/app/super-admin/layout.tsx");
  const superAdminPage = read("src/app/super-admin/page.tsx");
  assert.doesNotMatch(superAdminLayout, /withMemberWorkspace|href:\s*"\/dashboard"/);
  assert.doesNotMatch(superAdminLayout, /Member account|সদস্য অ্যাকাউন্ট/);
  assert.match(superAdminLayout, /profileHref="\/super-admin"/);
  assert.doesNotMatch(superAdminPage, /href="\/dashboard"/);
  assert.doesNotMatch(superAdminPage, /Member account/);
});
