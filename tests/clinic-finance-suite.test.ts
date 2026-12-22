import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  calculateAccountAdjustedTotal,
  calculateCashRegisterSummary,
  calculateCommissionSplit,
  classifyPaymentMethodBucket,
  DEFAULT_REFUND_POLICY,
  evaluateRefundPolicy,
} from "../src/lib/finance/clinic-rules";
import {
  buildFinanceExcelXml,
  buildFinanceInvoicePdf,
  buildFinanceReportPdf,
} from "../src/lib/finance/pdf";
import { ROLE_PRESETS, permissionKeysForPatterns } from "../src/lib/rbac/catalog";

function read(path: string): string {
  return fs.readFileSync(path, "utf8");
}

test("clinic finance rules calculate commission splits, adjustments, refunds, and cash variance accurately", () => {
  assert.deepEqual(
    calculateCommissionSplit({ grossAmount: 1000, ruleType: "PERCENTAGE", clinicShareValue: 25 }),
    { grossAmount: 1000, clinicCommission: 250, doctorEarning: 750 },
  );
  assert.deepEqual(
    calculateCommissionSplit({ grossAmount: 1000, ruleType: "FIXED", clinicShareValue: 200 }),
    { grossAmount: 1000, clinicCommission: 200, doctorEarning: 800 },
  );
  assert.deepEqual(
    calculateCommissionSplit({ grossAmount: 150, ruleType: "FIXED", clinicShareValue: 300 }),
    { grossAmount: 150, clinicCommission: 150, doctorEarning: 0 },
  );

  assert.deepEqual(
    calculateAccountAdjustedTotal({
      baseAmount: 800,
      adjustments: [
        { kind: "ADDITIONAL_CHARGE", amount: 200 },
        { kind: "ADDITIONAL_CHARGE", amount: 500, isVoided: true },
        { kind: "DISCOUNT", amount: 150 },
      ],
    }),
    { baseAmount: 800, additionalCharges: 200, totalDiscount: 150, finalAmountDue: 850 },
  );

  assert.equal(
    evaluateRefundPolicy({
      cancelledBy: "DOCTOR",
      hoursBeforeAppointment: 1,
      paidAmount: 1000,
      policy: DEFAULT_REFUND_POLICY,
    }).recommendedAmount,
    1000,
  );
  assert.equal(
    evaluateRefundPolicy({
      cancelledBy: "PATIENT",
      hoursBeforeAppointment: 12,
      paidAmount: 1000,
      policy: DEFAULT_REFUND_POLICY,
    }).recommendedAmount,
    500,
  );
  assert.equal(
    evaluateRefundPolicy({
      cancelledBy: "PATIENT",
      hoursBeforeAppointment: 2,
      paidAmount: 1000,
      policy: DEFAULT_REFUND_POLICY,
    }).recommendedAmount,
    0,
  );

  assert.deepEqual(
    calculateCashRegisterSummary({
      openingCash: 1000,
      systemCashCollected: 5000,
      cashExpenses: 800,
      cashRefunds: 200,
      countedClosingCash: 4950,
    }),
    { expectedClosingCash: 5000, variance: -50 },
  );

  assert.equal(classifyPaymentMethodBucket({ method: "CASH" }), "CASH");
  assert.equal(classifyPaymentMethodBucket({ method: "POS_CARD" }), "POS_CARD");
  assert.equal(classifyPaymentMethodBucket({ gatewayProvider: "BKASH" }), "BKASH");
  assert.equal(classifyPaymentMethodBucket({ gatewayAttemptId: "gw-1" }), "ONLINE_GATEWAY");
});

test("PDF invoice, PDF report, and Excel workbook exports generate valid documents", () => {
  const invoicePdf = buildFinanceInvoicePdf({
    accountId: "acc-1",
    domain: "HEALTHCARE",
    referenceType: "Appointment",
    referenceId: "apt-1",
    referenceCode: "HL-20261222-TEST01",
    invoiceNumber: "HL-INV-APT-HL-20261222-TEST01",
    issuedAt: new Date("2026-12-22T04:00:00Z"),
    description: "Dr. Sadia Rahman consultation",
    currency: "BDT",
    status: "Paid",
    customer: { name: "Demo Patient", email: "p@example.com", phone: "01700000000", address: null },
    meta: [{ label: "Appointment", value: "HL-20261222-TEST01" }],
    lines: [{ description: "Consultation", quantity: 1, unitAmount: 1000, lineTotal: 1000 }],
    subtotal: 1000,
    discount: 100,
    shipping: 0,
    tax: 0,
    total: 900,
    grossPaid: 900,
    refunded: 0,
    netPaid: 900,
    outstanding: 0,
    transactions: [],
  });
  assert.equal(Buffer.from(invoicePdf).subarray(0, 8).toString("utf8"), "%PDF-1.4");

  const sampleReport = {
    periodLabel: "December 2026",
    generatedAt: new Date("2026-12-22T04:00:00Z"),
    currency: "BDT",
    summary: {
      grossCollected: 25000,
      totalRefunds: 1000,
      netRevenue: 24000,
      doctorPayable: 15000,
      clinicCommission: 9000,
      totalExpenses: 4000,
      netProfit: 5000,
      totalDueOutstanding: 1200,
      pendingDoctorPayouts: 6000,
    },
    paymentMethods: [{ bucket: "CASH" as const, count: 5, collected: 10000, refunded: 0, net: 10000 }],
    doctorRows: [
      {
        doctorName: "Dr. Sadia Rahman",
        department: "Medicine",
        appointments: 10,
        grossFee: 10000,
        collected: 10000,
        clinicCommission: 2000,
        doctorEarning: 8000,
        withdrawn: 2000,
        pendingPayout: 6000,
      },
    ],
    expenseByCategory: [{ category: "RENT", label: "Chamber / Office Rent", count: 1, amount: 4000 }],
    dueAccounts: [],
  };

  const reportPdf = buildFinanceReportPdf(sampleReport);
  assert.equal(Buffer.from(reportPdf).subarray(0, 8).toString("utf8"), "%PDF-1.4");

  const excelXml = buildFinanceExcelXml(sampleReport);
  assert.match(excelXml, /<Workbook/);
  assert.match(excelXml, /ss:Name="Summary"/);
  assert.match(excelXml, /ss:Name="Doctor Report"/);
  assert.match(excelXml, /ss:Name="Payment Methods"/);
});

test("RBAC separates Receptionist, Accountant, Finance Manager, and Doctor finance powers", () => {
  const receptionist = ROLE_PRESETS.find((r) => r.code === "RECEPTIONIST");
  const accountant = ROLE_PRESETS.find((r) => r.code === "ACCOUNTANT");
  const doctor = ROLE_PRESETS.find((r) => r.code === "DOCTOR");
  assert.ok(receptionist);
  assert.ok(accountant);
  assert.ok(doctor);

  const receptionistKeys = permissionKeysForPatterns(receptionist.patterns);
  assert.ok(receptionistKeys.includes("system.finance.billing.collect"));
  assert.ok(receptionistKeys.includes("system.finance.cash-register.manage"));
  assert.equal(receptionistKeys.includes("system.finance.discount.manage"), false);
  assert.equal(receptionistKeys.includes("system.finance.transaction.void"), false);
  assert.equal(receptionistKeys.includes("system.finance.payout.manage"), false);

  const accountantKeys = permissionKeysForPatterns(accountant.patterns);
  assert.ok(accountantKeys.includes("system.finance.discount.manage"));
  assert.ok(accountantKeys.includes("system.finance.transaction.void"));
  assert.ok(accountantKeys.includes("system.finance.payout.manage"));
  assert.ok(accountantKeys.includes("system.finance.expense.manage"));

  const doctorKeys = permissionKeysForPatterns(doctor.patterns);
  assert.ok(doctorKeys.includes("system.finance.doctor-wallet.view"));
  assert.equal(doctorKeys.includes("system.finance.transaction.void"), false);
});

test("finance APIs enforce CSRF, audit logs, void-only immutability, and auto-invoice on confirm", () => {
  for (const route of [
    "src/app/api/admin/finance/fees/route.ts",
    "src/app/api/admin/finance/billing/collect/route.ts",
    "src/app/api/admin/finance/billing/adjustments/route.ts",
    "src/app/api/admin/finance/billing/void/route.ts",
    "src/app/api/admin/finance/commissions/route.ts",
    "src/app/api/admin/finance/payouts/route.ts",
    "src/app/api/admin/finance/refunds/route.ts",
    "src/app/api/admin/finance/expenses/route.ts",
    "src/app/api/admin/finance/cash-register/route.ts",
  ]) {
    const src = read(route);
    assert.match(src, /assertSameOrigin/, `${route} must verify same-origin CSRF`);
    assert.doesNotMatch(src, /\.delete\(/, `${route} must not hard-delete financial records`);
  }

  const service = read("src/lib/finance/clinic-service.ts");
  assert.match(service, /writeAuditLog/);
  assert.doesNotMatch(service, /\.delete\(/);

  const apptStatus = read("src/app/api/admin/healthcare/appointments/[appointmentId]/status/route.ts");
  assert.match(apptStatus, /reconcilePaymentAccountForReference/);
});

test("doctor finance wallet is visible in sidebar, supports self-service fees/payouts, and isolates invoice access", () => {
  const layout = read("src/app/admin/layout.tsx");
  assert.match(layout, /withDoctorFinanceLink/);
  assert.match(layout, /\/admin\/healthcare\/finance/);

  const navRbac = read("src/lib/rbac/navigation.ts");
  assert.match(navRbac, /"\/admin\/healthcare\/finance"[\s\S]*healthcare\.doctors\.schedule\.manage/);

  const doctorFinance = read("src/app/admin/healthcare/finance/page.tsx");
  assert.match(doctorFinance, /isDoctorUser\(session\.user\)/);
  assert.match(doctorFinance, /\/api\/admin\/finance\/doctor-payout-request/);
  assert.match(doctorFinance, /\/api\/admin\/finance\/doctor-statement\.csv/);

  const payoutRequestApi = read("src/app/api/admin/finance/doctor-payout-request/route.ts");
  assert.match(payoutRequestApi, /assertSameOrigin/);
  assert.match(payoutRequestApi, /exceeds your pending wallet balance/);
  assert.match(payoutRequestApi, /status: "PENDING"/);

  const statementApi = read("src/app/api/admin/finance/doctor-statement.csv/route.ts");
  assert.match(statementApi, /writeAuditLog/);
  assert.match(statementApi, /DoctorFinanceStatementExport/);

  const invoicePage = read("src/app/admin/finance/invoices/[accountId]/page.tsx");
  assert.match(invoicePage, /doctor: \{ userId: session\.user\.id \}/);

  const receiptPage = read("src/app/admin/finance/receipts/[transactionId]/page.tsx");
  assert.match(receiptPage, /doctor: \{ userId: session\.user\.id \}/);
});
