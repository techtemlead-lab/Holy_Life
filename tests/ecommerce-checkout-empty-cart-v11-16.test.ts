import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("empty cart exits checkout before delivery and payment controls render", () => {
  const checkout = read("src/app/checkout/page.tsx");
  const guardIndex = checkout.indexOf("if (items.length === 0)");
  const checkoutFormIndex = checkout.indexOf('action="/api/commerce/checkout"');

  assert.notEqual(guardIndex, -1);
  assert.notEqual(checkoutFormIndex, -1);
  assert.ok(guardIndex < checkoutFormIndex);
  assert.match(checkout, /<EmptyState/);
  assert.match(checkout, /uiText\(locale, "cart\.emptyTitle"\)/);
  assert.match(checkout, /uiText\(locale, "cart\.emptyDescription"\)/);
  assert.match(checkout, /uiText\(locale, "cart\.browseProducts"\)/);
  assert.match(checkout, /href="\/cart"/);
  assert.match(checkout, /href="\/shop"/);
});

test("non-empty checkout keeps V11.15 business endpoint and payment component unchanged", () => {
  const checkout = read("src/app/checkout/page.tsx");
  assert.match(checkout, /action="\/api\/commerce\/checkout"/);
  assert.match(checkout, /CheckoutPaymentFields/);
  assert.match(checkout, /disabled=\{!items\.length \|\| !shipping\.length\}/);
  assert.match(checkout, /const totalUnits = items\.reduce\(\(sum, item\) => sum \+ item\.quantity, 0\)/);
});
