import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

test("V11.25 Product management sidebar is Product management -> Data/Add -> entity", () => {
  const navigation = read("src/config/navigation.ts");

  assert.match(
    navigation,
    /id: "admin-products"[\s\S]*id: "admin-products-data"[\s\S]*label: "Data"[\s\S]*label: "Products"[\s\S]*label: "Categories"[\s\S]*label: "Brands"[\s\S]*label: "Inventory"/,
  );
  assert.match(
    navigation,
    /id: "admin-products-add"[\s\S]*label: "Add"[\s\S]*label: "Product"[\s\S]*label: "Category"[\s\S]*label: "Brand"/,
  );
});

test("V11.25 applies Data/Add sidebar grouping across internal create+data management areas", () => {
  const navigation = read("src/config/navigation.ts");

  const ids = [
    "admin-doctors-data",
    "admin-doctors-add",
    "admin-appointments-data",
    "admin-appointments-add",
    "admin-prescriptions-data",
    "admin-prescriptions-add",
    "admin-wellness-data",
    "admin-wellness-add",
    "admin-coupons-data",
    "admin-coupons-add",
    "admin-shipping-data",
    "admin-shipping-add",
    "admin-courses-data",
    "admin-courses-add",
    "admin-enrollments-data",
    "admin-enrollments-add",
    "admin-assessments-data",
    "admin-assessments-add",
    "admin-website-data",
    "admin-website-add",
    "admin-messaging-data",
    "admin-messaging-add",
    "admin-notifications-data",
    "admin-notifications-add",
    "super-admin-admins-data",
    "super-admin-admins-add",
    "super-admin-roles-data",
    "super-admin-roles-add",
    "dashboard-support-data",
    "dashboard-support-add",
    "dashboard-addresses-data",
    "dashboard-addresses-add",
  ];

  for (const id of ids) {
    assert.match(navigation, new RegExp(`id: "${id}"`));
  }
});

test("V11.25 Add leaves point to create routes or explicit add-mode URLs", () => {
  const navigation = read("src/config/navigation.ts");

  assert.match(navigation, /\/admin\/healthcare\/doctors\/create/);
  assert.match(navigation, /\/admin\/healthcare\/appointments\/create/);
  assert.match(navigation, /\/admin\/healthcare\/prescriptions\/create/);
  assert.match(navigation, /\/admin\/commerce\/products\/categories\/create/);
  assert.match(navigation, /\/admin\/commerce\/coupons\?view=add/);
  assert.match(navigation, /\/admin\/commerce\/settings\?view=add/);
  assert.match(navigation, /\/admin\/learning\/assessments\?view=add/);
  assert.match(navigation, /\/admin\/website\/media\?view=add/);
  assert.match(navigation, /\/dashboard\/support\?view=add/);
});

test("V11.25 recursive sidebar keeps Data/Add navigation out of duplicate top workspace tabs", () => {
  const shell = read("src/components/layout/panel-shell.tsx");

  assert.match(shell, /isDataAddContainer/);
  assert.match(shell, /return \[\]/);
  assert.match(shell, /SidebarTreeItem/);
});
