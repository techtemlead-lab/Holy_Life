import { randomUUID } from "node:crypto";
import {
  Prisma,
  type ManualPaymentMethod,
  type PaymentAccountStatus,
  type PaymentDomain,
  type PaymentTransactionStatus,
  type PaymentTransactionType,
} from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import {
  calculatePaymentBalance,
  isSupersededExternalGatewayTx,
  isUncompletedExternalGatewayTx,
} from "@/lib/finance/status";
import {
  normalizeTransactionReference,
  validateManualTransactionReference,
} from "@/lib/finance/validation";
import { executeGatewayRefundForAccount } from "@/lib/payments/gateway/refund";

type DbClient = Prisma.TransactionClient | typeof db;

export class FinanceError extends Error {}

function transactionCode(type: PaymentTransactionType): string {
  const prefix = type === "REFUND" ? "RFD" : type === "ADJUSTMENT" ? "ADJ" : "PAY";
  return `${prefix}-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()}`;
}

function decimal(value: number): Prisma.Decimal {
  return new Prisma.Decimal(value);
}

export async function ensurePaymentAccount(input: {
  userId?: string | null;
  domain: PaymentDomain;
  referenceType: string;
  referenceId: string;
  referenceCode: string;
  description: string;
  amountDue: number | string | { toString(): string };
  currency?: string;
}) {
  const amountDue = Number(input.amountDue.toString());
  if (!Number.isFinite(amountDue) || amountDue < 0) throw new FinanceError("Payment amount due is invalid.");

  return db.paymentAccount.upsert({
    where: {
      domain_referenceType_referenceId: {
        domain: input.domain,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
      },
    },
    update: {
      userId: input.userId ?? null,
      referenceCode: input.referenceCode,
      description: input.description,
      amountDue: decimal(amountDue),
      currency: input.currency ?? "BDT",
    },
    create: {
      userId: input.userId ?? null,
      domain: input.domain,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      referenceCode: input.referenceCode,
      description: input.description,
      amountDue: decimal(amountDue),
      currency: input.currency ?? "BDT",
    },
  });
}

export async function reconcilePaymentAccountForReference(input: {
  domain: PaymentDomain;
  referenceType: "Appointment" | "CommerceOrder" | "CourseEnrollment" | "WellnessEnrollment";
  referenceId: string;
}) {
  if (input.referenceType === "Appointment") {
    const appointment = await db.appointment.findUnique({
      where: { id: input.referenceId },
      include: { doctor: { select: { name: true } } },
    });
    if (!appointment) throw new FinanceError("Appointment was not found.");
    return ensurePaymentAccount({
      userId: appointment.userId,
      domain: "HEALTHCARE",
      referenceType: "Appointment",
      referenceId: appointment.id,
      referenceCode: appointment.code,
      description: `${appointment.doctor.name} consultation`,
      amountDue: appointment.fee,
      currency: "BDT",
    });
  }

  if (input.referenceType === "CommerceOrder") {
    const order = await db.commerceOrder.findUnique({ where: { id: input.referenceId } });
    if (!order) throw new FinanceError("Order was not found.");
    return ensurePaymentAccount({
      userId: order.userId,
      domain: "COMMERCE",
      referenceType: "CommerceOrder",
      referenceId: order.id,
      referenceCode: order.code,
      description: "Holy Life shop order",
      amountDue: order.grandTotal,
      currency: order.currency,
    });
  }

  if (input.referenceType === "WellnessEnrollment") {
    const enrollment = await db.wellnessEnrollment.findUnique({
      where: { id: input.referenceId },
      include: { program: { select: { name: true, price: true, currency: true } } },
    });
    if (!enrollment) throw new FinanceError("Wellness enrollment was not found.");
    if (Number(enrollment.program.price) <= 0) return null;

    return ensurePaymentAccount({
      userId: enrollment.userId,
      domain: "HEALTHCARE",
      referenceType: "WellnessEnrollment",
      referenceId: enrollment.id,
      referenceCode: enrollment.id,
      description: `${enrollment.program.name} wellness program`,
      amountDue: enrollment.program.price,
      currency: enrollment.program.currency,
    });
  }

  const enrollment = await db.courseEnrollment.findUnique({
    where: { id: input.referenceId },
    include: { course: { select: { title: true, price: true, currency: true } } },
  });
  if (!enrollment) throw new FinanceError("Enrollment was not found.");
  if (Number(enrollment.course.price) <= 0) return null;

  return ensurePaymentAccount({
    userId: enrollment.userId,
    domain: "LEARNING",
    referenceType: "CourseEnrollment",
    referenceId: enrollment.id,
    referenceCode: enrollment.id,
    description: enrollment.course.title,
    amountDue: enrollment.course.price,
    currency: enrollment.course.currency,
  });
}

async function accountTotals(client: DbClient, accountId: string) {
  const account = await client.paymentAccount.findUnique({
    where: { id: accountId },
    include: { transactions: true },
  });
  if (!account) throw new FinanceError("Payment account was not found.");

  let verifiedPayments = 0;
  let verifiedRefunds = 0;
  let pendingPayments = 0;
  let rejectedPayments = 0;

  for (const transaction of account.transactions) {
    const amount = Number(transaction.amount);
    if (transaction.status === "VERIFIED" && transaction.type === "PAYMENT") {
      verifiedPayments += amount;
    } else if (transaction.status === "VERIFIED" && transaction.type === "REFUND") {
      verifiedRefunds += amount;
    } else if (
      transaction.status === "PENDING" &&
      transaction.type === "PAYMENT" &&
      !isUncompletedExternalGatewayTx(transaction)
    ) {
      pendingPayments += amount;
    } else if (
      transaction.status === "REJECTED" &&
      transaction.type === "PAYMENT" &&
      !isSupersededExternalGatewayTx(transaction)
    ) {
      rejectedPayments += amount;
    }
  }

  return {
    account,
    ...calculatePaymentBalance({
      amountDue: Number(account.amountDue),
      openingPaidAmount: Number(account.openingPaidAmount),
      openingRefundedAmount: Number(account.openingRefundedAmount),
      verifiedPayments,
      verifiedRefunds,
      pendingPayments,
      rejectedPayments,
    }),
    pendingPayments,
  };
}

async function syncLegacyStatus(
  client: Prisma.TransactionClient,
  account: {
    domain: PaymentDomain;
    referenceType: string;
    referenceId: string;
  },
  status: PaymentAccountStatus,
  actorId?: string | null,
) {
  if (account.domain === "HEALTHCARE" && account.referenceType === "Appointment") {
    const legacy =
      status === "PAID"
        ? "PAID"
        : status === "PARTIAL"
          ? "PARTIAL"
          : status === "REFUNDED"
            ? "REFUNDED"
            : "UNPAID";
    await client.appointment.updateMany({
      where: { id: account.referenceId },
      data: { paymentStatus: legacy, updatedById: actorId ?? undefined },
    });
  }

  if (account.domain === "COMMERCE" && account.referenceType === "CommerceOrder") {
    const legacy =
      status === "PENDING_VERIFICATION"
        ? "PENDING_VERIFICATION"
        : status === "PAID"
          ? "PAID"
          : status === "PARTIAL"
            ? "PARTIAL"
            : status === "REFUNDED"
              ? "REFUNDED"
              : "UNPAID";
    await client.commerceOrder.updateMany({
      where: { id: account.referenceId },
      data: { paymentStatus: legacy, updatedById: actorId ?? undefined },
    });
  }
}

async function refreshPaymentAccountInTransaction(
  tx: Prisma.TransactionClient,
  accountId: string,
  actorId?: string | null,
) {
  const totals = await accountTotals(tx, accountId);
  const updated = await tx.paymentAccount.update({
    where: { id: accountId },
    data: {
      status: totals.status,
      paidAmount: decimal(totals.grossPaid),
      refundedAmount: decimal(totals.refunded),
    },
  });
  await syncLegacyStatus(tx, updated, totals.status, actorId);
  return { ...totals, account: updated };
}

async function runFinanceTransaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await db.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 20_000,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034" &&
        attempt < 3
      ) {
        continue;
      }
      throw error;
    }
  }

  throw new FinanceError("Finance transaction could not be completed.");
}

export async function refreshPaymentAccount(accountId: string, actorId?: string | null) {
  return runFinanceTransaction((tx) =>
    refreshPaymentAccountInTransaction(tx, accountId, actorId),
  );
}

export async function assertManualTransactionReferenceAvailable(
  client: DbClient,
  rawReference: string | null | undefined,
  options?: { ignoreTransactionId?: string },
): Promise<string | null> {
  const normalized = normalizeTransactionReference(rawReference);
  if (!normalized) return null;
  const rawTrimmed = rawReference?.trim() ?? normalized;

  const existing = await client.paymentTransaction.findFirst({
    where: {
      type: "PAYMENT",
      status: { in: ["PENDING", "VERIFIED"] },
      ...(options?.ignoreTransactionId ? { id: { not: options.ignoreTransactionId } } : {}),
      OR: [
        { normalizedTransactionReference: normalized },
        { transactionReference: { equals: rawTrimmed, mode: "insensitive" } },
        { transactionReference: { equals: normalized, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      code: true,
      accountId: true,
      account: { select: { referenceCode: true } },
    },
  });

  if (existing) {
    throw new FinanceError(
      `This Transaction ID (${normalized}) has already been used. Every manual payment must use a unique Transaction ID.`,
    );
  }

  return normalized;
}

function isUniqueTrxError(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return false;
  }
  const target = JSON.stringify(error.meta ?? "");
  return target.includes("normalizedTransactionReference") || target.includes("transactionReference");
}

export async function submitManualPayment(input: {
  accountId: string;
  userId: string;
  amount: number;
  method: ManualPaymentMethod;
  transactionReference?: string | null;
  note?: string | null;
}) {
  const validatedRef = validateManualTransactionReference(
    input.transactionReference ?? null,
    input.method,
  );

  try {
    return await runFinanceTransaction(async (tx) => {
      const totals = await accountTotals(tx, input.accountId);
      if (totals.account.userId !== input.userId) {
        throw new FinanceError("Payment account access denied.");
      }
      if (totals.account.status === "REFUNDED") {
        throw new FinanceError("A refunded account cannot accept a payment.");
      }

      if (validatedRef.normalized) {
        const existing = await tx.paymentTransaction.findFirst({
          where: {
            type: "PAYMENT",
            status: { in: ["PENDING", "VERIFIED"] },
            OR: [
              { normalizedTransactionReference: validatedRef.normalized },
              { transactionReference: { equals: validatedRef.normalized, mode: "insensitive" } },
            ],
          },
          orderBy: { createdAt: "asc" },
        });
        if (existing) {
          // Allow idempotent retry only for the exact same pending submission on the same account
          if (
            existing.accountId === input.accountId &&
            existing.submittedById === input.userId &&
            existing.status === "PENDING" &&
            Number(existing.amount) === input.amount &&
            existing.method === input.method
          ) {
            return existing;
          }
          throw new FinanceError(
            `This Transaction ID (${validatedRef.normalized}) has already been used. Every manual payment must use a unique Transaction ID.`,
          );
        }
      }

      const available = Math.max(0, totals.outstanding - totals.pendingPayments);
      if (input.amount > available + 0.001) {
        if (totals.outstanding <= 0.001) {
          throw new FinanceError("This payment account is already settled.");
        }
        if (totals.pendingPayments > 0 && available <= 0.001) {
          throw new FinanceError(
            "A payment covering the full outstanding balance is already pending finance verification.",
          );
        }
        if (totals.pendingPayments > 0) {
          throw new FinanceError(
            `Payment exceeds the remaining payable balance (${totals.account.currency} ${available.toFixed(2)} available while ${totals.account.currency} ${totals.pendingPayments.toFixed(2)} is pending verification).`,
          );
        }
        throw new FinanceError("Payment exceeds the outstanding balance.");
      }

      const transaction = await tx.paymentTransaction.create({
        data: {
          code: transactionCode("PAYMENT"),
          accountId: input.accountId,
          type: "PAYMENT",
          amount: decimal(input.amount),
          method: input.method,
          status: "PENDING",
          transactionReference: validatedRef.raw,
          normalizedTransactionReference: validatedRef.normalized,
          note: input.note ?? null,
          submittedById: input.userId,
        },
      });

      await refreshPaymentAccountInTransaction(tx, input.accountId, input.userId);
      return transaction;
    });
  } catch (error) {
    if (isUniqueTrxError(error)) {
      throw new FinanceError(
        `This Transaction ID (${validatedRef.normalized ?? ""}) has already been used. Please enter a unique Transaction ID.`,
      );
    }
    throw error;
  }
}

export async function recordVerifiedTransactionInTransaction(
  tx: Prisma.TransactionClient,
  input: {
    accountId: string;
    actorId: string;
    code?: string;
    type: Extract<PaymentTransactionType, "PAYMENT" | "REFUND">;
    amount: number;
    method?: ManualPaymentMethod | null;
    transactionReference?: string | null;
    note?: string | null;
  },
) {
  const totals = await accountTotals(tx, input.accountId);

  if (input.type === "PAYMENT" && input.amount > totals.outstanding + 0.001) {
    throw new FinanceError("Payment exceeds the outstanding balance.");
  }
  if (input.type === "REFUND" && input.amount > totals.netPaid + 0.001) {
    throw new FinanceError("Refund exceeds the verified net paid amount.");
  }

  const normalizedRef =
    input.type === "PAYMENT" && input.transactionReference
      ? await assertManualTransactionReferenceAvailable(tx, input.transactionReference)
      : null;

  try {
    const transaction = await tx.paymentTransaction.create({
      data: {
        code: input.code ?? transactionCode(input.type),
        accountId: input.accountId,
        type: input.type,
        amount: decimal(input.amount),
        method: input.method ?? null,
        status: "VERIFIED",
        transactionReference:
          input.type === "PAYMENT" && normalizedRef
            ? normalizedRef
            : input.transactionReference ?? null,
        normalizedTransactionReference: input.type === "PAYMENT" ? normalizedRef : null,
        note: input.note ?? null,
        submittedById: input.actorId,
        verifiedById: input.actorId,
        verifiedAt: new Date(),
      },
      include: { account: true },
    });

    const refreshed = await refreshPaymentAccountInTransaction(
      tx,
      input.accountId,
      input.actorId,
    );

    return { transaction, refreshed };
  } catch (error) {
    if (isUniqueTrxError(error)) {
      throw new FinanceError(
        `This Transaction ID (${normalizedRef ?? ""}) has already been used. Please enter a unique Transaction ID.`,
      );
    }
    throw error;
  }
}

export async function recordVerifiedGatewayPaymentInTransaction(
  tx: Prisma.TransactionClient,
  input: {
    accountId: string;
    userId: string;
    gatewayAttemptId: string;
    amount: number;
    transactionReference: string;
    note?: string | null;
  },
) {
  const existing = await tx.paymentTransaction.findUnique({
    where: { gatewayAttemptId: input.gatewayAttemptId },
    include: { account: true },
  });
  if (existing) {
    return { transaction: existing, conflict: null as string | null };
  }

  const totals = await accountTotals(tx, input.accountId);
  if (totals.account.userId !== input.userId) {
    throw new FinanceError("Gateway payment account access denied.");
  }
  if (input.amount > totals.outstanding + 0.001) {
    return { transaction: null, conflict: "AMOUNT_EXCEEDS_OUTSTANDING" };
  }

  const transaction = await tx.paymentTransaction.create({
    data: {
      code: transactionCode("PAYMENT"),
      accountId: input.accountId,
      type: "PAYMENT",
      amount: decimal(input.amount),
      method: null,
      status: "VERIFIED",
      transactionReference: input.transactionReference,
      note: input.note ?? "Verified automatically through the online payment gateway.",
      submittedById: input.userId,
      verifiedAt: new Date(),
      gatewayAttemptId: input.gatewayAttemptId,
    },
    include: { account: true },
  });

  await refreshPaymentAccountInTransaction(tx, input.accountId, input.userId);

  if (transaction.account.domain === "COMMERCE" && transaction.account.referenceType === "CommerceOrder") {
    await tx.commerceOrder.updateMany({
      where: { id: transaction.account.referenceId },
      data: { paymentMethod: "ONLINE_GATEWAY", updatedById: input.userId },
    });
  }

  return { transaction, conflict: null as string | null };
}

export async function recordVerifiedTransaction(input: {
  accountId: string;
  actorId: string;
  type: Extract<PaymentTransactionType, "PAYMENT" | "REFUND">;
  amount: number;
  method?: ManualPaymentMethod | null;
  transactionReference?: string | null;
  note?: string | null;
  executeGatewayRefund?: boolean;
  refundSku?: string;
}) {
  let effectiveReference = input.transactionReference ?? null;
  let effectiveNote = input.note ?? null;

  if (input.type === "REFUND" && input.executeGatewayRefund) {
    const totals = await accountTotals(db, input.accountId);
    if (input.amount > totals.netPaid + 0.001) {
      throw new FinanceError("Refund exceeds the verified net paid amount.");
    }
    const gatewayRefund = await executeGatewayRefundForAccount({
      accountId: input.accountId,
      amount: input.amount,
      reason: input.note || "Finance refund",
      sku: input.refundSku || totals.account.referenceCode,
      referenceId: totals.account.referenceCode,
    });
    if (gatewayRefund.executed) {
      effectiveReference = effectiveReference || `${gatewayRefund.provider}:REFUND:${gatewayRefund.refundReference}`;
      effectiveNote = `${input.note || "Gateway refund completed."} (${gatewayRefund.provider} refund ${gatewayRefund.refundReference})`;
    }
  }

  const result = await runFinanceTransaction((tx) =>
    recordVerifiedTransactionInTransaction(tx, {
      ...input,
      transactionReference: effectiveReference,
      note: effectiveNote,
    }),
  );

  await createDashboardNotification({
    userId: result.transaction.account.userId,
    dedupeKey: `payment:${result.transaction.id}:verified`,
    kind: input.type === "REFUND" ? "WARNING" : "SUCCESS",
    department:
      result.transaction.account.domain === "HEALTHCARE"
        ? "HEALTHCARE"
        : result.transaction.account.domain === "COMMERCE"
          ? "COMMERCE"
          : "LEARNING",
    title: input.type === "REFUND" ? "Manual refund recorded" : "Manual payment recorded",
    message: `${result.transaction.code} · ${result.transaction.account.currency} ${input.amount.toFixed(2)}`,
    href: "/dashboard/payments",
  });

  return result;
}

export async function reviewPendingTransaction(input: {
  transactionId: string;
  actorId: string;
  status: Extract<PaymentTransactionStatus, "VERIFIED" | "REJECTED">;
  note?: string | null;
}) {
  let result;
  try {
    result = await runFinanceTransaction(async (tx) => {
      const current = await tx.paymentTransaction.findUnique({
        where: { id: input.transactionId },
        include: { account: true },
      });
      if (!current) throw new FinanceError("Payment transaction was not found.");
      if (current.status !== "PENDING") {
        throw new FinanceError("Only pending transactions can be reviewed.");
      }

      if (input.status === "VERIFIED" && current.type === "PAYMENT") {
        const totals = await accountTotals(tx, current.accountId);
        const otherPending = Math.max(0, totals.pendingPayments - Number(current.amount));
        const available = Math.max(0, totals.outstanding - otherPending);
        if (Number(current.amount) > available + 0.001) {
          throw new FinanceError("Verified amount would exceed the outstanding balance.");
        }
      }

      let nextNormalizedRef = current.normalizedTransactionReference;
      if (input.status === "REJECTED") {
        // Release unique TrxID lock on rejection while keeping transactionReference for audit trail
        nextNormalizedRef = null;
      } else if (
        input.status === "VERIFIED" &&
        current.type === "PAYMENT" &&
        current.transactionReference
      ) {
        nextNormalizedRef = await assertManualTransactionReferenceAvailable(
          tx,
          current.transactionReference,
          { ignoreTransactionId: current.id },
        );
      }

      const transaction = await tx.paymentTransaction.update({
        where: { id: current.id },
        data: {
          status: input.status,
          normalizedTransactionReference: nextNormalizedRef,
          verifiedById: input.actorId,
          verifiedAt: new Date(),
          note: input.note ?? current.note,
        },
      });

      await refreshPaymentAccountInTransaction(tx, current.accountId, input.actorId);
      return { transaction, account: current.account };
    });
  } catch (error) {
    if (isUniqueTrxError(error)) {
      throw new FinanceError(
        "This Transaction ID has already been verified on another payment.",
      );
    }
    throw error;
  }

  await createDashboardNotification({
    userId: result.account.userId,
    dedupeKey: `payment:${result.transaction.id}:review:${input.status}`,
    kind: input.status === "VERIFIED" ? "SUCCESS" : "WARNING",
    department:
      result.account.domain === "HEALTHCARE"
        ? "HEALTHCARE"
        : result.account.domain === "COMMERCE"
          ? "COMMERCE"
          : "LEARNING",
    title: input.status === "VERIFIED" ? "Payment verified" : "Payment rejected",
    message: `${result.transaction.code} · ${result.account.referenceCode}`,
    href: "/dashboard/payments",
  });

  return result.transaction;
}

export async function paymentAccountSnapshot(accountId: string) {
  return accountTotals(db, accountId);
}
