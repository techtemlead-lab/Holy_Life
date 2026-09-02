import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("V11.30 exposes a visible initial-password control and existing-user promotion path", () => {
  const create = read("src/app/super-admin/administration/admins/create/page.tsx");
  const password = read("src/components/rbac/password-visibility-field.tsx");
  const api = read("src/app/api/super-admin/admins/route.ts");

  assert.match(create, /PasswordVisibilityField/);
  assert.match(create, /Promote existing user/);
  assert.match(create, /name="promoteUserId"/);
  assert.match(create, /value="PROMOTE"/);
  assert.match(password, /Show initial password/);
  assert.match(password, /type=\{visible \? "text" : "password"\}/);
  assert.match(api, /mode !== "DIRECT" && mode !== "INVITATION" && mode !== "PROMOTE"/);
  assert.match(api, /target\.roles\.some\(\(assignment\) => assignment\.role\.isAdminRole\)/);
  assert.match(api, /tx\.userRole\.upsert/);
  assert.match(api, /sessionVersion: \{ increment: 1 \}/);
});

test("V11.30 lets a normal user enter role-based promotion from User control without duplicating identity", () => {
  const detail = read("src/app/super-admin/administration/users/[userId]/page.tsx");

  assert.match(detail, /Promote to admin/);
  assert.match(detail, /admins\/create\?promote=/);
  assert.match(detail, /user-control-overview-grid/);
  assert.match(detail, /user-control-role-list user-control-role-grid/);
});

test("V11.30 restores archived users and admins while preserving owner protection and audit history", () => {
  const userDetail = read("src/app/super-admin/administration/users/[userId]/page.tsx");
  const userRestore = read("src/app/api/super-admin/users/[userId]/restore/route.ts");
  const adminDetail = read("src/app/super-admin/administration/admins/[userId]/page.tsx");
  const adminRestore = read("src/app/api/super-admin/admins/[userId]/restore/route.ts");

  assert.match(userDetail, /Unarchive account/);
  assert.match(userDetail, /user\.sessions\.length > 0/);
  assert.match(userRestore, /target\.isSuperAdmin/);
  assert.match(userRestore, /status: "ACTIVE"/);
  assert.match(userRestore, /action: "STATUS_CHANGE"/);
  assert.match(adminDetail, /Unarchive admin account/);
  assert.match(adminDetail, /AdminAccessBuilder disabled=\{isArchived\}/);
  assert.match(adminRestore, /target\.isSuperAdmin/);
  assert.match(adminRestore, /status: "ACTIVE"/);
});

test("V11.30 compacts audit history and removes the two-column user-detail whitespace trap", () => {
  const adminDetail = read("src/app/super-admin/administration/admins/[userId]/page.tsx");
  const css = read("src/app/globals.css");

  assert.match(adminDetail, /admin-audit-list/);
  assert.match(css, /\.admin-audit-list \{[\s\S]*max-height: 360px/);
  assert.match(css, /\.user-control-overview-grid \{[\s\S]*align-items: start/);
  assert.match(css, /\.user-control-role-grid \{[\s\S]*grid-template-columns/);
  assert.match(css, /\.admin-password-control/);
  assert.match(css, /\.danger-zone-row\.is-restore-zone/);
});

test("V11.30 can lock role controls while an admin is archived", () => {
  const builder = read("src/components/rbac/admin-access-builder.tsx");

  assert.match(builder, /disabled\?: boolean/);
  assert.match(builder, /disabled=\{disabled\}/);
  assert.match(builder, /disabled=\{disabled \|\| !isSelected\}/);
});
