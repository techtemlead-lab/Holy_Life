import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

function read(path: string): string {
  return fs.readFileSync(path, "utf8");
}

test("V11.50 gives wellness programs an explicit immutable-after-enrollment price and currency", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260909131500_v11_50_wellness_program_payments/migration.sql");
  const create = read("src/app/api/admin/healthcare/programs/route.ts");
  const update = read("src/app/api/admin/healthcare/programs/[programId]/route.ts");
  assert.match(schema, /model WellnessProgram \{[\s\S]*price\s+Decimal\s+@default\(0\) @db\.Decimal\(12, 2\)[\s\S]*currency\s+String\s+@default\("BDT"\)/);
  assert.match(migration, /ADD COLUMN "price" DECIMAL\(12,2\) NOT NULL DEFAULT 0/);
  assert.match(migration, /ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'BDT'/);
  assert.match(create, /price: wellnessMoney\(form, "price", 0\)/);
  assert.match(create, /currency: wellnessCurrency\(form\)/);
  assert.match(update, /price and currency are locked after the first enrollment/i);
});

test("V11.50 reconciles paid wellness enrollments into the unified finance ledger", () => {
  const finance = read("src/lib/finance/service.ts");
  assert.match(finance, /"WellnessEnrollment"/);
  assert.match(finance, /db\.wellnessEnrollment\.findUnique/);
  assert.match(finance, /domain: "HEALTHCARE"/);
  assert.match(finance, /referenceType: "WellnessEnrollment"/);
  assert.match(finance, /amountDue: enrollment\.program\.price/);
  assert.match(finance, /currency: enrollment\.program\.currency/);
  assert.match(finance, /Number\(enrollment\.program\.price\) <= 0/);
});

test("V11.50 creates program payment accounts for both member and admin enrollment flows", () => {
  const member = read("src/app/api/dashboard/healthcare/programs/[programId]/enroll/route.ts");
  const admin = read("src/app/api/admin/healthcare/programs/[programId]/enrollments/route.ts");
  for (const source of [member, admin]) {
    assert.match(source, /reconcilePaymentAccountForReference/);
    assert.match(source, /referenceType: "WellnessEnrollment"/);
    assert.match(source, /Number\(program\.price\) > 0/);
  }
});

test("V11.50 exposes program fee, payment status and payment completion in the member workflow", () => {
  const memberPage = read("src/app/dashboard/healthcare/programs/page.tsx");
  const paymentsPage = read("src/app/dashboard/payments/page.tsx");
  assert.match(memberPage, /referenceType: "WellnessEnrollment"/);
  assert.match(memberPage, /Complete payment/);
  assert.match(memberPage, /Join & pay/);
  assert.match(memberPage, /formatMoney\(program\.price, program\.currency\)/);
  assert.match(paymentsPage, /paid wellness program/);
});

test("V11.50 keeps free wellness programs free and uses the existing manual plus SSLCOMMERZ payment rails", () => {
  const finance = read("src/lib/finance/service.ts");
  const dashboardPayments = read("src/app/dashboard/payments/page.tsx");
  assert.match(finance, /if \(Number\(enrollment\.program\.price\) <= 0\) return null/);
  assert.match(dashboardPayments, /api\/payments\/gateway\/sslcommerz\/initiate/);
  assert.match(dashboardPayments, /api\/dashboard\/payments\/submit/);
  assert.match(dashboardPayments, /BKASH/);
});
