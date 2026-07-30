import assert from "node:assert/strict";
import test from "node:test";
import {
  PERMISSION_CATALOG,
  permissionKeysForPatterns,
  permissionMatchesPattern,
} from "../src/lib/rbac/catalog";

test("permission catalog keys are unique", () => {
  const keys = PERMISSION_CATALOG.map((item) => item.key);
  assert.equal(new Set(keys).size, keys.length);
});

test("permission wildcard patterns match nested permission keys", () => {
  assert.equal(permissionMatchesPattern("commerce.orders.order.view", "commerce.*"), true);
  assert.equal(permissionMatchesPattern("healthcare.patients.clinical-record.view", "healthcare.prescriptions.*"), false);
  assert.ok(permissionKeysForPatterns(["learning.*"]).length >= 10);
});
