import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.24 makes Product management Data/Add first and entity-specific second", () => {
  const navigation = read("src/config/navigation.ts");
  const shell = read("src/components/layout/panel-shell.tsx");

  assert.match(navigation, /id: "admin-products-data"[\s\S]*label: "Data"/);
  assert.match(navigation, /id: "admin-products-add"[\s\S]*label: "Add"/);
  assert.match(navigation, /admin-product-category-create[\s\S]*\/admin\/commerce\/products\/categories\/create/);
  assert.match(navigation, /admin-product-brand-create[\s\S]*\/admin\/commerce\/products\/brands\/create/);
  assert.match(shell, /function itemMatchSpecificity/);
  assert.match(shell, /function mostSpecificMatchingItem/);
  assert.match(shell, /const selectedChild = mostSpecificMatchingItem/);
});

test("V11.24 keeps Product category and brand create forms out of Data pages", () => {
  const categories = read("src/app/admin/commerce/products/categories/page.tsx");
  const brands = read("src/app/admin/commerce/products/brands/page.tsx");
  const categoryAdd = read("src/app/admin/commerce/products/categories/create/page.tsx");
  const brandAdd = read("src/app/admin/commerce/products/brands/create/page.tsx");

  assert.doesNotMatch(categories, /action="\/api\/admin\/commerce\/categories" className="panel-form"/);
  assert.doesNotMatch(brands, /action="\/api\/admin\/commerce\/brands" className="panel-form"/);
  assert.match(categoryAdd, /action="\/api\/admin\/commerce\/categories"/);
  assert.match(brandAdd, /action="\/api\/admin\/commerce\/brands"/);
});

test("V11.24 standardized collection screens expose Data/Add and searchable Data", () => {
  const panelUi = read("src/components/ui/panel-ui.tsx");
  const pages = [
    "src/app/admin/commerce/coupons/page.tsx",
    "src/app/admin/commerce/settings/page.tsx",
    "src/app/admin/healthcare/departments/page.tsx",
    "src/app/admin/healthcare/programs/page.tsx",
    "src/app/admin/learning/assessments/page.tsx",
    "src/app/admin/learning/courses/categories/page.tsx",
    "src/app/admin/learning/enrollments/page.tsx",
    "src/app/admin/website/media/page.tsx",
    "src/app/admin/messages/page.tsx",
    "src/app/admin/notifications/page.tsx",
    "src/app/dashboard/profile/addresses/page.tsx",
    "src/app/dashboard/support/page.tsx",
  ];

  assert.match(panelUi, /export function ManagementModeTabs/);
  assert.match(panelUi, /export function ManagementSearch/);

  for (const path of pages) {
    const source = read(path);
    assert.match(source, /ManagementModeTabs/);
    assert.match(source, /(?:ManagementSearch|WellnessProgramFilters)/);
  }
});

test("V11.24 Product Data entities all have search", () => {
  const paths = [
    "src/components/commerce/admin-product-list.tsx",
    "src/app/admin/commerce/products/categories/page.tsx",
    "src/app/admin/commerce/products/brands/page.tsx",
    "src/app/admin/commerce/products/inventory/page.tsx",
  ];

  for (const path of paths) {
    assert.match(read(path), /ManagementSearch/);
  }
});

test("V11.24 does not mechanically split transactional or clinical detail workflows", () => {
  const paths = [
    "src/app/admin/healthcare/schedules/page.tsx",
    "src/app/admin/healthcare/prescriptions/[prescriptionId]/page.tsx",
    "src/app/admin/commerce/orders/[orderId]/page.tsx",
    "src/app/admin/learning/assessments/[quizId]/page.tsx",
  ];

  for (const path of paths) {
    assert.doesNotMatch(read(path), /ManagementModeTabs/);
  }
});
