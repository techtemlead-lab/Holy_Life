-- Additive Clinic & Platform Finance Suite migration
-- Extends existing payment enums and adds fee rules, billing adjustments,
-- commission rules, doctor payouts, refund workflow, clinic expenses, and daily cash registers.

ALTER TYPE "ManualPaymentMethod" ADD VALUE IF NOT EXISTS 'POS_CARD';
ALTER TYPE "PaymentTransactionStatus" ADD VALUE IF NOT EXISTS 'VOIDED';

CREATE TYPE "FinanceFeeType" AS ENUM ('NEW_VISIT', 'FOLLOW_UP', 'REPORT_SHOWING', 'ONLINE_CONSULTATION', 'EMERGENCY');
CREATE TYPE "CommissionRuleType" AS ENUM ('PERCENTAGE', 'FIXED');
CREATE TYPE "DoctorPayoutStatus" AS ENUM ('PENDING', 'PROCESSING', 'PAID', 'CANCELLED');
CREATE TYPE "DoctorPayoutMethod" AS ENUM ('BANK_TRANSFER', 'BKASH', 'NAGAD', 'ROCKET', 'CASH');
CREATE TYPE "FinanceRefundStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REFUNDED', 'REJECTED');
CREATE TYPE "ExpenseCategory" AS ENUM ('RENT', 'SALARY', 'UTILITY', 'MARKETING', 'SOFTWARE', 'EQUIPMENT', 'SUPPLIES', 'OTHER');
CREATE TYPE "CashRegisterStatus" AS ENUM ('OPEN', 'CLOSED', 'VERIFIED');
CREATE TYPE "FinanceAdjustmentKind" AS ENUM ('ADDITIONAL_CHARGE', 'DISCOUNT');
CREATE TYPE "FinanceDiscountMode" AS ENUM ('FLAT', 'PERCENTAGE');

ALTER TABLE "PaymentTransaction"
  ADD COLUMN IF NOT EXISTS "voidedById" TEXT,
  ADD COLUMN IF NOT EXISTS "voidedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "voidReason" TEXT;

ALTER TABLE "PaymentTransaction"
  ADD CONSTRAINT "PaymentTransaction_voidedById_fkey"
  FOREIGN KEY ("voidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "DoctorFeeRule" (
    "id" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "feeType" "FinanceFeeType" NOT NULL,
    "label" TEXT,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'BDT',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DoctorFeeRule_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PaymentAccountAdjustment" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" "FinanceAdjustmentKind" NOT NULL,
    "label" TEXT NOT NULL,
    "chargeCategory" TEXT,
    "discountMode" "FinanceDiscountMode",
    "discountValue" DECIMAL(10,2),
    "amount" DECIMAL(12,2) NOT NULL,
    "couponCode" TEXT,
    "reason" TEXT,
    "isVoided" BOOLEAN NOT NULL DEFAULT false,
    "voidedAt" TIMESTAMP(3),
    "voidedById" TEXT,
    "voidReason" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentAccountAdjustment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DoctorCommissionRule" (
    "id" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "ruleType" "CommissionRuleType" NOT NULL DEFAULT 'PERCENTAGE',
    "clinicShareValue" DECIMAL(10,2) NOT NULL DEFAULT 20,
    "onlineClinicShareValue" DECIMAL(10,2),
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DoctorCommissionRule_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DoctorPayout" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'BDT',
    "method" "DoctorPayoutMethod" NOT NULL,
    "accountDetails" TEXT NOT NULL,
    "transferDate" DATE,
    "transactionRef" TEXT,
    "status" "DoctorPayoutStatus" NOT NULL DEFAULT 'PENDING',
    "periodFrom" DATE,
    "periodTo" DATE,
    "note" TEXT,
    "createdById" TEXT,
    "processedById" TEXT,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DoctorPayout_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FinanceRefundRequest" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "appointmentId" TEXT,
    "requestedAmount" DECIMAL(12,2) NOT NULL,
    "approvedAmount" DECIMAL(12,2),
    "policyRule" TEXT,
    "cancelledBy" TEXT,
    "reason" TEXT NOT NULL,
    "status" "FinanceRefundStatus" NOT NULL DEFAULT 'REQUESTED',
    "refundMethod" "ManualPaymentMethod",
    "transactionReference" TEXT,
    "reviewNote" TEXT,
    "requestedById" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "refundedById" TEXT,
    "refundedAt" TIMESTAMP(3),
    "paymentTransactionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceRefundRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClinicExpense" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "category" "ExpenseCategory" NOT NULL,
    "title" TEXT NOT NULL,
    "vendor" TEXT,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'BDT',
    "paymentMethod" "ManualPaymentMethod" NOT NULL DEFAULT 'CASH',
    "expenseDate" DATE NOT NULL,
    "referenceNo" TEXT,
    "note" TEXT,
    "isVoided" BOOLEAN NOT NULL DEFAULT false,
    "voidedAt" TIMESTAMP(3),
    "voidedById" TEXT,
    "voidReason" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicExpense_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DailyCashRegister" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "registerDate" DATE NOT NULL,
    "cashierUserId" TEXT NOT NULL,
    "openingCash" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "systemCashCollected" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "systemPosCollected" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "systemMfsCollected" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "cashExpenses" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "cashRefunds" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "expectedClosingCash" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "countedClosingCash" DECIMAL(12,2),
    "variance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "handoverTo" TEXT,
    "handoverNote" TEXT,
    "status" "CashRegisterStatus" NOT NULL DEFAULT 'OPEN',
    "closedAt" TIMESTAMP(3),
    "verifiedById" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyCashRegister_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DoctorFeeRule_doctorId_feeType_key" ON "DoctorFeeRule"("doctorId", "feeType");
CREATE INDEX "DoctorFeeRule_doctorId_isActive_idx" ON "DoctorFeeRule"("doctorId", "isActive");

CREATE INDEX "PaymentAccountAdjustment_accountId_isVoided_createdAt_idx" ON "PaymentAccountAdjustment"("accountId", "isVoided", "createdAt");
CREATE INDEX "PaymentAccountAdjustment_kind_createdAt_idx" ON "PaymentAccountAdjustment"("kind", "createdAt");

CREATE UNIQUE INDEX "DoctorCommissionRule_doctorId_key" ON "DoctorCommissionRule"("doctorId");

CREATE UNIQUE INDEX "DoctorPayout_code_key" ON "DoctorPayout"("code");
CREATE INDEX "DoctorPayout_doctorId_status_createdAt_idx" ON "DoctorPayout"("doctorId", "status", "createdAt");
CREATE INDEX "DoctorPayout_status_createdAt_idx" ON "DoctorPayout"("status", "createdAt");

CREATE UNIQUE INDEX "FinanceRefundRequest_code_key" ON "FinanceRefundRequest"("code");
CREATE UNIQUE INDEX "FinanceRefundRequest_paymentTransactionId_key" ON "FinanceRefundRequest"("paymentTransactionId");
CREATE INDEX "FinanceRefundRequest_status_createdAt_idx" ON "FinanceRefundRequest"("status", "createdAt");
CREATE INDEX "FinanceRefundRequest_accountId_createdAt_idx" ON "FinanceRefundRequest"("accountId", "createdAt");
CREATE INDEX "FinanceRefundRequest_appointmentId_idx" ON "FinanceRefundRequest"("appointmentId");

CREATE UNIQUE INDEX "ClinicExpense_code_key" ON "ClinicExpense"("code");
CREATE INDEX "ClinicExpense_expenseDate_isVoided_idx" ON "ClinicExpense"("expenseDate", "isVoided");
CREATE INDEX "ClinicExpense_category_expenseDate_idx" ON "ClinicExpense"("category", "expenseDate");

CREATE UNIQUE INDEX "DailyCashRegister_code_key" ON "DailyCashRegister"("code");
CREATE INDEX "DailyCashRegister_registerDate_status_idx" ON "DailyCashRegister"("registerDate", "status");
CREATE INDEX "DailyCashRegister_cashierUserId_registerDate_idx" ON "DailyCashRegister"("cashierUserId", "registerDate");

ALTER TABLE "DoctorFeeRule" ADD CONSTRAINT "DoctorFeeRule_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "DoctorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DoctorFeeRule" ADD CONSTRAINT "DoctorFeeRule_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PaymentAccountAdjustment" ADD CONSTRAINT "PaymentAccountAdjustment_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "PaymentAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaymentAccountAdjustment" ADD CONSTRAINT "PaymentAccountAdjustment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PaymentAccountAdjustment" ADD CONSTRAINT "PaymentAccountAdjustment_voidedById_fkey" FOREIGN KEY ("voidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "DoctorCommissionRule" ADD CONSTRAINT "DoctorCommissionRule_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "DoctorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DoctorCommissionRule" ADD CONSTRAINT "DoctorCommissionRule_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "DoctorPayout" ADD CONSTRAINT "DoctorPayout_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "DoctorProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DoctorPayout" ADD CONSTRAINT "DoctorPayout_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DoctorPayout" ADD CONSTRAINT "DoctorPayout_processedById_fkey" FOREIGN KEY ("processedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "FinanceRefundRequest" ADD CONSTRAINT "FinanceRefundRequest_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "PaymentAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FinanceRefundRequest" ADD CONSTRAINT "FinanceRefundRequest_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FinanceRefundRequest" ADD CONSTRAINT "FinanceRefundRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FinanceRefundRequest" ADD CONSTRAINT "FinanceRefundRequest_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FinanceRefundRequest" ADD CONSTRAINT "FinanceRefundRequest_refundedById_fkey" FOREIGN KEY ("refundedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FinanceRefundRequest" ADD CONSTRAINT "FinanceRefundRequest_paymentTransactionId_fkey" FOREIGN KEY ("paymentTransactionId") REFERENCES "PaymentTransaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ClinicExpense" ADD CONSTRAINT "ClinicExpense_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ClinicExpense" ADD CONSTRAINT "ClinicExpense_voidedById_fkey" FOREIGN KEY ("voidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "DailyCashRegister" ADD CONSTRAINT "DailyCashRegister_cashierUserId_fkey" FOREIGN KEY ("cashierUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DailyCashRegister" ADD CONSTRAINT "DailyCashRegister_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
