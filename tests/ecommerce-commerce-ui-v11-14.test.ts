import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("product purchase area uses the grouped Tailwind commerce UI", () => {
  const product = read("src/app/shop/[slug]/page.tsx");
  assert.match(product, /action="\/api\/commerce\/cart\/add"/);
  assert.match(product, /ProductVariantPicker/);
  assert.match(product, /SaveButton/);
  assert.match(product, /Protected online checkout/);
  assert.match(product, /aria-live="polite"/);
  assert.match(product, /href="\/cart"/);
});

test("cart visual polish keeps update and remove semantics intact", () => {
  const cart = read("src/components/commerce/cart-view.tsx");
  assert.match(cart, /grid-cols-1 items-start gap-6 lg:grid-cols-\[minmax\(0,1fr\)_360px\]/);
  assert.match(cart, /action="\/api\/commerce\/cart\/update"/);
  assert.match(cart, /name="quantity" type="hidden" value="0"/);
  assert.match(cart, /href="\/checkout"/);
});

test("single item copy is grammatically correct in English without changing Bangla copy", () => {
  const cart = read("src/components/commerce/cart-view.tsx");
  assert.match(cart, /totalUnits === 1 \? "item" : uiText\(locale, "cart\.totalItems"\)/);
  assert.match(cart, /locale === "bn"/);
});

test("purchase and cart surfaces provide responsive and dark-mode Tailwind styling", () => {
  const product = read("src/app/shop/[slug]/page.tsx");
  const cart = read("src/components/commerce/cart-view.tsx");
  assert.match(product, /dark:bg-emerald-950\/40/);
  assert.match(product, /sm:text-left|flex-wrap/);
  assert.match(cart, /sm:grid-cols-\[96px_minmax\(0,1fr\)_auto\]/);
  assert.match(cart, /dark:text-emerald-400/);
});
