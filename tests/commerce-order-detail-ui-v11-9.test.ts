import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const css = fs.readFileSync("src/app/globals.css", "utf8");
const orderPage = fs.readFileSync("src/app/admin/commerce/orders/[orderId]/page.tsx", "utf8");
const refundRoute = fs.readFileSync("src/app/api/admin/commerce/refunds/[refundId]/route.ts", "utf8");

test("V11.9 groups item pricing into bounded aligned columns", () => {
  assert.match(css, /Holy Life V11\.9 - order detail density and alignment refinement/);
  assert.match(css, /grid-template-columns: minmax\(240px, 1fr\) 150px 150px/);
  assert.match(css, /\.commerce-order-item-quantity,[\s\S]*border-left: 1px solid/);
});

test("V11.9 gives timeline state and timestamp a stable non-clipping column", () => {
  assert.match(css, /grid-template-columns: 16px minmax\(205px, 225px\) minmax\(0, 1fr\)/);
  assert.match(css, /\.commerce-order-timeline-heading span[\s\S]*white-space: nowrap/);
});

test("terminal refunds use a compact two-column header with full-width resolution metadata", () => {
  assert.match(css, /\.commerce-refund-row\.is-terminal[\s\S]*grid-template-columns: minmax\(0, 1fr\) auto/);
  assert.match(css, /\.commerce-refund-row\.is-terminal \.commerce-refund-terminal-meta[\s\S]*grid-column: 1 \/ -1/);
});

test("delivery density is reduced without removing structured address rendering", () => {
  assert.match(css, /\.commerce-delivery-grid > div[\s\S]*padding: 6px 0/);
  assert.match(orderPage, /commerce-delivery-grid/);
  assert.doesNotMatch(orderPage, /JSON\.stringify\(order\.shippingAddress/);
});

test("finance reconciliation remains visible and read-only", () => {
  assert.match(orderPage, /Verified paid/);
  assert.match(orderPage, /Refunded/);
  assert.match(orderPage, /Net paid/);
  assert.doesNotMatch(orderPage, /\/api\/admin\/finance\/payments\/record/);
});

test("V11.6 refund completion route remains intact", () => {
  assert.match(refundRoute, /financeRefundAlreadyRecorded = Math\.min\(refundedAmount, requestAmount\)/);
  assert.match(refundRoute, /financeRefundRecorded = remainingRefundAmount/);
});
