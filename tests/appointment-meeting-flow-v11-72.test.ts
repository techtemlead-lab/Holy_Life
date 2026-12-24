import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("V11.72 member appointment detail and booking success clarify in-person clinic visit and link payments & signed prescriptions", () => {
  const detail = read("src/app/dashboard/healthcare/appointments/[view]/page.tsx");
  const success = read("src/app/appointment/success/page.tsx");

  assert.match(detail, /How to meet your doctor/);
  assert.match(detail, /member-visit-steps/);
  assert.match(detail, /href="\/dashboard\/payments"/);
  assert.match(detail, /\/dashboard\/healthcare\/prescriptions\/\$\{rx\.id\}/);
  assert.match(detail, /View health records/);
  assert.match(detail, /@\/components\/ui\/card/);

  assert.match(success, /\/dashboard\/healthcare\/appointments\/\$\{appointment\.id\}/);
  assert.match(success, /href="\/dashboard\/payments"/);
});

test("V11.72 appointment booking, cancel, reschedule, and admin creation send reciprocal notifications and sync payment accounts", () => {
  const book = read("src/app/api/appointments/book/route.ts");
  const cancel = read("src/app/api/dashboard/appointments/[appointmentId]/cancel/route.ts");
  const reschedule = read("src/app/api/admin/healthcare/appointments/[appointmentId]/reschedule/route.ts");
  const adminCreate = read("src/app/api/admin/healthcare/appointments/route.ts");

  assert.match(book, /appointment\.doctor\.userId/);
  assert.match(book, /doctor-created/);
  assert.match(book, /ensurePaymentAccount\(/);

  assert.match(cancel, /createDashboardNotification/);
  assert.match(cancel, /cancelled-by-patient/);

  assert.match(reschedule, /createDashboardNotification/);
  assert.match(reschedule, /Appointment rescheduled/);

  assert.match(adminCreate, /createDashboardNotification/);
  assert.match(adminCreate, /ensurePaymentAccount\(/);
});

test("V11.72 member payments and appointment detail reflect compact row invoice view and pending verification", () => {
  const payments = read("src/app/dashboard/payments/page.tsx");
  const detail = read("src/app/dashboard/healthcare/appointments/[view]/page.tsx");

  assert.match(payments, /title="Payments & (?:invoices|receipts)"/);
  assert.match(payments, /<(?:th|TableHead)>Payment status<\/(?:th|TableHead)>/);
  assert.match(payments, /<(?:th|TableHead)>(?:Invoice|Actions)<\/(?:th|TableHead)>/);
  assert.match(payments, /GatewayPayModal/);
  assert.match(payments, /initiateAction="\/api\/payments\/gateway\/initiate"/);
  assert.match(payments, /query\.pay/);
  assert.doesNotMatch(payments, /api\/dashboard\/payments\/submit/);

  assert.match(detail, /paymentAccount/);
  assert.match(detail, /PENDING_VERIFICATION/);
  assert.match(detail, /Pending verification/);
  assert.match(detail, /View payment status/);
});

test("V11.73 appointments list integrates live payment status and bKash/SSLCommerz Pay modal with returnTo", () => {
  const list = read("src/components/appointments/dashboard-appointment-list.tsx");
  const modal = read("src/components/appointments/appointment-pay-modal.tsx");
  const initiate = read("src/app/api/payments/gateway/initiate/route.ts");
  const submit = read("src/app/api/dashboard/payments/submit/route.ts");
  const result = read("src/app/payment/gateway/result/page.tsx");

  assert.match(list, /AppointmentPayModal/);
  assert.match(list, /DocumentModalTrigger/);
  assert.match(list, /paymentStatusLabel\(effectivePaymentStatus\)/);
  assert.match(list, /\/dashboard\/payments\/\$\{account\.id\}\/invoice/);

  assert.match(modal, /Verified via bKash Callback &amp; IPN Webhook/);
  assert.match(modal, /Verified via SSLCommerz Success &amp; IPN Webhook/);
  assert.match(modal, /initiateAction = "\/api\/payments\/gateway\/initiate"/);
  assert.match(modal, /Choose payment gateway/);
  assert.match(modal, /action="\/api\/dashboard\/payments\/submit"/);
  assert.match(modal, /Submit TrxID for verification/);
  assert.match(modal, /value="BKASH"/);
  assert.match(modal, /value="SSLCOMMERZ"/);

  assert.match(initiate, /safeReturnTo/);
  assert.match(initiate, /\/dashboard\/healthcare\/appointments/);
  assert.match(submit, /safeReturnTo/);
  assert.match(submit, /\/dashboard\/healthcare\/appointments/);
  assert.match(result, /Back to appointments/);
});

test("V11.74 Invoice and Receipt triggers open an ownership-verified modal document viewer", () => {
  const api = read("src/app/api/dashboard/payments/[accountId]/document/route.ts");
  const modal = read("src/components/finance/document-modal-trigger.tsx");
  const payments = read("src/app/dashboard/payments/page.tsx");

  assert.match(api, /getCurrentSession/);
  assert.match(api, /userId: session\.user\.id/);
  assert.match(api, /loadFinanceInvoice/);
  assert.match(api, /loadFinanceReceipt/);

  assert.match(modal, /role="dialog"/);
  assert.match(modal, /\/api\/dashboard\/payments\/\$\{encodeURIComponent\(accountId\)\}\/document/);
  assert.match(modal, /loadDocument\("invoice"\)/);
  assert.match(modal, /loadDocument\("receipt"/);
  assert.match(modal, /Print \/ Save PDF/);

  assert.match(payments, /DocumentModalTrigger/);
});

test("V11.75 pending verification payments block duplicate Pay triggers and bound available payable amount", () => {
  const list = read("src/components/appointments/dashboard-appointment-list.tsx");
  const modal = read("src/components/appointments/appointment-pay-modal.tsx");
  const detail = read("src/app/dashboard/healthcare/appointments/[view]/page.tsx");
  const payments = read("src/app/dashboard/payments/page.tsx");
  const financeService = read("src/lib/finance/service.ts");
  const submitRoute = read("src/app/api/dashboard/payments/submit/route.ts");

  assert.match(list, /availableToPay/);
  assert.match(list, /availableToPay > 0/);
  assert.match(list, /Awaiting verification/);

  assert.match(modal, /availableToPay/);
  assert.match(modal, /max=\{availableToPay\.toFixed\(2\)\}/);
  assert.match(modal, /fullyCoveredByPending/);

  assert.match(detail, /availableToPay/);
  assert.match(payments, /availableToPay/);
  assert.match(financeService, /already pending finance verification/);
  assert.match(submitRoute, /\^\\\/dashboard\\\/healthcare\\\/appointments\\\//);
});
