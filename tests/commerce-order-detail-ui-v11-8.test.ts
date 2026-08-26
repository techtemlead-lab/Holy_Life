import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const orderPage = fs.readFileSync("src/app/admin/commerce/orders/[orderId]/page.tsx", "utf8");
const refundRoute = fs.readFileSync("src/app/api/admin/commerce/refunds/[refundId]/route.ts", "utf8");
const css = fs.readFileSync("src/app/globals.css", "utf8");

test("order detail uses the canonical CommerceOrder finance reference", () => {
  assert.match(orderPage, /domain_referenceType_referenceId/);
  assert.match(orderPage, /domain: "COMMERCE"/);
  assert.match(orderPage, /referenceType: "CommerceOrder"/);
  assert.doesNotMatch(orderPage, /referenceType: "ORDER"/);
});

test("order detail uses independent main and side stacks to remove dead whitespace", () => {
  assert.match(orderPage, /commerce-order-workspace/);
  assert.match(orderPage, /commerce-order-main-stack/);
  assert.match(orderPage, /commerce-order-side-stack/);
  assert.match(css, /\.commerce-order-workspace/);
  assert.match(css, /grid-template-columns: minmax\(0, 1fr\) minmax\(320px, 360px\)/);
});

test("delivery address is structured instead of rendered as raw JSON", () => {
  assert.match(orderPage, /commerce-delivery-grid/);
  assert.match(orderPage, /addressLine1/);
  assert.match(orderPage, /postalCode/);
  assert.doesNotMatch(orderPage, /JSON\.stringify\(order\.shippingAddress/);
});

test("timeline and refund terminal summaries have dedicated polished layouts", () => {
  assert.match(orderPage, /commerce-order-timeline-list/);
  assert.match(orderPage, /commerce-refund-row is-terminal/);
  assert.match(orderPage, /Refund closed/);
  assert.match(css, /\.commerce-order-timeline-list/);
  assert.match(css, /\.commerce-refund-terminal-meta/);
});

test("finance reconciliation stays read-only on the order detail page", () => {
  assert.match(orderPage, /Verified paid/);
  assert.match(orderPage, /Refunded/);
  assert.match(orderPage, /Net paid/);
  assert.doesNotMatch(orderPage, /\/api\/admin\/finance\/payments\/record/);
});

test("V11.6 refund reconciliation API remains unchanged in behavior", () => {
  assert.match(refundRoute, /referenceType: "CommerceOrder"/);
  assert.match(refundRoute, /financeRefundAlreadyRecorded = Math\.min\(refundedAmount, requestAmount\)/);
  assert.match(refundRoute, /financeRefundRecorded = remainingRefundAmount/);
});
