import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const css = fs.readFileSync("src/app/globals.css", "utf8");
const orderPage = fs.readFileSync("src/app/admin/commerce/orders/[orderId]/page.tsx", "utf8");
const refundRoute = fs.readFileSync("src/app/api/admin/commerce/refunds/[refundId]/route.ts", "utf8");

test("V11.10 aligns order item body content with its card heading", () => {
  assert.match(css, /Holy Life V11\.10 - order detail card inset consistency/);
  assert.match(css, /\.commerce-order-items-polished > article[\s\S]*padding-left: 24px/);
  assert.match(css, /\.commerce-order-items-polished > article[\s\S]*padding-right: 24px/);
});

test("V11.10 gives refund and delivery bodies consistent card insets", () => {
  assert.match(css, /\.commerce-refund-list[\s\S]*padding: 0 24px 16px/);
  assert.match(css, /\.commerce-delivery-card[\s\S]*padding: 0 24px 18px/);
});

test("V11.10 preserves compact mobile insets", () => {
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*\.commerce-refund-list[\s\S]*padding: 0 16px 14px/);
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*\.commerce-delivery-card[\s\S]*padding: 0 16px 16px/);
});

test("order detail finance reconciliation remains visible and read-only", () => {
  assert.match(orderPage, /Verified paid/);
  assert.match(orderPage, /Refunded/);
  assert.match(orderPage, /Net paid/);
  assert.doesNotMatch(orderPage, /\/api\/admin\/finance\/payments\/record/);
});

test("V11.6 refund route remains intact", () => {
  assert.match(refundRoute, /financeRefundAlreadyRecorded = Math\.min\(refundedAmount, requestAmount\)/);
  assert.match(refundRoute, /financeRefundRecorded = remainingRefundAmount/);
});
