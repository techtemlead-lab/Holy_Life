import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  normalizeTransactionReference,
  validateManualTransactionReference,
} from "../src/lib/finance/validation";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

test("transaction reference normalization and validation enforce unique-ready TrxID rules", () => {
  assert.equal(normalizeTransactionReference("  bl 78k2 x9pq  "), "BL78K2X9PQ");
  assert.equal(normalizeTransactionReference("   "), null);
  assert.equal(normalizeTransactionReference(null), null);

  assert.deepEqual(validateManualTransactionReference("  bl78 k2x9pq ", "BKASH"), {
    raw: "BL78K2X9PQ",
    normalized: "BL78K2X9PQ",
  });

  // Cash allows empty reference
  assert.deepEqual(validateManualTransactionReference("", "CASH"), {
    raw: null,
    normalized: null,
  });

  // Non-cash rejects empty or too-short TrxIDs
  assert.throws(
    () => validateManualTransactionReference("", "BKASH"),
    /Transaction ID \(TrxID\) is required/,
  );
  assert.throws(
    () => validateManualTransactionReference("A1", "NAGAD"),
    /between 4 and 120 characters/,
  );
  assert.throws(
    () => validateManualTransactionReference("----", "ROCKET"),
    /at least 4 letters or numbers/,
  );
});

test("database schema and finance service enforce global Transaction ID uniqueness", () => {
  const schema = read("prisma/schema.prisma");
  assert.match(schema, /normalizedTransactionReference\s+String\?\s+@unique/);
  assert.doesNotMatch(schema, /\bpaymentAccess\b|\bcoursePaymentStatus\b/);

  const service = read("src/lib/finance/service.ts");
  assert.match(service, /export async function assertManualTransactionReferenceAvailable/);
  assert.match(service, /normalizedTransactionReference: validatedRef\.normalized/);
  assert.match(service, /nextNormalizedRef = null/);
  assert.match(service, /Every manual payment must use a unique Transaction ID\./);
  assert.match(service, /isUniqueTrxError/);
});

test("e-commerce checkout validates TrxID uniqueness before creating an order", () => {
  const checkoutRoute = read("src/app/api/commerce/checkout/route.ts");
  const assertIdx = checkoutRoute.indexOf("assertManualTransactionReferenceAvailable(");
  const checkoutCallIdx = checkoutRoute.indexOf("const order = await checkout(");
  assert.ok(assertIdx > 0, "Checkout route must check TrxID uniqueness");
  assert.ok(checkoutCallIdx > 0, "Checkout route must call checkout()");
  assert.ok(
    assertIdx < checkoutCallIdx,
    "TrxID uniqueness check must run BEFORE creating the order",
  );
  assert.match(checkoutRoute, /validateManualTransactionReference/);
  assert.match(checkoutRoute, /notifySuperAdmins/);

  const checkoutUi = read("src/components/commerce/checkout-payment-fields.tsx");
  assert.match(checkoutUi, /MANUAL_PAYMENT/);
  assert.match(checkoutUi, /name="manualPaymentMethod"/);
  assert.match(checkoutUi, /name="manualPaymentReference"/);
  assert.match(checkoutUi, /name="manualPaymentNote"/);
});

test("appointment and dashboard pay modal supports manual bKash/Nagad/Rocket TrxID submission", () => {
  const modal = read("src/components/appointments/appointment-pay-modal.tsx");
  assert.match(modal, /\/api\/dashboard\/payments\/submit/);
  assert.match(modal, /name="transactionReference"/);
  assert.match(modal, /name="method"/);
  assert.match(modal, /Manual \(bKash \/ Nagad\)/);
  assert.match(modal, /Submit TrxID for verification/);

  const submitRoute = read("src/app/api/dashboard/payments/submit/route.ts");
  assert.match(submitRoute, /assertSameOrigin\(request\)/);
  assert.match(submitRoute, /validateManualTransactionReference/);
  assert.match(submitRoute, /notifySuperAdmins/);
  assert.match(submitRoute, /\/dashboard\/shopping\/orders/);
});

test("admin can search by TrxID and verify/reject directly from Order, Appointment, and Manual Payment pages", () => {
  const queries = read("src/lib/finance/queries.ts");
  assert.match(queries, /transactionReference: \{ contains: search, mode: "insensitive" \}/);
  assert.match(queries, /normalizedTransactionReference: \{ contains: search\.replace/);

  const reviewCard = read("src/components/finance/manual-payment-review-card.tsx");
  assert.match(reviewCard, /Manual Payment &amp; Transaction ID Verification/);
  assert.match(reviewCard, /Verify &amp; Mark Paid/);
  assert.match(reviewCard, /value="VERIFIED"/);
  assert.match(reviewCard, /value="REJECTED"/);

  const orderPage = read("src/app/admin/commerce/orders/[orderId]/page.tsx");
  assert.match(orderPage, /<ManualPaymentReviewCard/);

  const apptPage = read("src/app/admin/healthcare/appointments/[appointmentId]/page.tsx");
  assert.match(apptPage, /<ManualPaymentReviewCard/);

  const apptList = read("src/components/appointments/admin-appointment-list.tsx");
  assert.match(apptList, /latestSubmission/);
  assert.match(apptList, /canVerifyPayment/);
  assert.match(apptList, /normalizedTransactionReference/);

  const apptWorkspace = read("src/components/clinical/appointments-workspace.tsx");
  assert.match(apptWorkspace, /latestSubmission\.transactionReference/);
  assert.match(apptWorkspace, /\/api\/admin\/finance\/transactions\//);
  assert.match(apptWorkspace, /value="VERIFIED"/);
  assert.match(apptWorkspace, /value="REJECTED"/);

  const orderList = read("src/components/commerce/admin-order-list.tsx");
  assert.match(orderList, /manualPaymentReference: \{ contains: q/);
  assert.match(orderList, /canVerifyFinance/);
  assert.match(orderList, /\/api\/admin\/finance\/transactions\//);

  const reviewRoute = read("src/app/api/admin/finance/transactions/[transactionId]/review/route.ts");
  assert.match(reviewRoute, /resolveSafeFinanceReturnTo/);
  assert.match(reviewRoute, /isAssignedDoctorForAppointment/);
  assert.match(reviewRoute, /current\.account\.domain === "HEALTHCARE"/);
  assert.match(reviewRoute, /current\.account\.referenceType === "Appointment"/);

  const deptAccess = read("src/lib/finance/department-access.ts");
  assert.match(deptAccess, /export function resolveSafeFinanceReturnTo/);
  assert.match(deptAccess, /candidate === "\/admin\/commerce\/orders"/);
  assert.match(deptAccess, /candidate === "\/admin\/healthcare\/appointments"/);
  assert.match(deptAccess, /candidate\.startsWith\("\/admin\/commerce\/orders\/"\)/);
  assert.match(deptAccess, /candidate\.startsWith\("\/admin\/healthcare\/appointments\/"\)/);

  const manualAccountsApi = read("src/app/api/admin/payment-gateways/manual-accounts/route.ts");
  assert.match(manualAccountsApi, /assertSameOrigin\(request\)/);
  assert.match(manualAccountsApi, /getCurrentSession/);
  assert.match(manualAccountsApi, /isSuperAdmin/);
});

test("assigned doctors can verify TrxIDs and mark their own appointments paid without touching other departments", () => {
  const doctorHelper = read("src/lib/finance/appointment-doctor-access.ts");
  assert.match(doctorHelper, /export async function isAssignedDoctorForAppointment/);
  assert.match(doctorHelper, /doctor: \{ userId \}/);

  const recordRoute = read("src/app/api/admin/finance/payments/record/route.ts");
  assert.match(recordRoute, /isAssignedDoctorForAppointment/);
  assert.match(recordRoute, /type === "PAYMENT"/);
  assert.match(recordRoute, /account\.domain === "HEALTHCARE"/);
  assert.match(recordRoute, /account\.referenceType === "Appointment"/);
  assert.match(recordRoute, /reconcilePaymentAccountForReference/);
  assert.match(recordRoute, /canFinanceDomainAction/);

  const apptList = read("src/components/appointments/admin-appointment-list.tsx");
  assert.match(apptList, /doctor: \{ select: \{ id: true, name: true, userId: true \} \}/);
  assert.match(apptList, /isAssignedDoctor/);
  assert.match(apptList, /canVerify: hasHealthcareVerify \|\| isAssignedDoctor/);
  assert.match(apptList, /canRecord: hasHealthcareRecord \|\| isAssignedDoctor/);

  const apptDetail = read("src/app/admin/healthcare/appointments/[appointmentId]/page.tsx");
  assert.match(apptDetail, /isAssignedDoctor/);
  assert.match(apptDetail, /canRecordPayment/);
  assert.match(apptDetail, /canVerifyPayment/);
  assert.match(apptDetail, /paymentAccountId=/);

  const apptWorkspace = read("src/components/clinical/appointments-workspace.tsx");
  assert.match(apptWorkspace, /Update payment status/);
  assert.match(apptWorkspace, /\/api\/admin\/finance\/payments\/record/);
  assert.match(apptWorkspace, /Confirm &amp; Mark Paid/);
  assert.match(apptWorkspace, /Copy TrxID/);

  const reviewCard = read("src/components/finance/manual-payment-review-card.tsx");
  assert.match(reviewCard, /CopyTrxButton/);
  assert.match(reviewCard, /Record \/ Mark Paid/);
  assert.match(reviewCard, /\/api\/admin\/finance\/payments\/record/);
});
