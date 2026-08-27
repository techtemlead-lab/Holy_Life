import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.23 exposes five independent Product management workspace tabs", () => {
  const navigation = read("src/config/navigation.ts");
  const translations = read("src/lib/i18n/navigation.ts");

  const products = navigation.indexOf('label: "Products", href: "/admin/commerce/products"');
  const create = navigation.indexOf('label: "Add product", href: "/admin/commerce/products/create"');
  const categories = navigation.indexOf('label: "Categories", href: "/admin/commerce/products/categories"');
  const brands = navigation.indexOf('label: "Brands", href: "/admin/commerce/products/brands"');
  const inventory = navigation.indexOf('label: "Inventory", href: "/admin/commerce/products/inventory"');

  assert.ok(products >= 0);
  assert.ok(products < create && create < categories && categories < brands && brands < inventory);
  assert.doesNotMatch(navigation, /Categories & brands/);
  assert.match(translations, /"Brands": "ব্র্যান্ড"/);
  assert.doesNotMatch(translations, /"Categories & brands"/);
});

test("V11.23 keeps Categories and Brands on separate pages and redirects each form back to its own page", () => {
  const categories = read("src/app/admin/commerce/products/categories/page.tsx");
  const brands = read("src/app/admin/commerce/products/brands/page.tsx");
  const brandCreate = read("src/app/api/admin/commerce/brands/route.ts");
  const brandUpdate = read("src/app/api/admin/commerce/brands/[brandId]/route.ts");

  assert.match(categories, /title="Categories"/);
  assert.match(categories, /db\.productCategory\.findMany/);
  assert.doesNotMatch(categories, /db\.productBrand\.findMany/);
  assert.doesNotMatch(categories, /<TabBar/);

  assert.match(brands, /title="Brands"/);
  assert.match(brands, /db\.productBrand\.findMany/);
  assert.doesNotMatch(brands, /db\.productCategory\.findMany/);
  assert.doesNotMatch(brands, /<TabBar/);

  assert.match(brandCreate, /const path = "\/admin\/commerce\/products\/brands"/);
  assert.match(brandUpdate, /const path = "\/admin\/commerce\/products\/brands"/);
});

test("V11.23 removes duplicate local product-navigation bars from Products and Inventory", () => {
  const products = read("src/components/commerce/admin-product-list.tsx");
  const inventory = read("src/app/admin/commerce/products/inventory/page.tsx");

  assert.doesNotMatch(products, /\bTabBar\b/);
  assert.doesNotMatch(inventory, /\bTabBar\b/);
});

test("V11.23 maps Brands to catalog-structure permission and marks only the most specific contextual tab active", () => {
  const rbac = read("src/lib/rbac/navigation.ts");
  const shell = read("src/components/layout/panel-shell.tsx");

  assert.match(
    rbac,
    /\["\/admin\/commerce\/products\/brands", "commerce\.catalog\.category\.manage"\]/,
  );
  assert.match(shell, /const activeHref = group\.items/);
  assert.match(shell, /sort\(\(left, right\) => right\.length - left\.length\)/);
  assert.match(shell, /active: href === activeHref/);
});
