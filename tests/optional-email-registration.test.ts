import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("registration page requires mobile number and marks email as optional", () => {
  const registerPage = read("src/app/register/page.tsx");
  const phoneIndex = registerPage.indexOf('name="phone"');
  const emailIndex = registerPage.indexOf('name="email"');

  assert.ok(phoneIndex > -1, "phone input should exist");
  assert.ok(emailIndex > -1, "email input should exist");
  assert.ok(phoneIndex < emailIndex, "mobile number input should appear before email input");

  assert.match(registerPage, /name="phone"[^>]*required/);
  assert.doesNotMatch(registerPage, /name="email"[^>]*required/);
  assert.match(registerPage, /auth\.emailAddressOptional/);
});

test("dictionary defines optional email labels and updated contact help in en and bn", () => {
  const dict = read("src/lib/i18n/dictionary.ts");
  assert.match(dict, /"auth\.emailAddressOptional":\s*"Email address \(Optional\)"/);
  assert.match(dict, /"auth\.emailAddressOptional":\s*"ইমেইল ঠিকানা \(ঐচ্ছিক\)"/);
  assert.match(dict, /"auth\.contactHelp":\s*"Mobile number is required\. Email is optional — you can add it later if needed\."/);
  assert.match(dict, /"auth\.contactHelp":\s*"মোবাইল নম্বর আবশ্যক। ইমেইল বাধ্যতামূলক নয় — চাইলে পরে যোগ করতে পারবেন।"/);
  assert.match(dict, /"appointment\.email":\s*"Email \(Optional\)"/);
  assert.match(dict, /"checkout\.email":\s*"Email \(Optional\)"/);
});

test("registration API allows phone-only signup with null email", () => {
  const api = read("src/app/api/auth/register/route.ts");
  assert.match(api, /const email = emailRaw \? normalizeEmail\(emailRaw\) : null;/);
  assert.match(api, /if \(email && !isValidEmail\(email\)\)/);
  assert.match(api, /Enter your mobile number\./);
  assert.doesNotMatch(api, /if \(!emailRaw\)/);
});

test("online payment gateways do not block users who registered without an email", () => {
  const service = read("src/lib/payments/gateway/service.ts");
  assert.doesNotMatch(service, /A verified email address is required for online payment\./);
  assert.match(service, /accountUser\.email \?\? `patient\.\$\{accountUser\.phone\}@holylife\.example`/);
  assert.match(service, /if \(!accountUser\.phoneVerifiedAt && !accountUser\.emailVerifiedAt\)/);
});
