import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { superAdminNavigation, type NavigationItem } from "../src/config/navigation";

const shell = readFileSync("src/components/layout/panel-shell.tsx", "utf8");
const runtime = readFileSync("src/lib/navigation/super-admin-runtime.ts", "utf8");

function collectAllIds(items: readonly NavigationItem[]): string[] {
  return items.flatMap((item) => [item.id, ...(item.children ? collectAllIds(item.children) : [])]);
}

function collectLeafHrefs(items: readonly NavigationItem[]): string[] {
  return items.flatMap((item) => {
    if (item.children?.length) return collectLeafHrefs(item.children);
    return item.href ? [item.href] : [];
  });
}

test("Super Admin exposes only the 6 core modules plus Email SMTP and Payment gateways with zero duplicates", () => {
  const topLevelIds = new Set(superAdminNavigation.map((item) => item.id));
  const allIds = new Set(collectAllIds(superAdminNavigation));

  // Removed bloated entries must never reappear
  for (const removedId of [
    "super-admin-master-operations",
    "super-admin-control",
    "super-admin-department-data",
    "super-admin-roles",
    "super-admin-staff",
    "super-admin-staff-list",
    "super-admin-staff-create",
    "super-admin-users",
    "super-admin-security",
    "super-admin-sms-gateway",
    "super-admin-website-pages",
    "super-admin-website-media",
    "super-admin-audit",
    "super-admin-backup",
    "admin-blog",
    "admin-messages",
    "admin-finance",
    "admin-insights",
    "admin-notifications",
  ]) {
    assert.equal(allIds.has(removedId), false, `Did not expect removed id "${removedId}" in Super Admin sidebar`);
  }

  // Unique top-level labels
  const labels = superAdminNavigation.map((item) => item.label);
  assert.equal(new Set(labels).size, labels.length, "Top-level Super Admin sidebar labels must be unique");

  // Unique leaf hrefs across the entire Super Admin navigation tree
  const leafHrefs = collectLeafHrefs(superAdminNavigation);
  const duplicates = leafHrefs.filter((href, idx) => leafHrefs.indexOf(href) !== idx);
  assert.deepEqual(duplicates, [], `Expected unique leaf hrefs in Super Admin sidebar, found: ${duplicates.join(", ")}`);

  // Exact streamlined top-level modules
  assert.deepEqual(labels, [
    "Dashboard",
    "Doctors & appointments",
    "Roles & permissions",
    "Patients",
    "Website & theme",
    "Programs",
    "Courses",
    "E-commerce",
    "Email (SMTP)",
    "Payment gateways",
  ]);

  const websiteGroup = superAdminNavigation.find((item) => item.id === "super-admin-website");
  assert.ok(websiteGroup, "Expected Website & theme group in Super Admin sidebar");
  assert.deepEqual(
    websiteGroup.children?.map((child) => child.id),
    ["admin-website-customize", "super-admin-website-settings"],
  );

  assert.equal(topLevelIds.has("super-admin-overview"), true);
  assert.equal(topLevelIds.has("super-admin-rbac"), true);
  assert.equal(topLevelIds.has("super-admin-settings"), true);
  assert.equal(topLevelIds.has("super-admin-payment-gateways"), true);
});

test("Super Admin runtime returns the streamlined navigation tree directly", () => {
  assert.match(runtime, /return superAdminNavigation;/);
  assert.doesNotMatch(runtime, /super-admin-master-operations/);
});

test("panel shell keeps contextual tab grouping without obsolete nesting bypass", () => {
  assert.doesNotMatch(shell, /super-admin-master-operations/);
  assert.doesNotMatch(shell, /ownerOperationsSidebar/);
  assert.doesNotMatch(shell, /activeNestedSectionId/);
  assert.match(shell, /contextualTabGroups\(navigation, pathname\)/);
});
