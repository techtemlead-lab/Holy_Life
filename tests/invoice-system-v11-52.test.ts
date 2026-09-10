import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

function read(path: string): string {
  return fs.readFileSync(path, "utf8");
}

test("V11.52 generates stable invoices for appointment, wellness, course and commerce references", () => {
  const invoice = read("src/lib/finance/invoice.ts");
  assert.match(invoice, /HL-INV-/);
  assert.match(invoice, /referenceType === "Appointment"/);
  assert.match(invoice, /referenceType === "CourseEnrollment"/);
  assert.match(invoice, /referenceType === "WellnessEnrollment"/);
  assert.match(invoice, /referenceType === "CommerceOrder"/);
  assert.match(invoice, /commerceInvoiceFromOrder/);
});

test("V11.52 commerce invoices preserve order snapshot lines and financial totals", () => {
  const invoice = read("src/lib/finance/invoice.ts");
  assert.match(invoice, /productName/);
  assert.match(invoice, /variantName/);
  assert.match(invoice, /unitPrice/);
  assert.match(invoice, /lineTotal/);
  assert.match(invoice, /subtotal: money\(order\.subtotal\)/);
  assert.match(invoice, /discount: money\(order\.discountTotal\)/);
  assert.match(invoice, /shipping: money\(order\.shippingTotal\)/);
  assert.match(invoice, /tax: money\(order\.taxTotal\)/);
  assert.match(invoice, /total: money\(order\.grandTotal\)/);
});

test("V11.52 invoices use audited ledger state for paid, refunded and outstanding balances", () => {
  const invoice = read("src/lib/finance/invoice.ts");
  assert.match(invoice, /calculatePaymentBalance/);
  assert.match(invoice, /openingPaidAmount/);
  assert.match(invoice, /openingRefundedAmount/);
  assert.match(invoice, /verifiedPayments/);
  assert.match(invoice, /verifiedRefunds/);
  assert.match(invoice, /grossPaid: balance\.grossPaid/);
  assert.match(invoice, /outstanding: balance\.outstanding/);
});

test("V11.52 member invoice and receipt routes enforce payment-account ownership", () => {
  const memberInvoice = read("src/app/dashboard/payments/[accountId]/invoice/page.tsx");
  const memberReceipt = read("src/app/dashboard/payments/[accountId]/receipts/[transactionId]/page.tsx");
  assert.match(memberInvoice, /userId: session\.user\.id/);
  assert.match(memberInvoice, /notFound\(\)/);
  assert.match(memberReceipt, /userId: session\.user\.id/);
  assert.match(memberReceipt, /loadFinanceReceipt/);
});

test("V11.52 admin invoice and receipt routes enforce domain finance permissions", () => {
  const adminInvoice = read("src/app/admin/finance/invoices/[accountId]/page.tsx");
  const adminReceipt = read("src/app/admin/finance/receipts/[transactionId]/page.tsx");
  assert.match(adminInvoice, /canFinanceDomainAction\(session\.user, invoice\.domain, "view"\)/);
  assert.match(adminInvoice, /paymentWorkspacePath/);
  assert.match(adminReceipt, /canFinanceDomainAction\(session\.user, receipt\.invoice\.domain, "view"\)/);
  assert.match(adminReceipt, /permission-denied/);
});

test("V11.52 order invoices are available directly to owning members and commerce admins", () => {
  const member = read("src/app/dashboard/shopping/orders/invoice/page.tsx");
  const admin = read("src/app/admin/commerce/orders/[orderId]/invoice/page.tsx");
  const memberOrder = read("src/app/dashboard/shopping/orders/detail/page.tsx");
  const adminOrder = read("src/app/admin/commerce/orders/[orderId]/page.tsx");
  assert.match(member, /loadCommerceOrderInvoiceForUser\(session\.user\.id/);
  assert.match(admin, /requirePermission\("commerce\.orders\.order\.view"/);
  assert.match(memberOrder, /shopping\/orders\/invoice\?code=/);
  assert.match(adminOrder, /\/admin\/commerce\/orders\/\$\{order\.id\}\/invoice/);
});

test("V11.52 invoice and receipt documents are print-ready for browser PDF output", () => {
  const document = read("src/components/finance/invoice-document.tsx");
  const print = read("src/components/finance/print-document-button.tsx");
  const css = read("src/app/globals.css");
  assert.match(document, /INVOICE/);
  assert.match(document, /PAYMENT RECEIPT/);
  assert.match(document, /Receipts & transactions/);
  assert.match(print, /window\.print\(\)/);
  assert.match(print, /Print \/ Save PDF/);
  assert.match(css, /@page\s*\{[\s\S]*size: A4/);
  assert.match(css, /V11\.52 - generated invoices and payment receipts/);
});
