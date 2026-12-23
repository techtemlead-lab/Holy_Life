import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { validatePassword } from "../src/lib/auth/normalize";

test("password policy accepts any non-empty password up to 128 characters", () => {
  assert.equal(validatePassword("1"), null);
  assert.equal(validatePassword("1234"), null);
  assert.equal(validatePassword("abcdef"), null);
  assert.equal(validatePassword("ABCDEF"), null);
  assert.equal(validatePassword("Abc123"), null);
  assert.equal(validatePassword("!@#$%"), null);
  assert.equal(validatePassword("পাসওয়ার্ড"), null);
  assert.equal(validatePassword("a".repeat(128)), null);
});

test("password policy rejects empty and overly long passwords", () => {
  assert.match(validatePassword("") ?? "", /Password is required/);
  assert.match(validatePassword("a".repeat(129)) ?? "", /128 characters or fewer/);
});

test("password UI inputs do not enforce legacy 6-character minimums", () => {
  const passwordInput = readFileSync("src/components/auth/password-input.tsx", "utf8");
  const adminPasswordField = readFileSync("src/components/rbac/password-visibility-field.tsx", "utf8");

  assert.doesNotMatch(passwordInput, /minLength\s*=\s*6/);
  assert.match(passwordInput, /minLength\s*=\s*1/);
  assert.doesNotMatch(adminPasswordField, /minLength=\{6\}/);
  assert.match(adminPasswordField, /minLength=\{1\}/);
});
