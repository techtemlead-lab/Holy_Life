import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildUserIdentifierWhere,
  isValidUsername,
  normalizeIdentifier,
  normalizeUsername,
} from "../src/lib/auth/normalize";

const read = (path: string) => readFileSync(path, "utf8");

test("registration page supports direct username and/or email signup with optional mobile number", () => {
  const registerPage = read("src/app/register/page.tsx");

  assert.match(registerPage, /name="username"/);
  assert.match(registerPage, /name="email"/);
  assert.match(registerPage, /name="phone"/);
  assert.doesNotMatch(registerPage, /name="phone"[^>]*required/);
  assert.doesNotMatch(registerPage, /name="email"[^>]*required/);
});

test("dictionary defines direct email or username sign-in labels in en and bn", () => {
  const dict = read("src/lib/i18n/dictionary.ts");
  assert.match(dict, /"auth\.emailOrPhone":\s*"Email or username"/);
  assert.match(dict, /"auth\.emailOrPhone":\s*"ইমেইল অথবা ইউজারনেম"/);
  assert.match(dict, /"auth\.username":\s*"Username"/);
  assert.match(dict, /"auth\.username":\s*"ইউজারনেম"/);
  assert.match(dict, /"appointment\.email":\s*"Email \(Optional\)"/);
  assert.match(dict, /"checkout\.email":\s*"Email \(Optional\)"/);
});

test("registration and login APIs support email or username and password without OTP verification redirects", () => {
  const registerApi = read("src/app/api/auth/register/route.ts");
  assert.match(registerApi, /const username = usernameRaw \? normalizeUsername\(usernameRaw\) : null;/);
  assert.match(registerApi, /const email = emailRaw \? normalizeEmail\(emailRaw\) : null;/);
  assert.doesNotMatch(registerApi, /createVerificationChallenge/);
  assert.doesNotMatch(registerApi, /appUrl\("\/verify"\)/);

  const memberLogin = read("src/app/api/auth/login/route.ts");
  const adminLogin = read("src/app/api/admin/login/route.ts");
  assert.match(memberLogin, /buildUserIdentifierWhere/);
  assert.match(adminLogin, /buildUserIdentifierWhere/);
  assert.doesNotMatch(memberLogin, /\/verify\?returnTo=/);
  assert.doesNotMatch(adminLogin, /\/verify\?returnTo=/);

  assert.equal(normalizeUsername("  Dr_Kawsar "), "dr_kawsar");
  assert.equal(isValidUsername("dr_kawsar"), true);
  assert.equal(isValidUsername("a"), false);
  assert.equal(isValidUsername("bad@name"), false);
  assert.equal(normalizeIdentifier("Dr_Kawsar"), "dr_kawsar");
  assert.equal(normalizeIdentifier("Doctor@HolyLife.com"), "doctor@holylife.com");
  assert.deepEqual(buildUserIdentifierWhere("doctor@holylife.com"), { email: "doctor@holylife.com" });
  assert.deepEqual(buildUserIdentifierWhere("dr_kawsar"), {
    OR: [{ username: "dr_kawsar" }, { phone: "dr_kawsar" }],
  });
});

test("online payment gateways do not block users on contact verification timestamps", () => {
  const service = read("src/lib/payments/gateway/service.ts");
  assert.doesNotMatch(service, /A verified email address is required for online payment\./);
  assert.doesNotMatch(service, /A verified phone number or email address is required for online payment\./);
  assert.match(service, /accountUser\.email \?\? `patient\.\$\{customerPhone\}@holylife\.example`/);
});
