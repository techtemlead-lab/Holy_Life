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

test("Super Admin promotes unique operational modules to top level with zero duplicate links", () => {
  const topLevelIds = new Set(superAdminNavigation.map((item) => item.id));
  const allIds = new Set(collectAllIds(superAdminNavigation));

  // Removed wrapper and duplicate entries
  for (const removedId of [
    "super-admin-master-operations",
    "admin-overview",
    "admin-payment-gateways",
    "admin-settings",
    "super-admin-audit",
    "super-admin-backup",
    "super-admin-admin-sessions",
  ]) {
    assert.equal(allIds.has(removedId), false, `Did not expect duplicate id "${removedId}" in Super Admin sidebar`);
  }

  // Unique top-level labels
  const labels = superAdminNavigation.map((item) => item.label);
  assert.equal(new Set(labels).size, labels.length, "Top-level Super Admin sidebar labels must be unique");

  // Unique leaf hrefs across the entire Super Admin navigation tree
  const leafHrefs = collectLeafHrefs(superAdminNavigation);
  const duplicates = leafHrefs.filter((href, idx) => leafHrefs.indexOf(href) !== idx);
  assert.deepEqual(duplicates, [], `Expected unique leaf hrefs in Super Admin sidebar, found: ${duplicates.join(", ")}`);

  // Expected top-level modules remain accessible
  for (const expectedLabel of [
    "System overview",
    "Administration",
    "Platform control",
    "Department control",
    "Doctor & appointment",
    "E-commerce",
    "Course management",
    "Blog management",
    "Website management",
    "Communications",
    "Finance & reports",
    "Notifications",
    "Insights & operations",
    "Security",
    "Payment gateways",
    "Global settings",
  ]) {
    assert.equal(
      superAdminNavigation.some((item) => item.label === expectedLabel),
      true,
      `Expected "${expectedLabel}" at top level of Super Admin sidebar`,
    );
  }

  assert.equal(topLevelIds.has("super-admin-overview"), true);
  assert.equal(topLevelIds.has("super-admin-payment-gateways"), true);
  assert.equal(topLevelIds.has("super-admin-settings"), true);
});

test("Super Admin runtime deduplicates configured ADMIN_PANEL items at top level", () => {
  assert.match(runtime, /configuredNavigation\("ADMIN_PANEL", adminNavigation\)/);
  assert.match(runtime, /\.\.\.superAdminOwnerTopNavigation/);
  assert.match(runtime, /\.\.\.superAdminOperationalNavigation\(configuredAdmin\)/);
  assert.match(runtime, /\.\.\.superAdminOwnerBottomNavigation/);
  assert.doesNotMatch(runtime, /super-admin-master-operations/);
});

test("panel shell removes obsolete Master Admin operations nesting bypass", () => {
  assert.doesNotMatch(shell, /super-admin-master-operations/);
  assert.doesNotMatch(shell, /ownerOperationsSidebar/);
  assert.doesNotMatch(shell, /activeNestedSectionId/);
  assert.match(shell, /contextualTabGroups\(navigation, pathname\)/);
});
