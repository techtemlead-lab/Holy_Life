import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  computeOrderTrackingProgress,
  formatDateInputValue,
  normalizeOrderCode,
  orderCredentialMatches,
  parseEstimatedDeliveryDate,
  phonesMatch,
  safeAdminOrdersReturnPath,
  sanitizeTrackingUrl,
} from "../src/lib/commerce/tracking";

test("normalizeOrderCode trims, uppercases, and strips spaces", () => {
  assert.equal(normalizeOrderCode("  hl-20261217-eb83ff "), "HL-20261217-EB83FF");
  assert.equal(normalizeOrderCode("hl 2026 1217"), "HL20261217");
  assert.equal(normalizeOrderCode(""), "");
});

test("phonesMatch supports Bangladesh prefixes and formatted numbers", () => {
  assert.equal(phonesMatch("01700000000", "01700-000000"), true);
  assert.equal(phonesMatch("01700000000", "+8801700000000"), true);
  assert.equal(phonesMatch("+880 1700-000000", "8801700000000"), true);
  assert.equal(phonesMatch("01700000000", "01800000000"), false);
  assert.equal(phonesMatch("01700000000", "0170"), false);
});

test("sanitizeTrackingUrl allows only http/https URLs", () => {
  assert.equal(sanitizeTrackingUrl(""), null);
  assert.equal(sanitizeTrackingUrl("   "), null);
  assert.equal(
    sanitizeTrackingUrl("https://steadfast.com.bd/t/ABC123"),
    "https://steadfast.com.bd/t/ABC123",
  );
  assert.equal(
    sanitizeTrackingUrl("http://example.com/track?id=1"),
    "http://example.com/track?id=1",
  );
  assert.throws(() => sanitizeTrackingUrl("javascript:alert(1)"));
  assert.throws(() => sanitizeTrackingUrl("ftp://example.com/file"));
  assert.throws(() => sanitizeTrackingUrl("not-a-url"));
});

test("parseEstimatedDeliveryDate and formatDateInputValue round-trip dates", () => {
  assert.equal(parseEstimatedDeliveryDate(""), null);
  const parsed = parseEstimatedDeliveryDate("2026-12-25");
  assert.ok(parsed instanceof Date);
  assert.equal(formatDateInputValue(parsed), "2026-12-25");
  assert.throws(() => parseEstimatedDeliveryDate("not-a-date"));
});

test("computeOrderTrackingProgress maps lifecycle stages accurately", () => {
  const pending = computeOrderTrackingProgress("PENDING");
  assert.equal(pending.currentIndex, 0);
  assert.equal(pending.percent, 20);
  assert.equal(pending.isTerminalNegative, false);

  const shipped = computeOrderTrackingProgress("SHIPPED");
  assert.equal(shipped.currentIndex, 3);
  assert.equal(shipped.percent, 80);

  const delivered = computeOrderTrackingProgress("DELIVERED");
  assert.equal(delivered.isDelivered, true);
  assert.equal(delivered.percent, 100);

  const cancelled = computeOrderTrackingProgress("CANCELLED");
  assert.equal(cancelled.isTerminalNegative, true);
  assert.equal(cancelled.currentIndex, -1);
});

test("safeAdminOrdersReturnPath rejects open redirects", () => {
  const fallback = "/admin/commerce/orders/abc";
  assert.equal(safeAdminOrdersReturnPath("/admin/commerce/orders?status=SHIPPED", fallback), "/admin/commerce/orders?status=SHIPPED");
  assert.equal(safeAdminOrdersReturnPath("/super-admin/departments/commerce", fallback), "/super-admin/departments/commerce");
  assert.equal(safeAdminOrdersReturnPath("//evil.example/phish", fallback), fallback);
  assert.equal(safeAdminOrdersReturnPath("https://evil.example/phish", fallback), fallback);
  assert.equal(safeAdminOrdersReturnPath("/dashboard", fallback), fallback);
});

test("admin status route guards permissions, same-origin, audit log, and tracking notifications", () => {
  const route = fs.readFileSync("src/app/api/admin/commerce/orders/[orderId]/status/route.ts", "utf8");
  assert.match(route, /assertSameOrigin\(request\)/);
  assert.match(route, /commerce\.orders\.order\.update-status/);
  assert.match(route, /safeAdminOrdersReturnPath/);
  assert.match(route, /intent === "tracking"/);
  assert.match(route, /updateOrderTracking\(/);
  assert.match(route, /action: "UPDATE"/);
  assert.match(route, /type: "TRACKING_UPDATE"/);
  assert.match(route, /STATUS_CHANGE/);
  assert.match(route, /createDashboardNotification\(/);
  assert.match(route, /#tracking/);
});

test("public track API and customer/admin UI pages expose end-to-end order tracking", () => {
  const trackApi = fs.readFileSync("src/app/api/orders/track/route.ts", "utf8");
  const trackPage = fs.readFileSync("src/app/track-order/page.tsx", "utf8");
  const trackerUi = fs.readFileSync("src/components/commerce/order-tracker.tsx", "utf8");
  const adminList = fs.readFileSync("src/components/commerce/admin-order-list.tsx", "utf8");
  const adminDetail = fs.readFileSync("src/app/admin/commerce/orders/[orderId]/page.tsx", "utf8");
  const customerList = fs.readFileSync("src/components/commerce/order-list.tsx", "utf8");
  const customerDetail = fs.readFileSync("src/app/dashboard/shopping/orders/detail/page.tsx", "utf8");
  const publicShell = fs.readFileSync("src/components/layout/public-shell.tsx", "utf8");

  assert.match(trackApi, /lookupOrderTracking/);
  assert.match(trackApi, /Cache-Control.*no-store/);
  assert.match(trackPage, /<OrderTracker/);
  assert.match(trackerUi, /\/api\/orders\/track/);
  assert.match(trackerUi, /computeOrderTrackingProgress/);
  assert.match(adminList, /Move to/);
  assert.match(adminList, /\/api\/admin\/commerce\/orders\/\$\{order\.id\}\/status/);
  assert.match(adminList, /PIPELINE_FILTERS/);
  assert.match(adminDetail, /name="intent" type="hidden" value="tracking"/);
  assert.match(adminDetail, /Save tracking details/);
  assert.match(adminDetail, /holy-life-couriers/);
  assert.match(customerList, /Track by code/);
  assert.match(customerList, /Track order/);
  assert.match(customerList, /#tracking/);
  assert.match(customerDetail, /id="tracking"/);
  assert.match(customerDetail, /Open public tracker/);
  assert.match(publicShell, /href="\/track-order"/);
  assert.match(publicShell, /title=\{locale === "bn" \? "অর্ডার ট্র্যাক করুন" : "Track order"\}/);
  assert.match(publicShell, /PackageSearch/);

  const mobileMenu = fs.readFileSync("src/components/layout/public-mobile-menu.tsx", "utf8");
  assert.match(mobileMenu, /href="\/track-order"/);
  assert.match(mobileMenu, /PackageSearch/);

  const panelShell = fs.readFileSync("src/components/layout/panel-shell.tsx", "utf8");
  assert.match(panelShell, /surface === "dashboard"/);
  assert.match(panelShell, /href="\/track-order"/);
  assert.match(panelShell, /PackageSearch/);
  assert.match(publicShell, /inline-flex size-9 shrink-0 items-center justify-center/);
});

test("orderCredentialMatches accepts matching phone or case-insensitive email", () => {
  const order = { customerPhone: "01700000000", customerEmail: "Patient@Example.com" };
  assert.equal(orderCredentialMatches(order, "+8801700000000"), true);
  assert.equal(orderCredentialMatches(order, "patient@example.com"), true);
  assert.equal(orderCredentialMatches(order, "  PATIENT@EXAMPLE.COM "), true);
  assert.equal(orderCredentialMatches(order, "other@example.com"), false);
  assert.equal(orderCredentialMatches({ customerPhone: "01700000000", customerEmail: null }, "patient@example.com"), false);
  assert.equal(orderCredentialMatches(order, "   "), false);
});
