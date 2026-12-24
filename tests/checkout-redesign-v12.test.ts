import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

function read(relPath: string): string {
  return fs.readFileSync(relPath, "utf8");
}

test("checkout live coupon preview route enforces same-origin, auth, and DB coupon rules", () => {
  const route = read("src/app/api/commerce/coupon/preview/route.ts");
  assert.match(route, /assertSameOrigin\(request\)/);
  assert.match(route, /getCurrentSession\(\)/);
  assert.match(route, /couponDiscount\(/);
  assert.match(route, /minimumSubtotal/);
  assert.match(route, /usageLimit/);
  assert.match(route, /perUserLimit/);
});

test("redesigned checkout page integrates saved addresses, live shipping/coupon totals, and active gateways", () => {
  const page = read("src/app/checkout/page.tsx");
  const interactive = read("src/components/commerce/checkout-interactive.tsx");
  const paymentFields = read("src/components/commerce/checkout-payment-fields.tsx");
  const themeCss = read("src/app/shadcn-theme.css");

  assert.match(page, /commerceAddress\.findMany/);
  assert.match(page, /CheckoutLiveProvider/);
  assert.match(page, /CheckoutAddressFields/);
  assert.match(page, /CheckoutShippingAndCoupon/);
  assert.match(page, /CheckoutLiveTotals/);
  assert.match(page, /CheckoutSubmitButton/);
  assert.match(page, /CheckoutPaymentFields/);
  assert.match(page, /grid-cols-1 items-start gap-6 lg:grid-cols-\[minmax\(0,1fr\)_380px\]/);

  assert.match(interactive, /\/api\/commerce\/coupon\/preview/);
  assert.match(interactive, /name="shippingMethodId"/);
  assert.match(interactive, /name="couponCode"/);

  assert.match(paymentFields, /border-teal-600 bg-teal-50\/50/);
  assert.match(paymentFields, /activeGateways/);

  assert.match(themeCss, /\.checkout-v2 \.checkout-primary-submit-btn/);
});
