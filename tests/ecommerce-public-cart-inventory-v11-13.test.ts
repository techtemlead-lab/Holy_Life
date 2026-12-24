import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("public header exposes a persistent server-backed cart shortcut", () => {
  const shell = read("src/components/layout/public-shell.tsx");
  const queries = read("src/lib/commerce/queries.ts");
  assert.match(shell, /getCartQuantity/);
  assert.match(shell, /href="\/cart"/);
  assert.match(shell, /<Badge/);
  assert.match(shell, /absolute -right-1\.5 -top-1\.5/);
  assert.match(queries, /export async function getCartQuantity\(userId: string\): Promise<number>/);
  assert.match(queries, /items\.reduce\(\(total, item\) => total \+ item\.quantity, 0\)/);
});

test("product add success exposes a direct View cart action", () => {
  const product = read("src/app/shop/[slug]/page.tsx");
  assert.match(product, /role="status"/);
  assert.match(product, /href="\/cart"/);
  assert.match(product, /uiText\(locale, "commerce\.viewCart"\)/);
});

test("cart has explicit update, remove, unit price, line total and responsive summary surfaces", () => {
  const cart = read("src/components/commerce/cart-view.tsx");
  assert.match(cart, /totalUnits = items\.reduce/);
  assert.match(cart, /uiText\(locale, "cart\.unitPrice"\)/);
  assert.match(cart, /uiText\(locale, "cart\.lineTotal"\)/);
  assert.match(cart, /uiText\(locale, "cart\.remove"\)/);
  assert.match(cart, /name="quantity" type="hidden" value="0"/);
  assert.match(cart, /lg:sticky lg:top-24/);
  assert.match(cart, /grid-cols-1 items-start gap-6 lg:grid-cols-\[minmax\(0,1fr\)_360px\]/);
});

test("checkout stays inside the public shell for consistent shop navigation", () => {
  const checkout = read("src/app/checkout/page.tsx");
  assert.match(checkout, /import \{ PublicShell \} from "@\/components\/layout\/public-shell"/);
  assert.match(checkout, /<PublicShell>/);
  assert.match(checkout, /max-w-7xl px-4 py-8/);
});

test("low-stock threshold is explicitly preserved on default and additional variant writes", () => {
  const productCreate = read("src/app/api/admin/commerce/products/route.ts");
  const variantCreate = read("src/app/api/admin/commerce/products/[productId]/variants/route.ts");
  const variantUpdate = read("src/app/api/admin/commerce/products/[productId]/variants/[variantId]/route.ts");

  for (const source of [productCreate, variantCreate, variantUpdate]) {
    assert.match(source, /const lowStockAt = nonNegativeInteger\(form, "lowStockAt", 5\)/);
    assert.match(source, /lowStockAt,/);
  }

  assert.match(productCreate, /Low-stock threshold was not persisted with the default variant/);
  assert.match(variantCreate, /Low-stock threshold was not persisted with the variant/);
  assert.match(variantUpdate, /Low-stock threshold was not persisted while updating the variant/);
});

test("commerce low-stock metric respects each variant threshold instead of hardcoding five", () => {
  const queries = read("src/lib/commerce/queries.ts");
  assert.match(queries, /select: \{ stockOnHand: true, lowStockAt: true \}/);
  assert.match(queries, /variant\.stockOnHand <= variant\.lowStockAt/);
  assert.doesNotMatch(queries, /productVariant\.count\(\{ where: \{ isActive: true, stockOnHand: \{ lte: 5 \}/);
});

test("cart labels remain bilingual", () => {
  const dictionary = read("src/lib/i18n/dictionary.ts");
  assert.match(dictionary, /"cart\.remove": "Remove"/);
  assert.match(dictionary, /"cart\.remove": "সরান"/);
  assert.match(dictionary, /"cart\.unitPrice": "Unit price"/);
  assert.match(dictionary, /"cart\.unitPrice": "একক মূল্য"/);
});
