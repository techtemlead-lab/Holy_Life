import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("all 10 commerce admin routes share CommercePageHero and CommerceFilterPills without forbidden TabBar", () => {
  const commerceUi = read("src/components/commerce/commerce-ui.tsx");
  assert.match(commerceUi, /export function CommercePageHero/);
  assert.match(commerceUi, /export function CommerceFilterPills/);
  assert.doesNotMatch(commerceUi, /\bTabBar\b/);

  const files = [
    "src/components/commerce/admin-product-list.tsx",
    "src/app/admin/commerce/products/categories/page.tsx",
    "src/app/admin/commerce/products/brands/page.tsx",
    "src/app/admin/commerce/products/inventory/page.tsx",
    "src/components/commerce/admin-order-list.tsx",
    "src/app/admin/commerce/orders/returns/page.tsx",
    "src/app/admin/commerce/coupons/page.tsx",
    "src/app/admin/commerce/reviews/page.tsx",
    "src/app/admin/commerce/settings/page.tsx",
  ];

  for (const file of files) {
    const src = read(file);
    assert.match(src, /CommercePageHero/, `${file} must render CommercePageHero`);
    assert.match(src, /CommerceFilterPills/, `${file} must render CommerceFilterPills`);
  }

  for (const noTabBarFile of [
    "src/components/commerce/admin-product-list.tsx",
    "src/app/admin/commerce/products/categories/page.tsx",
    "src/app/admin/commerce/products/brands/page.tsx",
    "src/app/admin/commerce/products/inventory/page.tsx",
    "src/components/commerce/admin-order-list.tsx",
    "src/app/admin/commerce/orders/returns/page.tsx",
  ]) {
    assert.doesNotMatch(read(noTabBarFile), /\bTabBar\b/, `${noTabBarFile} must not use TabBar`);
  }
});

test("products/create page uses brand-new ProductCreateStudio with live preview and safe form bindings", () => {
  const createPage = read("src/app/admin/commerce/products/create/page.tsx");
  assert.match(createPage, /CommercePageHero/);
  assert.match(createPage, /ProductCreateStudio/);
  assert.doesNotMatch(createPage, /ManagementModeTabs/);

  const studio = read("src/components/commerce/product-create-studio.tsx");
  assert.match(studio, /encType="multipart\/form-data"/);
  assert.match(studio, /name="imageFile"/);
  assert.match(studio, /name="imageUrl"/);
  assert.match(studio, /name="sku"/);
  assert.match(studio, /name="price"/);
  assert.match(studio, /name="isFeatured"/);
  assert.doesNotMatch(studio, /name="isFeatured"[^>]*value="true"/);
  assert.match(studio, /Live Shop Preview/);
  assert.match(studio, /Generate SKU/);
});

test("Super Admin E-commerce sidebar includes Add product link", () => {
  const nav = read("src/config/navigation.ts");
  assert.match(
    nav,
    /id:\s*"super-admin-commerce"[\s\S]*?id:\s*"super-admin-products"[\s\S]*?id:\s*"super-admin-product-create",\s*label:\s*"Add product",\s*href:\s*"\/admin\/commerce\/products\/create"/,
  );
});

test("products/create supports inline quick-add Category and Brand modals via JSON-capable APIs", () => {
  const categoriesApi = read("src/app/api/admin/commerce/categories/route.ts");
  const brandsApi = read("src/app/api/admin/commerce/brands/route.ts");
  const createPage = read("src/app/admin/commerce/products/create/page.tsx");
  const studio = read("src/components/commerce/product-create-studio.tsx");

  for (const api of [categoriesApi, brandsApi]) {
    assert.match(api, /application\/json/);
    assert.match(api, /NextResponse\.json/);
  }
  assert.match(createPage, /canManageTaxonomy/);
  assert.match(studio, /\+ Add category/);
  assert.match(studio, /\+ Add brand/);
  assert.match(studio, /<dialog\b/);
  assert.match(studio, /\/api\/admin\/commerce\/categories/);
  assert.match(studio, /\/api\/admin\/commerce\/brands/);
});

test("products/[productId] edit page uses brand-new ProductEditStudio and ProductVariantsStudio", () => {
  const editPage = read("src/app/admin/commerce/products/[productId]/page.tsx");
  assert.match(editPage, /CommercePageHero/);
  assert.match(editPage, /ProductEditStudio/);
  assert.match(editPage, /ProductVariantsStudio/);
  assert.doesNotMatch(editPage, /SectionCard/);
  assert.doesNotMatch(editPage, /managed-record/);

  const editStudio = read("src/components/commerce/product-edit-studio.tsx");
  assert.match(editStudio, /encType="multipart\/form-data"/);
  assert.match(editStudio, /name="removePrimaryImage"/);
  assert.match(editStudio, /name="isFeatured"[\s\S]*?isFeatured \? "true" : "false"/);
  assert.match(editStudio, /Live Shop Preview/);
  assert.match(editStudio, /<dialog\b/);
  assert.match(editStudio, /\+ Add category/);
  assert.match(editStudio, /\+ Add brand/);

  const variantsStudio = read("src/components/commerce/product-variants-studio.tsx");
  assert.match(variantsStudio, /\/variants\/\$\{variant\.id\}/);
  assert.match(variantsStudio, /\/variants`/);
  assert.match(variantsStudio, /Generate SKU/);
});

test("admin orders list and detail page surface ordered products, delivery location, and notes", () => {
  const list = read("src/components/commerce/admin-order-list.tsx");
  assert.match(list, /Ordered products/);
  assert.match(list, /customerNote/);
  assert.match(list, /parseShippingLocation/);
  assert.match(list, /addressLine1/);

  const detail = read("src/app/admin/commerce/orders/[orderId]/page.tsx");
  assert.match(detail, /CommercePageHero/);
  assert.match(detail, /CopyTextButton/);
  assert.match(detail, /computeOrderTrackingProgress/);
  assert.match(detail, /Ordered products/);
  assert.match(detail, /Customer note/);
  assert.match(detail, /order\.subtotal/);
  assert.match(detail, /order\.shippingTotal/);
  assert.match(detail, /order\.grandTotal/);
});
