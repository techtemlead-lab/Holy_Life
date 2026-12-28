import { randomUUID } from "node:crypto";
import {
  Prisma,
  type CommissionRuleType,
  type DoctorPayoutMethod,
  type DoctorPayoutStatus,
  type ExpenseCategory,
  type FinanceAdjustmentKind,
  type FinanceDiscountMode,
  type FinanceFeeType,
  type FinanceRefundStatus,
  type ManualPaymentMethod,
} from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/auth/audit";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/runtime-cache";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import {
  calculateAccountAdjustedTotal,
  calculateCashRegisterSummary,
  calculateCommissionSplit,
  classifyPaymentMethodBucket,
  DEFAULT_REFUND_POLICY,
  evaluateRefundPolicy,
  expenseCategoryLabel,
  FINANCE_FEE_TYPES,
  type PaymentMethodBucket,
  type RefundPolicyConfig,
} from "@/lib/finance/clinic-rules";
import type { FinanceReportExportData } from "@/lib/finance/pdf";
import {
  FinanceError,
  recordVerifiedTransaction,
  refreshPaymentAccount,
} from "@/lib/finance/service";

export const REFUND_POLICY_SETTING_KEY = "finance.refund-policy.v1";

function code(prefix: string): string {
  const datePart = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return `${prefix}-${datePart}-${randomUUID().replaceAll("-", "").slice(0, 6).toUpperCase()}`;
}

function dec(value: number): Prisma.Decimal {
  return new Prisma.Decimal(Math.round((value + Number.EPSILON) * 100) / 100);
}

function todayDateOnlyUtc(): Date {
  const dateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return new Date(`${dateStr}T00:00:00.000Z`);
}

function dhakaDateRangeForDay(dateStr: string): { from: Date; to: Date } {
  return {
    from: new Date(`${dateStr}T00:00:00.000+06:00`),
    to: new Date(`${dateStr}T23:59:59.999+06:00`),
  };
}

function dhakaTodayString(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// ---------------------------------------------------------------------------
// 1. Doctor-wise & Visit-type Fee Structure
// ---------------------------------------------------------------------------

export async function listDoctorFeeMatrix(doctorId?: string | null) {
  const doctors = await db.doctorProfile.findMany({
    where: doctorId ? { id: doctorId } : { status: { not: "ARCHIVED" } },
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      code: true,
      name: true,
      specialization: true,
      consultationFee: true,
      followUpFee: true,
      department: { select: { name: true } },
      feeRules: { orderBy: { feeType: "asc" } },
      commissionRule: true,
    },
  });

  return doctors.map((doctor) => {
    const rulesByType = new Map<FinanceFeeType, number>();
    for (const rule of doctor.feeRules) {
      if (rule.isActive) rulesByType.set(rule.feeType, Number(rule.amount));
    }
    const fees: Record<FinanceFeeType, number> = {
      NEW_VISIT: rulesByType.get("NEW_VISIT") ?? Number(doctor.consultationFee),
      FOLLOW_UP: rulesByType.get("FOLLOW_UP") ?? Number(doctor.followUpFee),
      REPORT_SHOWING: rulesByType.get("REPORT_SHOWING") ?? 0,
      ONLINE_CONSULTATION: rulesByType.get("ONLINE_CONSULTATION") ?? Number(doctor.consultationFee),
      EMERGENCY: rulesByType.get("EMERGENCY") ?? Number(doctor.consultationFee),
    };
    return {
      ...doctor,
      fees,
    };
  });
}

export async function upsertDoctorFeeRules(input: {
  doctorId: string;
  actorId: string;
  fees: Partial<Record<FinanceFeeType, number>>;
}) {
  const doctor = await db.doctorProfile.findUnique({
    where: { id: input.doctorId },
    select: { id: true, name: true },
  });
  if (!doctor) throw new FinanceError("Doctor profile not found.");

  await db.$transaction(async (tx) => {
    for (const feeMeta of FINANCE_FEE_TYPES) {
      const value = input.fees[feeMeta.key];
      if (value === undefined || !Number.isFinite(value) || value < 0) continue;
      await tx.doctorFeeRule.upsert({
        where: { doctorId_feeType: { doctorId: doctor.id, feeType: feeMeta.key } },
        update: {
          amount: dec(value),
          label: feeMeta.label,
          isActive: true,
          updatedById: input.actorId,
        },
        create: {
          doctorId: doctor.id,
          feeType: feeMeta.key,
          label: feeMeta.label,
          amount: dec(value),
          currency: "BDT",
          isActive: true,
          updatedById: input.actorId,
        },
      });
    }

    const syncUpdate: Prisma.DoctorProfileUpdateInput = {};
    if (input.fees.NEW_VISIT !== undefined && input.fees.NEW_VISIT >= 0) {
      syncUpdate.consultationFee = dec(input.fees.NEW_VISIT);
    }
    if (input.fees.FOLLOW_UP !== undefined && input.fees.FOLLOW_UP >= 0) {
      syncUpdate.followUpFee = dec(input.fees.FOLLOW_UP);
    }
    if (Object.keys(syncUpdate).length > 0) {
      await tx.doctorProfile.update({ where: { id: doctor.id }, data: syncUpdate });
    }
  });
  invalidateCacheTags(CACHE_TAGS.healthcareDoctors);

  await writeAuditLog({
    actorId: input.actorId,
    action: "UPDATE",
    department: "HEALTHCARE",
    targetType: "DoctorFeeRule",
    targetId: doctor.id,
    metadata: { doctorName: doctor.name, fees: input.fees },
  });
}

// ---------------------------------------------------------------------------
// 2. Additional Charges, Discounts & Voiding (No Hard Deletes)
// ---------------------------------------------------------------------------

async function recomputeAccountDueFromAdjustments(accountId: string) {
  const account = await db.paymentAccount.findUnique({
    where: { id: accountId },
    include: {
      adjustments: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!account) throw new FinanceError("Payment account not found.");

  let baseAmount = Number(account.amountDue);
  if (account.domain === "HEALTHCARE" && account.referenceType === "Appointment") {
    const appt = await db.appointment.findUnique({
      where: { id: account.referenceId },
      select: { fee: true },
    });
    if (appt) baseAmount = Number(appt.fee);
  } else if (account.domain === "COMMERCE" && account.referenceType === "CommerceOrder") {
    const order = await db.commerceOrder.findUnique({
      where: { id: account.referenceId },
      select: { grandTotal: true },
    });
    if (order) baseAmount = Number(order.grandTotal);
  } else {
    // Reconstruct base by subtracting previous non-voided adjustments
    const prev = calculateAccountAdjustedTotal({
      baseAmount: 0,
      adjustments: account.adjustments.map((a) => ({
        kind: a.kind,
        amount: Number(a.amount),
        isVoided: a.isVoided,
      })),
    });
    baseAmount = Math.max(0, Number(account.amountDue) - prev.additionalCharges + prev.totalDiscount);
  }

  const adjusted = calculateAccountAdjustedTotal({
    baseAmount,
    adjustments: account.adjustments.map((a) => ({
      kind: a.kind,
      amount: Number(a.amount),
      isVoided: a.isVoided,
    })),
  });

  await db.paymentAccount.update({
    where: { id: accountId },
    data: { amountDue: dec(adjusted.finalAmountDue) },
  });
  return refreshPaymentAccount(accountId);
}

export async function addAccountAdjustment(input: {
  accountId: string;
  actorId: string;
  kind: FinanceAdjustmentKind;
  label: string;
  chargeCategory?: string | null;
  discountMode?: FinanceDiscountMode | null;
  discountValue?: number | null;
  amount?: number | null;
  couponCode?: string | null;
  reason?: string | null;
}) {
  const account = await db.paymentAccount.findUnique({
    where: { id: input.accountId },
    include: { adjustments: { where: { isVoided: false } } },
  });
  if (!account) throw new FinanceError("Payment account not found.");

  let resolvedAmount = Math.max(0, input.amount ?? 0);
  let resolvedCoupon = input.couponCode?.trim().toUpperCase() || null;
  let resolvedMode = input.discountMode ?? "FLAT";
  let resolvedDiscountValue = input.discountValue ?? resolvedAmount;

  if (input.kind === "DISCOUNT") {
    if (!input.reason || input.reason.trim().length < 3) {
      throw new FinanceError("A reason note is required for every discount or waiver.");
    }
    if (resolvedCoupon) {
      const coupon = await db.coupon.findUnique({
        where: { code: resolvedCoupon },
      });
      if (!coupon || !coupon.isActive) {
        throw new FinanceError(`Promo coupon "${resolvedCoupon}" was not found or is inactive.`);
      }
      const now = new Date();
      if (coupon.startsAt && coupon.startsAt > now) {
        throw new FinanceError(`Promo coupon "${resolvedCoupon}" is not active yet.`);
      }
      if (coupon.endsAt && coupon.endsAt < now) {
        throw new FinanceError(`Promo coupon "${resolvedCoupon}" has expired.`);
      }
      resolvedMode = coupon.type === "PERCENTAGE" ? "PERCENTAGE" : "FLAT";
      resolvedDiscountValue = Number(coupon.value);
      const currentDue = Number(account.amountDue);
      resolvedAmount =
        coupon.type === "PERCENTAGE"
          ? currentDue * (Number(coupon.value) / 100)
          : Number(coupon.value);
      if (coupon.maximumDiscount != null) {
        resolvedAmount = Math.min(resolvedAmount, Number(coupon.maximumDiscount));
      }
    } else if (resolvedMode === "PERCENTAGE") {
      if (resolvedDiscountValue <= 0 || resolvedDiscountValue > 100) {
        throw new FinanceError("Discount percentage must be between 0.01% and 100%.");
      }
      resolvedAmount = Number(account.amountDue) * (resolvedDiscountValue / 100);
    } else {
      resolvedCoupon = null;
    }
  }

  resolvedAmount = Math.round((resolvedAmount + Number.EPSILON) * 100) / 100;
  if (resolvedAmount <= 0) {
    throw new FinanceError("Adjustment amount must be greater than zero.");
  }

  const created = await db.paymentAccountAdjustment.create({
    data: {
      accountId: account.id,
      kind: input.kind,
      label: input.label.trim(),
      chargeCategory: input.chargeCategory ?? null,
      discountMode: input.kind === "DISCOUNT" ? resolvedMode : null,
      discountValue: input.kind === "DISCOUNT" ? dec(resolvedDiscountValue) : null,
      amount: dec(resolvedAmount),
      couponCode: resolvedCoupon,
      reason: input.reason?.trim() || null,
      createdById: input.actorId,
    },
  });

  await recomputeAccountDueFromAdjustments(account.id);

  await writeAuditLog({
    actorId: input.actorId,
    action: "UPDATE",
    department: account.domain === "HEALTHCARE" ? "HEALTHCARE" : "SYSTEM",
    targetType: input.kind === "DISCOUNT" ? "FinanceDiscount" : "FinanceAdditionalCharge",
    targetId: created.id,
    metadata: {
      accountId: account.id,
      referenceCode: account.referenceCode,
      label: created.label,
      amount: resolvedAmount,
      couponCode: resolvedCoupon,
      reason: created.reason,
    },
  });

  return created;
}

export async function voidAccountAdjustment(input: {
  adjustmentId: string;
  actorId: string;
  reason: string;
}) {
  if (input.reason.trim().length < 3) {
    throw new FinanceError("Provide a void reason (at least 3 characters).");
  }
  const existing = await db.paymentAccountAdjustment.findUnique({
    where: { id: input.adjustmentId },
    include: { account: { select: { id: true, referenceCode: true } } },
  });
  if (!existing) throw new FinanceError("Billing adjustment not found.");
  if (existing.isVoided) throw new FinanceError("This adjustment is already voided.");

  await db.paymentAccountAdjustment.update({
    where: { id: existing.id },
    data: {
      isVoided: true,
      voidedAt: new Date(),
      voidedById: input.actorId,
      voidReason: input.reason.trim(),
    },
  });

  await recomputeAccountDueFromAdjustments(existing.accountId);

  await writeAuditLog({
    actorId: input.actorId,
    action: "STATUS_CHANGE",
    department: "SYSTEM",
    targetType: "FinanceAdjustmentVoid",
    targetId: existing.id,
    metadata: {
      referenceCode: existing.account.referenceCode,
      kind: existing.kind,
      amount: Number(existing.amount),
      voidReason: input.reason.trim(),
    },
  });
}

export async function voidPaymentTransaction(input: {
  transactionId: string;
  actorId: string;
  reason: string;
}) {
  if (input.reason.trim().length < 3) {
    throw new FinanceError("Provide a void reason (at least 3 characters).");
  }
  const tx = await db.paymentTransaction.findUnique({
    where: { id: input.transactionId },
    include: { account: { select: { id: true, referenceCode: true } } },
  });
  if (!tx) throw new FinanceError("Payment transaction not found.");
  if (tx.status === "VOIDED") throw new FinanceError("Transaction is already voided.");

  await db.paymentTransaction.update({
    where: { id: tx.id },
    data: {
      status: "VOIDED",
      voidedAt: new Date(),
      voidedById: input.actorId,
      voidReason: input.reason.trim(),
    },
  });

  await refreshPaymentAccount(tx.accountId, input.actorId);

  await writeAuditLog({
    actorId: input.actorId,
    action: "STATUS_CHANGE",
    department: "SYSTEM",
    targetType: "PaymentTransactionVoid",
    targetId: tx.id,
    metadata: {
      code: tx.code,
      referenceCode: tx.account.referenceCode,
      previousStatus: tx.status,
      amount: Number(tx.amount),
      voidReason: input.reason.trim(),
    },
  });
}

// ---------------------------------------------------------------------------
// 3. Billing Queue Loader
// ---------------------------------------------------------------------------

export async function listBillingAccounts(input?: {
  status?: string | null;
  search?: string | null;
  take?: number;
}) {
  const search = input?.search?.trim() || null;
  const status = input?.status?.trim() || null;
  return db.paymentAccount.findMany({
    where: {
      domain: "HEALTHCARE",
      ...(status && ["UNPAID", "PENDING_VERIFICATION", "PARTIAL", "PAID", "FAILED", "REFUNDED"].includes(status)
        ? { status: status as "UNPAID" | "PENDING_VERIFICATION" | "PARTIAL" | "PAID" | "FAILED" | "REFUNDED" }
        : {}),
      ...(search
        ? {
            OR: [
              { referenceCode: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
              { user: { is: { name: { contains: search, mode: "insensitive" } } } },
              { user: { is: { phone: { contains: search, mode: "insensitive" } } } },
            ],
          }
        : {}),
    },
    include: {
      user: { select: { id: true, name: true, phone: true, email: true } },
      adjustments: {
        orderBy: { createdAt: "desc" },
        include: {
          createdBy: { select: { name: true } },
          voidedBy: { select: { name: true } },
        },
      },
      transactions: {
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          verifiedBy: { select: { name: true } },
          voidedBy: { select: { name: true } },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: Math.min(120, Math.max(10, input?.take ?? 60)),
  });
}

// ---------------------------------------------------------------------------
// 4. Doctor Commission Rules, Wallet Ledger & Payouts
// ---------------------------------------------------------------------------

export async function upsertDoctorCommissionRule(input: {
  doctorId: string;
  actorId: string;
  ruleType: CommissionRuleType;
  clinicShareValue: number;
  onlineClinicShareValue?: number | null;
  notes?: string | null;
}) {
  if (!Number.isFinite(input.clinicShareValue) || input.clinicShareValue < 0) {
    throw new FinanceError("Commission value cannot be negative.");
  }
  if (input.ruleType === "PERCENTAGE" && input.clinicShareValue > 100) {
    throw new FinanceError("Percentage commission must be between 0% and 100%.");
  }
  if (
    input.onlineClinicShareValue != null &&
    (input.onlineClinicShareValue < 0 ||
      (input.ruleType === "PERCENTAGE" && input.onlineClinicShareValue > 100))
  ) {
    throw new FinanceError("Online commission share is out of valid range.");
  }

  const rule = await db.doctorCommissionRule.upsert({
    where: { doctorId: input.doctorId },
    update: {
      ruleType: input.ruleType,
      clinicShareValue: dec(input.clinicShareValue),
      onlineClinicShareValue:
        input.onlineClinicShareValue == null ? null : dec(input.onlineClinicShareValue),
      notes: input.notes?.trim() || null,
      isActive: true,
      updatedById: input.actorId,
    },
    create: {
      doctorId: input.doctorId,
      ruleType: input.ruleType,
      clinicShareValue: dec(input.clinicShareValue),
      onlineClinicShareValue:
        input.onlineClinicShareValue == null ? null : dec(input.onlineClinicShareValue),
      notes: input.notes?.trim() || null,
      isActive: true,
      updatedById: input.actorId,
    },
  });

  await writeAuditLog({
    actorId: input.actorId,
    action: "UPDATE",
    department: "HEALTHCARE",
    targetType: "DoctorCommissionRule",
    targetId: rule.id,
    metadata: {
      doctorId: input.doctorId,
      ruleType: input.ruleType,
      clinicShareValue: input.clinicShareValue,
      onlineClinicShareValue: input.onlineClinicShareValue ?? null,
    },
  });

  return rule;
}

export type DoctorLedgerSummary = {
  doctorId: string;
  doctorName: string;
  doctorCode: string;
  userId: string | null;
  specialization: string;
  departmentName: string;
  ruleType: CommissionRuleType;
  clinicShareValue: number;
  onlineClinicShareValue: number | null;
  appointmentCount: number;
  grossFee: number;
  collectedAmount: number;
  clinicCommission: number;
  doctorEarning: number;
  withdrawnAmount: number;
  processingPayoutAmount: number;
  pendingBalance: number;
};

export async function getAllDoctorsFinanceLedger(range?: {
  from?: Date | null;
  to?: Date | null;
}): Promise<DoctorLedgerSummary[]> {
  const [doctors, appointments, payouts] = await Promise.all([
    db.doctorProfile.findMany({
      where: { status: { not: "ARCHIVED" } },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
        userId: true,
        specialization: true,
        department: { select: { name: true } },
        commissionRule: true,
      },
    }),
    db.appointment.findMany({
      where: {
        status: { notIn: ["CANCELLED", "NO_SHOW"] },
        ...(range?.from || range?.to
          ? {
              appointmentDate: {
                ...(range.from ? { gte: range.from } : {}),
                ...(range.to ? { lte: range.to } : {}),
              },
            }
          : {}),
      },
      select: {
        id: true,
        doctorId: true,
        fee: true,
        paymentStatus: true,
        consultationMode: true,
      },
    }),
    db.doctorPayout.findMany({
      where: { status: { in: ["PAID", "PROCESSING", "PENDING"] } },
      select: { doctorId: true, amount: true, status: true },
    }),
  ]);

  const appointmentIds = appointments.map((a) => a.id);
  const accounts = appointmentIds.length
    ? await db.paymentAccount.findMany({
        where: {
          domain: "HEALTHCARE",
          referenceType: "Appointment",
          referenceId: { in: appointmentIds },
        },
        select: {
          referenceId: true,
          amountDue: true,
          paidAmount: true,
          refundedAmount: true,
        },
      })
    : [];
  const accountMap = new Map(accounts.map((a) => [a.referenceId, a]));

  const summaryMap = new Map<string, DoctorLedgerSummary>();
  for (const doc of doctors) {
    const ruleType: CommissionRuleType = doc.commissionRule?.ruleType ?? "PERCENTAGE";
    const clinicShareValue = doc.commissionRule ? Number(doc.commissionRule.clinicShareValue) : 20;
    const onlineClinicShareValue =
      doc.commissionRule?.onlineClinicShareValue != null
        ? Number(doc.commissionRule.onlineClinicShareValue)
        : null;
    summaryMap.set(doc.id, {
      doctorId: doc.id,
      doctorName: doc.name,
      doctorCode: doc.code,
      userId: doc.userId,
      specialization: doc.specialization,
      departmentName: doc.department.name,
      ruleType,
      clinicShareValue,
      onlineClinicShareValue,
      appointmentCount: 0,
      grossFee: 0,
      collectedAmount: 0,
      clinicCommission: 0,
      doctorEarning: 0,
      withdrawnAmount: 0,
      processingPayoutAmount: 0,
      pendingBalance: 0,
    });
  }

  for (const appt of appointments) {
    const row = summaryMap.get(appt.doctorId);
    if (!row) continue;
    const acc = accountMap.get(appt.id);
    const billed = acc ? Number(acc.amountDue) : Number(appt.fee);
    const collected = acc
      ? Math.max(0, Number(acc.paidAmount) - Number(acc.refundedAmount))
      : appt.paymentStatus === "PAID"
        ? Number(appt.fee)
        : 0;
    const effectiveShare =
      appt.consultationMode === "ONLINE" && row.onlineClinicShareValue != null
        ? row.onlineClinicShareValue
        : row.clinicShareValue;
    const split = calculateCommissionSplit({
      grossAmount: collected,
      ruleType: row.ruleType,
      clinicShareValue: effectiveShare,
    });
    row.appointmentCount += 1;
    row.grossFee += billed;
    row.collectedAmount += collected;
    row.clinicCommission += split.clinicCommission;
    row.doctorEarning += split.doctorEarning;
  }

  for (const payout of payouts) {
    const row = summaryMap.get(payout.doctorId);
    if (!row) continue;
    if (payout.status === "PAID") row.withdrawnAmount += Number(payout.amount);
    else if (payout.status === "PROCESSING" || payout.status === "PENDING") {
      row.processingPayoutAmount += Number(payout.amount);
    }
  }

  return [...summaryMap.values()].map((row) => ({
    ...row,
    grossFee: Math.round(row.grossFee * 100) / 100,
    collectedAmount: Math.round(row.collectedAmount * 100) / 100,
    clinicCommission: Math.round(row.clinicCommission * 100) / 100,
    doctorEarning: Math.round(row.doctorEarning * 100) / 100,
    withdrawnAmount: Math.round(row.withdrawnAmount * 100) / 100,
    processingPayoutAmount: Math.round(row.processingPayoutAmount * 100) / 100,
    pendingBalance: Math.max(
      0,
      Math.round((row.doctorEarning - row.withdrawnAmount - row.processingPayoutAmount) * 100) / 100,
    ),
  }));
}

export async function getDoctorWalletLedger(doctorId: string) {
  const [ledgerRows, appointments, payouts, feeMatrix] = await Promise.all([
    getAllDoctorsFinanceLedger(),
    db.appointment.findMany({
      where: { doctorId },
      orderBy: [{ appointmentDate: "desc" }, { createdAt: "desc" }],
      take: 100,
      select: {
        id: true,
        code: true,
        appointmentDate: true,
        startTime: true,
        serviceType: true,
        consultationMode: true,
        patientName: true,
        patientPhone: true,
        status: true,
        paymentStatus: true,
        fee: true,
      },
    }),
    db.doctorPayout.findMany({
      where: { doctorId },
      orderBy: { createdAt: "desc" },
      include: {
        createdBy: { select: { name: true } },
        processedBy: { select: { name: true } },
      },
      take: 50,
    }),
    listDoctorFeeMatrix(doctorId),
  ]);

  const summary = ledgerRows.find((r) => r.doctorId === doctorId) ?? null;
  const accounts = appointments.length
    ? await db.paymentAccount.findMany({
        where: {
          domain: "HEALTHCARE",
          referenceType: "Appointment",
          referenceId: { in: appointments.map((a) => a.id) },
        },
        select: {
          id: true,
          referenceId: true,
          amountDue: true,
          paidAmount: true,
          refundedAmount: true,
          status: true,
        },
      })
    : [];
  const accountMap = new Map(accounts.map((a) => [a.referenceId, a]));

  const transactions = appointments.map((appt) => {
    const acc = accountMap.get(appt.id);
    const gross = acc ? Number(acc.amountDue) : Number(appt.fee);
    const collected = acc
      ? Math.max(0, Number(acc.paidAmount) - Number(acc.refundedAmount))
      : appt.paymentStatus === "PAID"
        ? Number(appt.fee)
        : 0;
    const shareValue =
      summary && appt.consultationMode === "ONLINE" && summary.onlineClinicShareValue != null
        ? summary.onlineClinicShareValue
        : summary?.clinicShareValue ?? 20;
    const split = calculateCommissionSplit({
      grossAmount: collected,
      ruleType: summary?.ruleType ?? "PERCENTAGE",
      clinicShareValue: shareValue,
    });
    return {
      ...appt,
      accountId: acc?.id ?? null,
      accountStatus: acc?.status ?? appt.paymentStatus,
      grossAmount: gross,
      collectedAmount: collected,
      clinicCommission: split.clinicCommission,
      doctorEarning: split.doctorEarning,
    };
  });

  return {
    summary,
    feeProfile: feeMatrix[0] ?? null,
    transactions,
    payouts,
  };
}

export async function listDoctorPayouts(take = 80) {
  return db.doctorPayout.findMany({
    orderBy: { createdAt: "desc" },
    take,
    include: {
      doctor: { select: { id: true, name: true, code: true, specialization: true } },
      createdBy: { select: { name: true } },
      processedBy: { select: { name: true } },
    },
  });
}

export async function createDoctorPayout(input: {
  doctorId: string;
  actorId: string;
  amount: number;
  method: DoctorPayoutMethod;
  accountDetails: string;
  transferDate?: Date | null;
  transactionRef?: string | null;
  status?: DoctorPayoutStatus;
  periodFrom?: Date | null;
  periodTo?: Date | null;
  note?: string | null;
}) {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new FinanceError("Payout amount must be greater than zero.");
  }
  const doctor = await db.doctorProfile.findUnique({
    where: { id: input.doctorId },
    select: { id: true, name: true, userId: true },
  });
  if (!doctor) throw new FinanceError("Doctor not found.");

  const payoutStatus = input.status ?? "PENDING";
  const payout = await db.doctorPayout.create({
    data: {
      code: code("PYT"),
      doctorId: doctor.id,
      amount: dec(input.amount),
      currency: "BDT",
      method: input.method,
      accountDetails: input.accountDetails.trim(),
      transferDate: input.transferDate ?? (payoutStatus === "PAID" ? todayDateOnlyUtc() : null),
      transactionRef: input.transactionRef?.trim() || null,
      status: payoutStatus,
      periodFrom: input.periodFrom ?? null,
      periodTo: input.periodTo ?? null,
      note: input.note?.trim() || null,
      createdById: input.actorId,
      processedById: payoutStatus === "PAID" ? input.actorId : null,
      processedAt: payoutStatus === "PAID" ? new Date() : null,
    },
  });

  await writeAuditLog({
    actorId: input.actorId,
    action: "CREATE",
    department: "HEALTHCARE",
    targetType: "DoctorPayout",
    targetId: payout.id,
    metadata: {
      code: payout.code,
      doctorName: doctor.name,
      amount: input.amount,
      method: input.method,
      status: payoutStatus,
      transactionRef: payout.transactionRef,
    },
  });

  if (doctor.userId) {
    await createDashboardNotification({
      userId: doctor.userId,
      dedupeKey: `payout:${payout.id}:${payoutStatus}`,
      kind: payoutStatus === "PAID" ? "SUCCESS" : "INFO",
      department: "HEALTHCARE",
      title: payoutStatus === "PAID" ? "Doctor payout sent" : "Doctor payout scheduled",
      message: `${payout.code} · BDT ${input.amount.toFixed(2)} via ${input.method}`,
      href: "/admin/healthcare/finance",
    });
  }

  return payout;
}

export async function updateDoctorPayoutStatus(input: {
  payoutId: string;
  actorId: string;
  status: DoctorPayoutStatus;
  transactionRef?: string | null;
  transferDate?: Date | null;
  note?: string | null;
}) {
  const existing = await db.doctorPayout.findUnique({
    where: { id: input.payoutId },
    include: { doctor: { select: { name: true, userId: true } } },
  });
  if (!existing) throw new FinanceError("Payout record not found.");

  const updated = await db.doctorPayout.update({
    where: { id: existing.id },
    data: {
      status: input.status,
      transactionRef: input.transactionRef?.trim() || existing.transactionRef,
      transferDate: input.transferDate ?? (input.status === "PAID" ? existing.transferDate ?? todayDateOnlyUtc() : existing.transferDate),
      note: input.note?.trim() || existing.note,
      processedById: input.actorId,
      processedAt: new Date(),
    },
  });

  await writeAuditLog({
    actorId: input.actorId,
    action: "STATUS_CHANGE",
    department: "HEALTHCARE",
    targetType: "DoctorPayout",
    targetId: updated.id,
    metadata: {
      code: updated.code,
      from: existing.status,
      to: input.status,
      transactionRef: updated.transactionRef,
    },
  });

  if (existing.doctor.userId) {
    await createDashboardNotification({
      userId: existing.doctor.userId,
      dedupeKey: `payout:${updated.id}:${input.status}`,
      kind: input.status === "PAID" ? "SUCCESS" : input.status === "CANCELLED" ? "WARNING" : "INFO",
      department: "HEALTHCARE",
      title: `Payout ${input.status.toLowerCase()}`,
      message: `${updated.code} · BDT ${Number(updated.amount).toFixed(2)}`,
      href: "/admin/healthcare/finance",
    });
  }

  return updated;
}

// ---------------------------------------------------------------------------
// 5. Cancellation & Refund Policy + Workflow
// ---------------------------------------------------------------------------

export async function getRefundPolicyConfig(): Promise<RefundPolicyConfig> {
  const record = await db.systemSetting.findUnique({
    where: { key: REFUND_POLICY_SETTING_KEY },
    select: { value: true },
  });
  if (!record?.value || typeof record.value !== "object" || Array.isArray(record.value)) {
    return DEFAULT_REFUND_POLICY;
  }
  const v = record.value as Record<string, unknown>;
  const num = (key: string, fallback: number) =>
    typeof v[key] === "number" && Number.isFinite(v[key] as number) ? (v[key] as number) : fallback;
  return {
    doctorCancelRefundPercent: num("doctorCancelRefundPercent", 100),
    earlyCancelHours: num("earlyCancelHours", 24),
    earlyCancelRefundPercent: num("earlyCancelRefundPercent", 100),
    lateCancelHours: num("lateCancelHours", 4),
    lateCancelRefundPercent: num("lateCancelRefundPercent", 50),
    noShowRefundPercent: num("noShowRefundPercent", 0),
  };
}

export async function saveRefundPolicyConfig(actorId: string, config: RefundPolicyConfig) {
  await db.systemSetting.upsert({
    where: { key: REFUND_POLICY_SETTING_KEY },
    update: { value: config as unknown as Prisma.InputJsonValue },
    create: { key: REFUND_POLICY_SETTING_KEY, value: config as unknown as Prisma.InputJsonValue },
  });

  await writeAuditLog({
    actorId,
    action: "UPDATE",
    department: "SYSTEM",
    targetType: "FinanceRefundPolicy",
    metadata: config,
  });
}

export async function listFinanceRefundRequests(take = 80) {
  return db.financeRefundRequest.findMany({
    orderBy: { createdAt: "desc" },
    take,
    include: {
      account: {
        select: {
          id: true,
          referenceCode: true,
          domain: true,
          currency: true,
          paidAmount: true,
          refundedAmount: true,
          user: { select: { name: true, phone: true } },
        },
      },
      appointment: {
        select: { code: true, appointmentDate: true, startTime: true, patientName: true },
      },
      requestedBy: { select: { name: true } },
      reviewedBy: { select: { name: true } },
      refundedBy: { select: { name: true } },
      paymentTransaction: { select: { code: true, transactionReference: true } },
    },
  });
}

export async function createFinanceRefundRequest(input: {
  accountId: string;
  actorId: string;
  cancelledBy: "PATIENT" | "DOCTOR" | "ADMIN";
  hoursBeforeAppointment?: number;
  requestedAmount?: number | null;
  reason: string;
}) {
  const account = await db.paymentAccount.findUnique({
    where: { id: input.accountId },
  });
  if (!account) throw new FinanceError("Payment account not found.");
  const netPaid = Math.max(0, Number(account.paidAmount) - Number(account.refundedAmount));
  if (netPaid <= 0) throw new FinanceError("No verified paid balance is available to refund.");

  let appointmentId: string | null = null;
  let hoursBefore = input.hoursBeforeAppointment ?? 24;
  if (account.domain === "HEALTHCARE" && account.referenceType === "Appointment") {
    const appt = await db.appointment.findUnique({
      where: { id: account.referenceId },
      select: { id: true, appointmentDate: true },
    });
    if (appt) {
      appointmentId = appt.id;
      if (input.hoursBeforeAppointment == null) {
        const diffMs = appt.appointmentDate.getTime() - Date.now();
        hoursBefore = Math.max(0, diffMs / (1000 * 60 * 60));
      }
    }
  }

  const policy = await getRefundPolicyConfig();
  const evaluation = evaluateRefundPolicy({
    cancelledBy: input.cancelledBy,
    hoursBeforeAppointment: hoursBefore,
    paidAmount: netPaid,
    policy,
  });

  const requestedAmount =
    input.requestedAmount != null && input.requestedAmount > 0
      ? Math.min(netPaid, input.requestedAmount)
      : evaluation.recommendedAmount > 0
        ? evaluation.recommendedAmount
        : netPaid;

  const created = await db.financeRefundRequest.create({
    data: {
      code: code("RFR"),
      accountId: account.id,
      appointmentId,
      requestedAmount: dec(requestedAmount),
      policyRule: `${evaluation.ruleCode}: ${evaluation.explanation}`,
      cancelledBy: input.cancelledBy,
      reason: input.reason.trim(),
      status: "REQUESTED",
      requestedById: input.actorId,
    },
  });

  await writeAuditLog({
    actorId: input.actorId,
    action: "CREATE",
    department: "SYSTEM",
    targetType: "FinanceRefundRequest",
    targetId: created.id,
    metadata: {
      code: created.code,
      referenceCode: account.referenceCode,
      requestedAmount,
      policyRule: evaluation.ruleCode,
    },
  });

  return created;
}

export async function reviewFinanceRefundRequest(input: {
  refundRequestId: string;
  actorId: string;
  status: FinanceRefundStatus;
  approvedAmount?: number | null;
  refundMethod?: ManualPaymentMethod | null;
  transactionReference?: string | null;
  reviewNote?: string | null;
}) {
  const existing = await db.financeRefundRequest.findUnique({
    where: { id: input.refundRequestId },
    include: { account: true },
  });
  if (!existing) throw new FinanceError("Refund request not found.");
  if (existing.status === "REFUNDED" || existing.status === "REJECTED") {
    throw new FinanceError(`Refund request is already finalized as ${existing.status}.`);
  }

  let paymentTransactionId: string | null = existing.paymentTransactionId;
  const amount =
    input.approvedAmount != null && input.approvedAmount > 0
      ? input.approvedAmount
      : Number(existing.approvedAmount ?? existing.requestedAmount);

  if (input.status === "REFUNDED") {
    const result = await recordVerifiedTransaction({
      accountId: existing.accountId,
      actorId: input.actorId,
      type: "REFUND",
      amount,
      method: input.refundMethod ?? "CASH",
      transactionReference: input.transactionReference?.trim() || existing.code,
      note: input.reviewNote?.trim() || `Refund request ${existing.code}: ${existing.reason}`,
    });
    paymentTransactionId = result.transaction.id;
  }

  const updated = await db.financeRefundRequest.update({
    where: { id: existing.id },
    data: {
      status: input.status,
      approvedAmount: input.status === "APPROVED" || input.status === "REFUNDED" ? dec(amount) : existing.approvedAmount,
      refundMethod: input.refundMethod ?? existing.refundMethod,
      transactionReference: input.transactionReference?.trim() || existing.transactionReference,
      reviewNote: input.reviewNote?.trim() || existing.reviewNote,
      reviewedById: input.actorId,
      reviewedAt: new Date(),
      refundedById: input.status === "REFUNDED" ? input.actorId : existing.refundedById,
      refundedAt: input.status === "REFUNDED" ? new Date() : existing.refundedAt,
      paymentTransactionId,
    },
  });

  await writeAuditLog({
    actorId: input.actorId,
    action: "STATUS_CHANGE",
    department: "SYSTEM",
    targetType: "FinanceRefundRequest",
    targetId: updated.id,
    metadata: {
      code: updated.code,
      from: existing.status,
      to: input.status,
      amount,
      transactionReference: updated.transactionReference,
    },
  });

  return updated;
}

// ---------------------------------------------------------------------------
// 6. Clinic Expenses & Daily Cash Register
// ---------------------------------------------------------------------------

export async function listClinicExpenses(input?: {
  from?: Date | null;
  to?: Date | null;
  category?: ExpenseCategory | null;
  take?: number;
}) {
  return db.clinicExpense.findMany({
    where: {
      ...(input?.category ? { category: input.category } : {}),
      ...(input?.from || input?.to
        ? {
            expenseDate: {
              ...(input.from ? { gte: input.from } : {}),
              ...(input.to ? { lte: input.to } : {}),
            },
          }
        : {}),
    },
    orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
    take: input?.take ?? 100,
    include: {
      createdBy: { select: { name: true } },
      voidedBy: { select: { name: true } },
    },
  });
}

export async function createClinicExpense(input: {
  actorId: string;
  category: ExpenseCategory;
  title: string;
  vendor?: string | null;
  amount: number;
  paymentMethod: ManualPaymentMethod;
  expenseDate: Date;
  referenceNo?: string | null;
  note?: string | null;
}) {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new FinanceError("Expense amount must be greater than zero.");
  }
  const expense = await db.clinicExpense.create({
    data: {
      code: code("EXP"),
      category: input.category,
      title: input.title.trim(),
      vendor: input.vendor?.trim() || null,
      amount: dec(input.amount),
      currency: "BDT",
      paymentMethod: input.paymentMethod,
      expenseDate: input.expenseDate,
      referenceNo: input.referenceNo?.trim() || null,
      note: input.note?.trim() || null,
      createdById: input.actorId,
    },
  });

  await writeAuditLog({
    actorId: input.actorId,
    action: "CREATE",
    department: "SYSTEM",
    targetType: "ClinicExpense",
    targetId: expense.id,
    metadata: {
      code: expense.code,
      category: expense.category,
      title: expense.title,
      amount: input.amount,
      paymentMethod: input.paymentMethod,
    },
  });

  return expense;
}

export async function voidClinicExpense(input: {
  expenseId: string;
  actorId: string;
  reason: string;
}) {
  if (input.reason.trim().length < 3) {
    throw new FinanceError("Provide a void reason (at least 3 characters).");
  }
  const existing = await db.clinicExpense.findUnique({ where: { id: input.expenseId } });
  if (!existing) throw new FinanceError("Expense entry not found.");
  if (existing.isVoided) throw new FinanceError("Expense entry is already voided.");

  await db.clinicExpense.update({
    where: { id: existing.id },
    data: {
      isVoided: true,
      voidedAt: new Date(),
      voidedById: input.actorId,
      voidReason: input.reason.trim(),
    },
  });

  await writeAuditLog({
    actorId: input.actorId,
    action: "STATUS_CHANGE",
    department: "SYSTEM",
    targetType: "ClinicExpenseVoid",
    targetId: existing.id,
    metadata: {
      code: existing.code,
      amount: Number(existing.amount),
      voidReason: input.reason.trim(),
    },
  });
}

export async function computeLiveCashPosition(dateStr?: string) {
  const targetStr = dateStr || dhakaTodayString();
  const { from, to } = dhakaDateRangeForDay(targetStr);
  const dateOnly = new Date(`${targetStr}T00:00:00.000Z`);

  const [txs, expenses] = await Promise.all([
    db.paymentTransaction.findMany({
      where: {
        status: "VERIFIED",
        verifiedAt: { gte: from, lte: to },
      },
      include: {
        gatewayAttempt: { select: { provider: true } },
      },
    }),
    db.clinicExpense.findMany({
      where: {
        expenseDate: dateOnly,
        isVoided: false,
      },
      select: { amount: true, paymentMethod: true },
    }),
  ]);

  let systemCashCollected = 0;
  let systemPosCollected = 0;
  let systemMfsCollected = 0;
  let cashRefunds = 0;
  for (const tx of txs) {
    const bucket = classifyPaymentMethodBucket({
      method: tx.method,
      gatewayAttemptId: tx.gatewayAttemptId,
      gatewayProvider: tx.gatewayAttempt?.provider ?? null,
    });
    const amt = Number(tx.amount);
    if (tx.type === "PAYMENT") {
      if (bucket === "CASH") systemCashCollected += amt;
      else if (bucket === "POS_CARD") systemPosCollected += amt;
      else systemMfsCollected += amt;
    } else if (tx.type === "REFUND" && bucket === "CASH") {
      cashRefunds += amt;
    }
  }

  const cashExpenses = expenses
    .filter((e) => e.paymentMethod === "CASH")
    .reduce((sum, e) => sum + Number(e.amount), 0);

  return {
    dateStr: targetStr,
    dateOnly,
    systemCashCollected: Math.round(systemCashCollected * 100) / 100,
    systemPosCollected: Math.round(systemPosCollected * 100) / 100,
    systemMfsCollected: Math.round(systemMfsCollected * 100) / 100,
    cashExpenses: Math.round(cashExpenses * 100) / 100,
    cashRefunds: Math.round(cashRefunds * 100) / 100,
  };
}

export async function listDailyCashRegisters(take = 30) {
  return db.dailyCashRegister.findMany({
    orderBy: [{ registerDate: "desc" }, { createdAt: "desc" }],
    take,
    include: {
      cashier: { select: { name: true, email: true } },
      verifiedBy: { select: { name: true } },
    },
  });
}

export async function openDailyCashRegister(input: {
  cashierUserId: string;
  openingCash: number;
  dateStr?: string;
}) {
  const live = await computeLiveCashPosition(input.dateStr);
  const summary = calculateCashRegisterSummary({
    openingCash: input.openingCash,
    systemCashCollected: live.systemCashCollected,
    cashExpenses: live.cashExpenses,
    cashRefunds: live.cashRefunds,
  });

  const created = await db.dailyCashRegister.create({
    data: {
      code: code("CSH"),
      registerDate: live.dateOnly,
      cashierUserId: input.cashierUserId,
      openingCash: dec(input.openingCash),
      systemCashCollected: dec(live.systemCashCollected),
      systemPosCollected: dec(live.systemPosCollected),
      systemMfsCollected: dec(live.systemMfsCollected),
      cashExpenses: dec(live.cashExpenses),
      cashRefunds: dec(live.cashRefunds),
      expectedClosingCash: dec(summary.expectedClosingCash),
      status: "OPEN",
    },
  });

  await writeAuditLog({
    actorId: input.cashierUserId,
    action: "CREATE",
    department: "SYSTEM",
    targetType: "DailyCashRegister",
    targetId: created.id,
    metadata: { code: created.code, openingCash: input.openingCash, date: live.dateStr },
  });

  return created;
}

export async function closeDailyCashRegister(input: {
  registerId: string;
  actorId: string;
  countedClosingCash: number;
  handoverTo?: string | null;
  handoverNote?: string | null;
}) {
  const existing = await db.dailyCashRegister.findUnique({ where: { id: input.registerId } });
  if (!existing) throw new FinanceError("Cash register not found.");
  if (existing.status === "VERIFIED") throw new FinanceError("A verified register cannot be edited.");

  const dateStr = existing.registerDate.toISOString().slice(0, 10);
  const live = await computeLiveCashPosition(dateStr);
  const summary = calculateCashRegisterSummary({
    openingCash: Number(existing.openingCash),
    systemCashCollected: live.systemCashCollected,
    cashExpenses: live.cashExpenses,
    cashRefunds: live.cashRefunds,
    countedClosingCash: input.countedClosingCash,
  });

  const updated = await db.dailyCashRegister.update({
    where: { id: existing.id },
    data: {
      systemCashCollected: dec(live.systemCashCollected),
      systemPosCollected: dec(live.systemPosCollected),
      systemMfsCollected: dec(live.systemMfsCollected),
      cashExpenses: dec(live.cashExpenses),
      cashRefunds: dec(live.cashRefunds),
      expectedClosingCash: dec(summary.expectedClosingCash),
      countedClosingCash: dec(input.countedClosingCash),
      variance: dec(summary.variance),
      handoverTo: input.handoverTo?.trim() || null,
      handoverNote: input.handoverNote?.trim() || null,
      status: "CLOSED",
      closedAt: new Date(),
    },
  });

  await writeAuditLog({
    actorId: input.actorId,
    action: "STATUS_CHANGE",
    department: "SYSTEM",
    targetType: "DailyCashRegister",
    targetId: updated.id,
    metadata: {
      code: updated.code,
      expectedClosingCash: summary.expectedClosingCash,
      countedClosingCash: input.countedClosingCash,
      variance: summary.variance,
      handoverTo: updated.handoverTo,
    },
  });

  return updated;
}

export async function verifyDailyCashRegister(input: {
  registerId: string;
  actorId: string;
}) {
  const existing = await db.dailyCashRegister.findUnique({ where: { id: input.registerId } });
  if (!existing) throw new FinanceError("Cash register not found.");
  if (existing.status !== "CLOSED") throw new FinanceError("Close the register before verifying.");

  const updated = await db.dailyCashRegister.update({
    where: { id: existing.id },
    data: { status: "VERIFIED", verifiedById: input.actorId, verifiedAt: new Date() },
  });

  await writeAuditLog({
    actorId: input.actorId,
    action: "VERIFY",
    department: "SYSTEM",
    targetType: "DailyCashRegister",
    targetId: updated.id,
    metadata: { code: updated.code, variance: Number(updated.variance) },
  });

  return updated;
}

// ---------------------------------------------------------------------------
// 7. Comprehensive Financial Report & Audit Log
// ---------------------------------------------------------------------------

export async function getClinicFinancialReport(input?: {
  from?: Date | null;
  to?: Date | null;
  periodLabel?: string;
}): Promise<FinanceReportExportData> {
  const dateFilter =
    input?.from || input?.to
      ? {
          ...(input.from ? { gte: input.from } : {}),
          ...(input.to ? { lte: input.to } : {}),
        }
      : undefined;

  const [verifiedTxs, expenses, doctorLedger, dueAccounts, superAdminApprovedCoursesRaw, allApprovedCourseIds] = await Promise.all([
    db.paymentTransaction.findMany({
      where: {
        status: "VERIFIED",
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
      include: {
        gatewayAttempt: { select: { provider: true } },
      },
    }),
    db.clinicExpense.findMany({
      where: {
        isVoided: false,
        ...(dateFilter ? { expenseDate: dateFilter } : {}),
      },
    }),
    getAllDoctorsFinanceLedger(input),
    db.paymentAccount.findMany({
      where: {
        status: { in: ["UNPAID", "PARTIAL", "PENDING_VERIFICATION", "FAILED"] },
      },
      include: {
        user: { select: { name: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
    db.courseEnrollment.findMany({
      where: {
        superAdminApprovedAt: dateFilter ? { not: null, ...dateFilter } : { not: null },
      },
      include: {
        user: { select: { name: true, phone: true, email: true } },
        course: { select: { title: true, price: true, currency: true } },
        superAdminApprovedBy: { select: { name: true } },
      },
      orderBy: { superAdminApprovedAt: "desc" },
      take: 100,
    }),
    db.courseEnrollment.findMany({
      where: { superAdminApprovedAt: { not: null } },
      select: { id: true },
    }),
  ]);
  const approvedCourseEnrollmentIds = new Set(allApprovedCourseIds.map((row) => row.id));

  let grossCollected = 0;
  let totalRefunds = 0;
  const methodMap = new Map<
    PaymentMethodBucket,
    { bucket: PaymentMethodBucket; count: number; collected: number; refunded: number; net: number }
  >();
  for (const b of [
    "CASH",
    "POS_CARD",
    "BKASH",
    "NAGAD",
    "ROCKET",
    "BANK_TRANSFER",
    "ONLINE_GATEWAY",
    "OTHER",
  ] as const) {
    methodMap.set(b, { bucket: b, count: 0, collected: 0, refunded: 0, net: 0 });
  }

  for (const tx of verifiedTxs) {
    const amt = Number(tx.amount);
    const bucket = classifyPaymentMethodBucket({
      method: tx.method,
      gatewayAttemptId: tx.gatewayAttemptId,
      gatewayProvider: tx.gatewayAttempt?.provider ?? null,
    });
    const entry = methodMap.get(bucket)!;
    entry.count += 1;
    if (tx.type === "PAYMENT") {
      grossCollected += amt;
      entry.collected += amt;
      entry.net += amt;
    } else if (tx.type === "REFUND") {
      totalRefunds += amt;
      entry.refunded += amt;
      entry.net -= amt;
    }
  }

  const expenseCatMap = new Map<string, { category: string; label: string; count: number; amount: number }>();
  let totalExpenses = 0;
  for (const exp of expenses) {
    const amt = Number(exp.amount);
    totalExpenses += amt;
    const prev = expenseCatMap.get(exp.category) ?? {
      category: exp.category,
      label: expenseCategoryLabel(exp.category),
      count: 0,
      amount: 0,
    };
    prev.count += 1;
    prev.amount += amt;
    expenseCatMap.set(exp.category, prev);
  }

  const doctorPayable = doctorLedger.reduce((s, d) => s + d.doctorEarning, 0);
  const clinicCommission = doctorLedger.reduce((s, d) => s + d.clinicCommission, 0);
  const pendingDoctorPayouts = doctorLedger.reduce((s, d) => s + d.pendingBalance, 0);
  const netRevenue = Math.max(0, grossCollected - totalRefunds);
  const netProfit = netRevenue - doctorPayable - totalExpenses;

  const dueRows = dueAccounts
    .filter(
      (acc) =>
        !(
          acc.domain === "LEARNING" &&
          acc.referenceType === "CourseEnrollment" &&
          approvedCourseEnrollmentIds.has(acc.referenceId)
        ),
    )
    .map((acc) => {
      const netPaid = Math.max(0, Number(acc.paidAmount) - Number(acc.refundedAmount));
      const outstanding = Math.max(0, Number(acc.amountDue) - netPaid);
      return {
        referenceCode: acc.referenceCode,
        domain: acc.domain,
        customerName: acc.user?.name ?? "Walk-in / Guest",
        amountDue: Math.round(Number(acc.amountDue) * 100) / 100,
        netPaid: Math.round(netPaid * 100) / 100,
        outstanding: Math.round(outstanding * 100) / 100,
        status: acc.status,
      };
    })
    .filter((row) => row.outstanding > 0);

  const superAdminApprovedCourses = superAdminApprovedCoursesRaw.map((row) => ({
    enrollmentId: row.id,
    studentName: row.user.name,
    studentContact: row.user.phone ?? row.user.email ?? "—",
    courseTitle: row.course.title,
    waivedAmount: Math.round(Number(row.course.price) * 100) / 100,
    currency: row.course.currency,
    approvedByName: row.superAdminApprovedBy?.name ?? "Super Admin",
    reason: row.superAdminApprovalReason ?? "Approved by Super Admin",
    approvedAt: row.superAdminApprovedAt,
    label: "Approved by Super Admin" as const,
  }));

  const totalDueOutstanding = dueRows.reduce((s, r) => s + r.outstanding, 0);

  return {
    periodLabel: input?.periodLabel ?? "All time",
    generatedAt: new Date(),
    currency: "BDT",
    summary: {
      grossCollected: Math.round(grossCollected * 100) / 100,
      totalRefunds: Math.round(totalRefunds * 100) / 100,
      netRevenue: Math.round(netRevenue * 100) / 100,
      doctorPayable: Math.round(doctorPayable * 100) / 100,
      clinicCommission: Math.round(clinicCommission * 100) / 100,
      totalExpenses: Math.round(totalExpenses * 100) / 100,
      netProfit: Math.round(netProfit * 100) / 100,
      totalDueOutstanding: Math.round(totalDueOutstanding * 100) / 100,
      pendingDoctorPayouts: Math.round(pendingDoctorPayouts * 100) / 100,
    },
    paymentMethods: [...methodMap.values()].filter((m) => m.count > 0 || m.bucket === "CASH" || m.bucket === "BKASH" || m.bucket === "NAGAD" || m.bucket === "POS_CARD"),
    doctorRows: doctorLedger.map((d) => ({
      doctorName: d.doctorName,
      department: d.departmentName,
      appointments: d.appointmentCount,
      grossFee: d.grossFee,
      collected: d.collectedAmount,
      clinicCommission: d.clinicCommission,
      doctorEarning: d.doctorEarning,
      withdrawn: d.withdrawnAmount,
      pendingPayout: d.pendingBalance,
    })),
    expenseByCategory: [...expenseCatMap.values()].sort((a, b) => b.amount - a.amount),
    dueAccounts: dueRows,
    superAdminApprovedCourses,
  };
}

export async function listFinanceAuditLogs(take = 120) {
  return db.auditLog.findMany({
    where: {
      targetType: {
        in: [
          "DoctorFeeRule",
          "FinanceDiscount",
          "FinanceAdditionalCharge",
          "FinanceAdjustmentVoid",
          "PaymentTransactionVoid",
          "DoctorCommissionRule",
          "DoctorPayout",
          "FinanceRefundPolicy",
          "FinanceRefundRequest",
          "ClinicExpense",
          "ClinicExpenseVoid",
          "DailyCashRegister",
          "PaymentTransaction",
          "PaymentAccount",
          "FinanceReportExport",
        ],
      },
    },
    orderBy: { createdAt: "desc" },
    take,
    include: {
      actor: { select: { name: true, email: true } },
    },
  });
}
