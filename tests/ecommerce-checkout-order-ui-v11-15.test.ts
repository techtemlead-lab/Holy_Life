import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("checkout summary uses total cart units instead of product-line count", () => {
  const checkout = read("src/app/checkout/page.tsx");
  assert.match(checkout, /const totalUnits = items\.reduce\(\(sum, item\) => sum \+ item\.quantity, 0\)/);
  assert.match(checkout, /uiText\(locale, "checkout\.units"\)/);
  assert.match(checkout, /format\(totalUnits\)/);
  assert.match(checkout, /uiText\(locale, "checkout\.productLines"\)/);
  assert.match(checkout, /format\(items\.length\)/);
  assert.doesNotMatch(checkout, /uiText\(locale, "checkout\.items"\)[\s\S]{0,200}format\(items\.length\)/);
});

test("checkout preserves the existing commerce endpoint with COD, manual TrxID payment, and online gateways", () => {
  const checkout = read("src/app/checkout/page.tsx");
  const payment = read("src/components/commerce/checkout-payment-fields.tsx");
  assert.match(checkout, /action="\/api\/commerce\/checkout"/);
  assert.match(checkout, /CheckoutPaymentFields/);
  assert.match(payment, /name="paymentMethod"/);
  assert.match(payment, /value="CASH_ON_DELIVERY"/);
  assert.match(payment, /value="MANUAL_PAYMENT"/);
  assert.match(payment, /name="manualPaymentMethod"/);
  assert.match(payment, /name="manualPaymentReference"/);
  assert.match(payment, /value="ONLINE_GATEWAY"/);
});

test("order confirmation is a public-shell page with real order summary data", () => {
  const success = read("src/app/order-success/page.tsx");
  assert.match(success, /<PublicShell>/);
  assert.match(success, /include: \{ shippingMethod: true, items: true \}/);
  assert.match(success, /order\.paymentStatus/);
  assert.match(success, /order\.paymentMethod/);
  assert.match(success, /order\.grandTotal/);
  assert.match(success, /order\.shippingTotal/);
  assert.match(success, /order\?\.items\.reduce/);
  assert.match(success, /orderSuccess\.stepReviewTitle/);
  assert.match(success, /href="\/dashboard\/shopping\/orders"/);
});

test("V11.15 checkout and order confirmation use responsive Tailwind layouts with dark-mode tokens", () => {
  const checkout = read("src/app/checkout/page.tsx");
  const payment = read("src/components/commerce/checkout-payment-fields.tsx");
  const success = read("src/app/order-success/page.tsx");
  assert.match(checkout, /grid-cols-1 items-start gap-6 lg:grid-cols-\[minmax\(0,1fr\)_380px\]/);
  assert.match(payment, /dark:bg-teal-950\/25/);
  assert.match(success, /grid-cols-1 items-start gap-6 lg:grid-cols-\[minmax\(0,1\.35fr\)_minmax\(0,0\.85fr\)\]/);
  assert.match(success, /dark:from-emerald-950\/35/);
});
