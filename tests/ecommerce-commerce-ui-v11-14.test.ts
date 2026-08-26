import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("product purchase area uses the V11.14 grouped commerce UI", () => {
  const product = read("src/app/shop/[slug]/page.tsx");
  assert.match(product, /commerce-purchase-panel/);
  assert.match(product, /commerce-add-form commerce-add-form-polished/);
  assert.match(product, /commerce-add-cart-button/);
  assert.match(product, /commerce-purchase-support/);
  assert.match(product, /commerce-trust-list commerce-trust-list-polished/);
  assert.match(product, /aria-live="polite"/);
  assert.match(product, /href="\/cart"/);
});

test("cart visual polish keeps update and remove semantics intact", () => {
  const cart = read("src/components/commerce/cart-view.tsx");
  assert.match(cart, /className="commerce-cart-card"/);
  assert.match(cart, /commerce-quantity-form commerce-quantity-form-polished/);
  assert.match(cart, /action="\/api\/commerce\/cart\/update"/);
  assert.match(cart, /name="quantity" type="hidden" value="0"/);
  assert.match(cart, /commerce-cart-checkout-button/);
});

test("single item copy is grammatically correct in English without changing Bangla copy", () => {
  const cart = read("src/components/commerce/cart-view.tsx");
  assert.match(cart, /totalUnits === 1 \? "item" : uiText\(locale, "cart\.totalItems"\)/);
  assert.match(cart, /locale === "bn"/);
});

test("V11.14 CSS is scoped to purchase and cart surfaces with responsive and dark rules", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /Holy Life V11\.14 - commerce purchase and cart visual polish only/);
  assert.match(css, /\.commerce-purchase-panel/);
  assert.match(css, /\.commerce-add-form\.commerce-add-form-polished/);
  assert.match(css, /\.commerce-cart-card/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*\.commerce-purchase-panel/);
  assert.match(css, /html\[data-theme="dark"\] \.commerce-purchase-panel/);
});
