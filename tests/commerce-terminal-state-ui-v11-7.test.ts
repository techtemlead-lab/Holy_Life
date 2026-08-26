import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const statusSource = fs.readFileSync("src/lib/commerce/status.ts", "utf8");
const orderPage = fs.readFileSync("src/app/admin/commerce/orders/[orderId]/page.tsx", "utf8");
const refundRoute = fs.readFileSync("src/app/api/admin/commerce/refunds/[refundId]/route.ts", "utf8");
const css = fs.readFileSync("src/app/globals.css", "utf8");

test("commerce status helpers expose authoritative next transitions", () => {
  assert.match(statusSource, /availableOrderTransitions\(status: CommerceOrderState\)/);
  assert.match(statusSource, /availableRefundTransitions\(status: RefundState\)/);
  assert.match(statusSource, /REFUNDED: \[\]/);
  assert.match(statusSource, /COMPLETED: \[\]/);
});

test("refunded and delivered orders do not expose misleading generic status controls", () => {
  assert.match(orderPage, /availableOrderTransitions\(orderState\)\.filter\(\(status\) => status !== "REFUNDED"\)/);
  assert.match(orderPage, /orderTransitions\.length > 0/);
  assert.match(orderPage, /Workflow closed/);
  assert.doesNotMatch(orderPage, /defaultValue=\{order\.status\}[\s\S]*<option>PENDING<\/option>/);
});

test("terminal refunds render read-only while active refunds use only valid transitions", () => {
  assert.match(orderPage, /availableRefundTransitions\(refundState\)/);
  assert.match(orderPage, /refundTransitions\.length === 0/);
  assert.match(orderPage, /commerce-refund-row is-terminal/);
  assert.match(orderPage, /No resolution note recorded\./);
});

test("order detail exposes finance reconciliation without adding a finance mutation", () => {
  assert.match(orderPage, /paidAmount: true/);
  assert.match(orderPage, /refundedAmount: true/);
  assert.match(orderPage, /const netPaid = paymentAccount/);
  assert.match(orderPage, /Verified paid/);
  assert.match(orderPage, /Refunded/);
  assert.match(orderPage, /Net paid/);
  assert.doesNotMatch(orderPage, /\/api\/admin\/finance\/payments\/record/);
});

test("V11.6 refund reconciliation remains intact", () => {
  assert.match(refundRoute, /financeRefundAlreadyRecorded = Math\.min\(refundedAmount, requestAmount\)/);
  assert.match(refundRoute, /financeRefundRecorded = remainingRefundAmount/);
  assert.match(refundRoute, /result\.changed && result\.refund\.status === "COMPLETED"/);
});

test("V11.7 terminal-state UI has responsive styling", () => {
  assert.match(css, /Holy Life V11\.7 - commerce terminal state hardening/);
  assert.match(css, /\.commerce-terminal-state/);
  assert.match(css, /\.commerce-finance-summary/);
  assert.match(css, /\.commerce-refund-row\.is-terminal/);
});
