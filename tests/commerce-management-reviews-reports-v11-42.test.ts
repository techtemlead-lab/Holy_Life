import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("V11.42 coupons expose create, edit and safe activate/deactivate management", () => {
  const page = read("src/app/admin/commerce/coupons/page.tsx");
  const createRoute = read("src/app/api/admin/commerce/coupons/route.ts");
  const updateRoute = read("src/app/api/admin/commerce/coupons/[couponId]/route.ts");

  assert.match(page, /Add coupon/);
  assert.match(page, /action=\{`\/api\/admin\/commerce\/coupons\/\$\{coupon\.id\}`\}/);
  assert.match(page, /managed-record-edit-label/);
  assert.match(page, /name="isActive"/);
  assert.match(page, /Historical redemptions remain auditable/);
  assert.match(createRoute, /isActive: String\(form\.get\("isActive"\)\) === "true"/);
  assert.match(updateRoute, /action: "UPDATE"/);
  assert.match(updateRoute, /commerce\.catalog\.coupon\.manage/);
  assert.doesNotMatch(updateRoute, /\.delete\(/);
});

test("V11.42 shipping management makes create and edit controls discoverable", () => {
  const page = read("src/app/admin/commerce/settings/page.tsx");

  assert.match(page, /Create shipping method/);
  assert.match(page, /managed-record-edit-label/);
  assert.match(page, /action=\{`\/api\/admin\/commerce\/shipping\/\$\{method\.id\}`\}/);
  assert.match(page, /Methods in use/);
  assert.match(page, /linked order\(s\)/);
  assert.match(page, /Save shipping method/);
});

test("V11.42 review moderation adds searchable filters, metrics and server pagination", () => {
  const page = read("src/app/admin/commerce/reviews/page.tsx");
  const css = read("src/app/globals.css");

  assert.match(page, /ManagementSearch/);
  assert.match(page, /Filter reviews by status/);
  assert.match(page, /Filter reviews by rating/);
  assert.match(page, /PAGE_SIZE = 20/);
  assert.match(page, /skip: \(currentPage - 1\) \* PAGE_SIZE/);
  assert.match(page, /Average rating/);
  assert.match(page, /commerce-review-admin-card/);
  assert.match(page, />Save(?: status)?<\/button>/);
  assert.match(css, /\.commerce-review-admin-list \{[\s\S]*padding: 14px 18px 18px/);
  assert.match(css, /\.commerce-review-admin-list \.commerce-review-admin-card \{[\s\S]*padding: 17px 18px/);
});

test("V11.42 commerce reporting includes order, verified finance, refund, coupon and review signals", () => {
  const page = read("src/app/admin/commerce/reports/page.tsx");
  const css = read("src/app/globals.css");

  assert.match(page, /AutoFilterForm/);
  assert.match(page, /Reporting period/);
  assert.match(page, /Last 7 days/);
  assert.match(page, /Last 30 days/);
  assert.match(page, /Last 90 days/);
  assert.match(page, /Payment & finance performance/);
  assert.match(page, /type: "PAYMENT"/);
  assert.match(page, /type: "REFUND"/);
  assert.match(page, /account: \{ is: \{ domain: "COMMERCE" \} \}/);
  assert.match(page, /Current outstanding/);
  assert.match(page, /Coupon performance/);
  assert.match(page, /couponRedemption\.groupBy/);
  assert.match(page, /Customer review signal/);
  assert.match(page, /commerceOrder\.groupBy/);
  assert.match(page, /Payment status/);
  assert.match(css, /\.commerce-report-list-card \.commerce-ranked-list \{[\s\S]*padding: 5px 18px 8px/);
});

test("V11.42 keeps database schema unchanged", () => {
  const schema = read("prisma/schema.prisma");
  assert.match(schema, /model Coupon \{/);
  assert.match(schema, /model ShippingMethod \{/);
  assert.match(schema, /model ProductReview \{/);
});
