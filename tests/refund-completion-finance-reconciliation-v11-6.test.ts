import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const routePath = path.join(
  process.cwd(),
  "src/app/api/admin/commerce/refunds/[refundId]/route.ts",
);
const source = fs.readFileSync(routePath, "utf8");

test("refund completion accepts a finance account that is already fully refunded", () => {
  assert.match(source, /select: \{ id: true, paidAmount: true, refundedAmount: true \}/);
  assert.doesNotMatch(
    source,
    /existing\.order\.status !== "DELIVERED" \|\| existing\.order\.paymentStatus !== "PAID"/,
  );
  assert.match(source, /paidAmount \+ tolerance < orderTotal/);
  assert.match(source, /remainingRefundAmount = Math\.max\(0, requestAmount - refundedAmount\)/);
  assert.match(source, /if \(remainingRefundAmount > tolerance\)/);
});

test("refund completion keeps duplicate and over-refund guards", () => {
  assert.match(source, /status: "COMPLETED", id: \{ not: existing\.id \}/);
  assert.match(source, /Verified refunds already exceed this refund request amount\./);
  assert.match(source, /Refund exceeds the verified net paid amount\./);
});

test("refund completion does not require a second finance transaction when already settled", () => {
  assert.match(source, /financeRefundAlreadyRecorded = Math\.min\(refundedAmount, requestAmount\)/);
  assert.match(source, /financeRefundRecorded = remainingRefundAmount/);
  assert.match(source, /result\.changed && result\.refund\.status === "COMPLETED"/);
  assert.match(source, /data: \{ status: "REFUNDED", paymentStatus: "REFUNDED", updatedById: session\.user\.id \}/);
});
