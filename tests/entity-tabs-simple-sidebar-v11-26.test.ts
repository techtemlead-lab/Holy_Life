import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.26 restores the simple sidebar without Data/Add branches", () => {
  const navigation = read("src/config/navigation.ts");
  const shell = read("src/components/layout/panel-shell.tsx");
  const css = read("src/app/globals.css");

  assert.doesNotMatch(navigation, /id: "admin-products-data"/);
  assert.doesNotMatch(navigation, /id: "admin-products-add"/);
  assert.doesNotMatch(navigation, /id: "admin-coupons-data"/);
  assert.doesNotMatch(navigation, /id: "admin-shipping-add"/);
  assert.doesNotMatch(shell, /function SidebarTreeItem/);
  assert.match(shell, /function SidebarMainSection/);
  assert.match(css, /\.sidebar-submenu-depth-2,[\s\S]*display: none !important/);
});

test("V11.26 Product management is entity-first with local compact Add tabs", () => {
  const navigation = read("src/config/navigation.ts");
  const products = read("src/components/commerce/admin-product-list.tsx");
  const categories = read("src/app/admin/commerce/products/categories/page.tsx");
  const brands = read("src/app/admin/commerce/products/brands/page.tsx");

  assert.match(
    navigation,
    /id: "admin-products"[\s\S]*label: "Products"[\s\S]*label: "Categories"[\s\S]*label: "Brands"[\s\S]*label: "Inventory"/,
  );
  assert.match(products, /href="\/admin\/commerce\/products\/create"/);
  assert.match(products, /Add product/);
  assert.match(categories, /dataLabel="Categories"/);
  assert.match(categories, /addLabel="Add category"/);
  assert.match(brands, /dataLabel="Brands"/);
  assert.match(brands, /addLabel="Add brand"/);
});

test("V11.26 standalone management tabs use entity names rather than generic Data/Add", () => {
  const cases = [
    ["src/app/admin/commerce/coupons/page.tsx", 'dataLabel="Coupons"', 'addLabel="Add coupon"'],
    ["src/app/admin/commerce/settings/page.tsx", 'dataLabel="Shipping methods"', 'addLabel="Add shipping method"'],
    ["src/app/admin/healthcare/departments/page.tsx", 'dataLabel="Departments"', 'addLabel="Add department"'],
    ["src/app/admin/learning/assessments/page.tsx", 'dataLabel="Assessments"', 'addLabel="Add assessment"'],
    ["src/app/admin/learning/enrollments/page.tsx", 'dataLabel="Enrollments"', 'addLabel="Add enrollment"'],
    ["src/app/admin/website/media/page.tsx", 'dataLabel="Media"', 'addLabel="Add media"'],
    ["src/app/admin/notifications/page.tsx", 'dataLabel="Notifications"', 'addLabel="Add notification"'],
    ["src/app/dashboard/profile/addresses/page.tsx", 'dataLabel="Addresses"', 'addLabel="Add address"'],
  ] as const;

  for (const [path, dataLabel, addLabel] of cases) {
    const source = read(path);
    assert.match(source, new RegExp(dataLabel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(source, new RegExp(addLabel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});
