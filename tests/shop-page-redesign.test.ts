import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("Healthy Shop page delivers modern shadcn storefront with category pills, sort/stock filters, and quick add-to-cart", () => {
  const page = read("src/app/shop/page.tsx");
  const card = read("src/components/commerce/product-card.tsx");

  assert.match(page, /max-w-\[1440px\]/);
  assert.match(page, /information-first-hero/);
  assert.match(page, /AutoFilterForm/);
  assert.match(page, /name="sort"/);
  assert.match(page, /name="stock"/);
  assert.match(page, /\/home\/service-shop\.jpg/);
  assert.match(page, /Verified Inventory & Stock/);
  assert.match(page, /1-Page Official A4 Invoices/);
  assert.doesNotMatch(page, /commerce\.shopTitle/);
  assert.doesNotMatch(page, /commerce\.shopDescription/);
  assert.doesNotMatch(page, /commerce-hero-showcase/);

  assert.match(card, /commerce-rating/);
  assert.match(card, /commerce-price-row/);
  assert.match(card, /action="\/api\/commerce\/cart\/add"/);
  assert.match(card, /decoding="async"/);
  assert.match(card, /loading="eager"/);
  assert.match(card, /localizedOptionalText/);
  assert.doesNotMatch(card, /loading="lazy"/);
});

test("Product detail page delivers interactive gallery, clickable variant cards, quantity stepper, reviews, and related products", () => {
  const pdp = read("src/app/shop/[slug]/page.tsx");
  const interactive = read("src/components/commerce/product-detail-interactive.tsx");

  assert.match(pdp, /product-detail-v2/);
  assert.match(pdp, /max-w-\[1440px\]/);
  assert.match(pdp, /<ProductDetailGallery/);
  assert.match(pdp, /<ProductVariantPicker/);
  assert.match(pdp, /Product specifications/);
  assert.match(pdp, /You may also like/);
  assert.match(pdp, /commerce-purchase-panel/);
  assert.match(pdp, /commerce-add-form commerce-add-form-polished/);
  assert.match(pdp, /commerce-add-cart-button/);
  assert.match(pdp, /commerce-purchase-support/);
  assert.match(pdp, /commerce-trust-list commerce-trust-list-polished/);

  assert.match(interactive, /export function ProductDetailGallery/);
  assert.match(interactive, /export function ProductVariantPicker/);
  assert.match(interactive, /name="variantId"/);
  assert.match(interactive, /name="quantity"/);
  assert.match(interactive, /Subtotal/);
});
