import assert from "node:assert/strict";
import test from "node:test";
import {
  isValidBangladeshPhone,
  isValidEmail,
  normalizeEmail,
  normalizePhone,
  validatePassword,
} from "../src/lib/auth/normalize";

test("email and Bangladesh phone normalization", () => {
  assert.equal(normalizeEmail("  USER@Example.COM "), "user@example.com");
  assert.equal(normalizePhone("+880 1712-345678"), "01712345678");
  assert.equal(isValidBangladeshPhone("01712345678"), true);
  assert.equal(isValidEmail("user@example.com"), true);
});

test("password policy allows any non-empty password up to 128 characters", () => {
  assert.equal(validatePassword("StrongPassword9"), null);
  assert.equal(validatePassword("1"), null);
  assert.equal(validatePassword("1234"), null);
  assert.equal(validatePassword("alllowercase"), null);
  assert.equal(validatePassword("ALLUPPERCASE"), null);
  assert.equal(validatePassword("NoNumberPassword"), null);
  assert.notEqual(validatePassword(""), null);
  assert.notEqual(validatePassword("a".repeat(129)), null);
});
