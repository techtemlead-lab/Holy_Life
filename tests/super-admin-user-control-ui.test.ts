import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("Super Admin navigation replaces Staff management with RBAC Roles & permissions", () => {
  const navigation = read("src/config/navigation.ts");
  assert.match(navigation, /label: "Roles & permissions"/);
  assert.match(navigation, /href: "\/super-admin\/administration\/roles"/);
  assert.doesNotMatch(navigation, /label: "Staff management"/);
  assert.match(navigation, /export const superAdminNavigation: NavigationItem\[\] = \[\s*\.\.\.superAdminOwnerTopNavigation,\s*\.\.\.superAdminCoreModulesNavigation,\s*\.\.\.superAdminOwnerBottomNavigation,/);
  assert.doesNotMatch(navigation, /label: "Master Admin operations"/);
});

test("user control has server-side filters and owner-only lifecycle actions", () => {
  const list = read("src/app/super-admin/administration/users/page.tsx");
  const filters = read("src/components/super-admin/user-control-filters.tsx");
  const detail = read("src/app/super-admin/administration/users/[userId]/page.tsx");
  const archive = read("src/app/api/super-admin/users/[userId]/archive/route.ts");
  assert.match(list, /Prisma\.UserWhereInput/);
  assert.match(filters, /Account type/);
  assert.match(filters, /router\.replace/);
  assert.match(detail, /Suspend account/);
  assert.match(detail, /Revoke \{user\.sessions\.length\} active session/);
  assert.match(archive, /sessionVersion: \{ increment: 1 \}/);
  assert.match(archive, /isSuperAdmin/);
});

test("admin creation supports per-role scopes with department filtering", () => {
  const builder = read("src/components/rbac/admin-access-builder.tsx");
  const create = read("src/app/super-admin/administration/admins/create/page.tsx");
  const api = read("src/app/api/super-admin/admins/route.ts");
  assert.match(builder, /All departments/);
  assert.match(builder, /name=\{`scope_\$\{role\.id\}`\}/);
  assert.match(builder, /Select visible/);
  assert.match(create, /AdminAccessBuilder/);
  assert.match(api, /form\.get\(`scope_\$\{role\.id\}`\)/);
  assert.match(api, /metadata: \{ mode, email, assignments \}/);
});

test("panel forms have a shared responsive layout instead of raw browser controls", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /Admin\/Super Admin form system hardening/);
  assert.match(css, /\.panel-form \.form-grid \{[\s\S]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.panel-form \.form-grid\.three \{[\s\S]*repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.panel-form \.span-2/);
  assert.match(css, /@media \(max-width: 760px\) \{[\s\S]*\.panel-form \.form-grid/);
});
