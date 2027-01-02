import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PERMISSION_CATALOG } from "../src/lib/rbac/catalog";
import {
  buildRbacMatrixGroups,
  countGrantedPermissions,
  toggleResourceKeys,
} from "../src/lib/rbac/rbac-matrix";

test("buildRbacMatrixGroups covers 100% of PERMISSION_CATALOG with zero duplicates", () => {
  const groups = buildRbacMatrixGroups();
  assert.deepEqual(
    groups.map((g) => g.badgeLetter),
    ["H", "C", "L", "W", "S"],
  );

  const groupedKeys: string[] = [];
  for (const group of groups) {
    assert.ok(group.resources.length > 0, `Group ${group.id} should have resources`);
    for (const resource of group.resources) {
      assert.equal(resource.keys.length, resource.actions.length);
      groupedKeys.push(...resource.keys);
    }
  }

  const catalogKeys = PERMISSION_CATALOG.map((p) => p.key);
  assert.equal(groupedKeys.length, catalogKeys.length, "Grouped key count must match catalog length");
  assert.equal(new Set(groupedKeys).size, catalogKeys.length, "Grouped keys must be unique");
  assert.deepEqual(new Set(groupedKeys), new Set(catalogKeys));
});

test("countGrantedPermissions and toggleResourceKeys compute accurate counts and toggles", () => {
  const groups = buildRbacMatrixGroups();
  const sampleRow = groups[0].resources[0];

  const enabled = toggleResourceKeys(new Set(), sampleRow.keys, true);
  assert.equal(enabled.size, sampleRow.keys.length);
  const countsAfterEnable = countGrantedPermissions([...enabled], groups);
  assert.equal(countsAfterEnable.permissionCount, sampleRow.keys.length);
  assert.equal(countsAfterEnable.resourceCount, 1);

  const partial = toggleResourceKeys(enabled, [sampleRow.keys[0]], false);
  assert.equal(partial.size, sampleRow.keys.length - 1);

  const disabled = toggleResourceKeys(partial, sampleRow.keys, false);
  assert.equal(disabled.size, 0);
  assert.deepEqual(countGrantedPermissions([...disabled], groups), {
    permissionCount: 0,
    resourceCount: 0,
  });
});

test("RbacWorkspace UI includes system-role protection, clone/create modals, and Staff & role access tab", () => {
  const ui = readFileSync("src/components/rbac/rbac-workspace.tsx", "utf8");
  assert.match(ui, /About system roles/);
  assert.match(ui, /Read-only\./);
  assert.match(ui, /New role/);
  assert.match(ui, /Clone role/);
  assert.match(ui, /Staff &amp; role access|Staff & role access/);
  assert.match(ui, /Add Staff Member/);
  assert.match(ui, /Save permissions/);
  assert.match(ui, /\/api\/super-admin\/roles/);
  assert.match(ui, /\/api\/super-admin\/admins/);
});
