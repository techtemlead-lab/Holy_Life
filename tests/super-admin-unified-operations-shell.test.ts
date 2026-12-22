import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

test("Super Admin keeps the owner shell while using /admin operational routes", () => {
  const adminLayout = read("src/app/admin/layout.tsx");

  assert.match(adminLayout, /const isOwner = session\.user\.isSuperAdmin/);
  assert.match(adminLayout, /isOwner\s*\? await configuredSuperAdminNavigation\(\)/);
  assert.match(adminLayout, /surface=\{isOwner \? "super-admin" : "admin"\}/);
  assert.match(adminLayout, /"মালিকের নিয়ন্ত্রণ কেন্দ্র"/);
  assert.match(adminLayout, /"Owner control center"/);
  assert.match(adminLayout, /"সুপার অ্যাডমিন"/);
  assert.match(adminLayout, /"Super Admin"/);
});

test("owner and owner-operation pages share one deduplicated top-level configured navigation tree", () => {
  const ownerLayout = read("src/app/super-admin/layout.tsx");
  const runtime = read("src/lib/navigation/super-admin-runtime.ts");
  const navigation = read("src/config/navigation.ts");

  assert.match(
    ownerLayout,
    /const navigation = await configuredSuperAdminNavigation\(\);/,
  );
  assert.match(ownerLayout, /navigation=\{navigation\}/);
  assert.match(ownerLayout, /profileHref="\/super-admin"/);
  assert.match(runtime, /configuredNavigation\("ADMIN_PANEL", adminNavigation\)/);
  assert.match(runtime, /\.\.\.superAdminOwnerTopNavigation/);
  assert.match(runtime, /\.\.\.superAdminOperationalNavigation\(configuredAdmin\)/);
  assert.match(runtime, /\.\.\.superAdminOwnerBottomNavigation/);
  assert.doesNotMatch(runtime, /super-admin-master-operations/);
  assert.match(navigation, /export const superAdminNavigation: NavigationItem\[\] = \[\s*\.\.\.superAdminOwnerTopNavigation,\s*\.\.\.superAdminOperationalNavigation\(adminNavigation\),\s*\.\.\.superAdminOwnerBottomNavigation,/);
  assert.doesNotMatch(navigation, /id: "super-admin-master-operations"/);
});

test("normal Admin accounts still use permission-filtered Admin navigation", () => {
  const adminLayout = read("src/app/admin/layout.tsx");

  assert.ok(adminLayout.includes("filterNavigation("));
  assert.ok(adminLayout.includes('configuredNavigation("ADMIN_PANEL", adminNavigation)'));
  assert.match(adminLayout, /hasPermission\(session\.user, key\)/);
  assert.match(adminLayout, /surface=\{isOwner \? "super-admin" : "admin"\}/);
});
