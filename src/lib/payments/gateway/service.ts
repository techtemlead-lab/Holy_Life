import { randomUUID } from "node:crypto";
import { Prisma, type PaymentGatewayAttemptStatus } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/auth/audit";
import { applyStockDelta } from "@/lib/commerce/stock";
import { db } from "@/lib/db";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { recordVerifiedGatewayPaymentInTransaction } from "@/lib/finance/service";
import { isUncompletedExternalGatewayTx } from "@/lib/finance/status";
import { paymentGatewayConfig, type PaymentGatewayProviderCode } from "@/lib/payments/gateway/config";
import { createBkashPayment, executeBkashPayment, queryBkashPayment, runWithBkashConfig, type BkashPaymentResponse } from "@/lib/payments/gateway/bkash";
import {
  listActiveRuntimeGateways,
  resolveBkashRuntimeConfig,
  resolveDoctorProfileIdForAccount,
  resolveSslCommerzRuntimeConfig,
} from "@/lib/payments/gateway/runtime";
import {
  createSslCommerzSession,
  querySslCommerzTransaction,
  runWithSslCommerzConfig,
  type SslCommerzValidation,
  validateSslCommerzTransaction,
} from "@/lib/payments/gateway/sslcommerz";
import { gatewayAmount, gatewayEvidenceIssue, normalizedCurrency } from "@/lib/payments/gateway/validation";

export { executeGatewayRefundForAccount, selectGatewayRefundTarget } from "@/lib/payments/gateway/refund";

export class PaymentGatewayError extends Error {}

type BillingInput = {
  addressLine1: string;
  city: string;
  district?: string | null;
  postalCode?: string | null;
};

function gatewayCode(): string {
  return `GW-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()}`;
}

function providerTransactionId(): string {
  return `HL${Date.now().toString(36).toUpperCase()}${randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()}`.slice(0, 30);
}

function decimal(value: number): Prisma.Decimal {
  return new Prisma.Decimal(value.toFixed(2));
}

async function serializable<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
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
  throw new PaymentGatewayError("Payment gateway operation could not be completed.");
}

function productProfile(domain: "HEALTHCARE" | "COMMERCE" | "LEARNING") {
  if (domain === "COMMERCE") {
    return { category: "health-commerce", profile: "physical-goods" as const };
  }
  if (domain === "LEARNING") {
    return { category: "education", profile: "non-physical-goods" as const };
  }
  return { category: "healthcare", profile: "non-physical-goods" as const };
}

async function createSslCommerzPaymentGatewayAttempt(input: {
  accountId: string;
  userId: string;
  amount: number;
  idempotencyKey: string;
  billing: BillingInput;
}) {
  const doctorProfileId = await resolveDoctorProfileIdForAccount(input.accountId);
  const config = await resolveSslCommerzRuntimeConfig({ doctorProfileId });
  const amount = gatewayAmount(input.amount);

  const prepareAttempt = () => serializable(async (tx) => {
    const duplicate = await tx.paymentGatewayAttempt.findUnique({
      where: { userId_idempotencyKey: { userId: input.userId, idempotencyKey: input.idempotencyKey } },
    });
    if (duplicate) return { attempt: duplicate, created: false as const };

    const account = await tx.paymentAccount.findFirst({
      where: { id: input.accountId, userId: input.userId },
      include: {
        user: {
          select: {
            name: true,
            email: true,
            emailVerifiedAt: true,
            phone: true,
            phoneVerifiedAt: true,
          },
        },
        transactions: {
          select: {
            amount: true,
            type: true,
            status: true,
            method: true,
            transactionReference: true,
            note: true,
          },
        },
      },
    });
    if (!account) throw new PaymentGatewayError("Payment account was not found.");
    if (account.status === "REFUNDED") throw new PaymentGatewayError("A refunded account cannot accept payment.");
    if (account.domain === "COMMERCE" && account.referenceType === "CommerceOrder") {
      const commerceOrder = await tx.commerceOrder.findUnique({
        where: { id: account.referenceId },
        select: { status: true },
      });
      if (commerceOrder?.status === "CANCELLED") {
        throw new PaymentGatewayError("A cancelled order cannot accept online payment.");
      }
    }
    if (normalizedCurrency(account.currency) !== "BDT") {
      throw new PaymentGatewayError("SSLCOMMERZ payments are enabled only for BDT accounts.");
    }

    const accountUser = account.user;
    if (!accountUser) {
      throw new PaymentGatewayError("Online payment requires a user-owned payment account.");
    }
    if (!accountUser.phone) {
      throw new PaymentGatewayError("A phone number is required for online payment.");
    }
    if (!accountUser.phoneVerifiedAt && !accountUser.emailVerifiedAt) {
      throw new PaymentGatewayError("A verified phone number or email address is required for online payment.");
    }

    const customer = {
      name: accountUser.name,
      email: accountUser.email ?? `patient.${accountUser.phone}@holylife.example`,
      phone: accountUser.phone,
    };

    let verifiedPayments = Number(account.openingPaidAmount);
    let verifiedRefunds = Number(account.openingRefundedAmount);
    let pendingPayments = 0;
    for (const transaction of account.transactions) {
      const value = Number(transaction.amount);
      if (transaction.type === "PAYMENT" && transaction.status === "VERIFIED") verifiedPayments += value;
      if (transaction.type === "REFUND" && transaction.status === "VERIFIED") verifiedRefunds += value;
      if (
        transaction.type === "PAYMENT" &&
        transaction.status === "PENDING" &&
        !isUncompletedExternalGatewayTx(transaction)
      ) {
        pendingPayments += value;
      }
    }
    const outstanding = Math.max(0, Number(account.amountDue) - Math.max(0, verifiedPayments - verifiedRefunds));
    const available = Math.max(0, outstanding - pendingPayments);
    if (amount > available + 0.001) {
      throw new PaymentGatewayError("Online payment exceeds the available outstanding balance.");
    }

    const existingActive = await tx.paymentGatewayAttempt.findFirst({
      where: {
        accountId: account.id,
        status: { in: ["CREATED", "SESSION_CREATED", "VALIDATING", "REVIEW_REQUIRED"] },
      },
      orderBy: { createdAt: "desc" },
    });
    if (existingActive) {
      throw new PaymentGatewayError(
        existingActive.status === "REVIEW_REQUIRED"
          ? "A previous online payment requires finance review before another payment can be started."
          : "Another online payment attempt is still being reconciled for this account.",
      );
    }

    const attempt = await tx.paymentGatewayAttempt.create({
      data: {
        code: gatewayCode(),
        accountId: account.id,
        userId: input.userId,
        provider: "SSLCOMMERZ",
        status: "CREATED",
        idempotencyKey: input.idempotencyKey,
        providerTransactionId: providerTransactionId(),
        amount: decimal(amount),
        currency: "BDT",
        expiresAt: new Date(Date.now() + config.attemptTtlMinutes * 60_000),
      },
    });

    return { attempt, created: true as const, account, customer };
  });

  let prepared: Awaited<ReturnType<typeof prepareAttempt>>;
  try {
    prepared = await prepareAttempt();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const duplicate = await db.paymentGatewayAttempt.findUnique({
        where: {
          userId_idempotencyKey: {
            userId: input.userId,
            idempotencyKey: input.idempotencyKey,
          },
        },
      });
      if (duplicate) {
        prepared = { attempt: duplicate, created: false as const };
      } else {
        throw error;
      }
    } else {
      throw error;
    }
  }

  if (!prepared.created) {
    if (prepared.attempt.status === "SESSION_CREATED" && prepared.attempt.gatewayUrl) {
      return prepared.attempt;
    }
    throw new PaymentGatewayError("This payment request has already been used. Refresh and try again.");
  }

  try {
    const session = await runWithSslCommerzConfig(config, () =>
      createSslCommerzSession({
        transactionId: prepared.attempt.providerTransactionId,
        amount,
        currency: "BDT",
        attemptId: prepared.attempt.id,
        accountId: prepared.account.id,
        customer: {
          ...prepared.customer,
          addressLine1: input.billing.addressLine1,
          city: input.billing.city,
          district: input.billing.district,
          postalCode: input.billing.postalCode,
        },
        product: {
          name: prepared.account.description,
          ...productProfile(prepared.account.domain),
        },
      }),
    );

    return await db.paymentGatewayAttempt.update({
      where: { id: prepared.attempt.id },
      data: {
        status: "SESSION_CREATED",
        sessionKey: session.sessionKey,
        gatewayUrl: session.gatewayUrl,
        failureReason: null,
      },
    });
  } catch (error) {
    await db.paymentGatewayAttempt.update({
      where: { id: prepared.attempt.id },
      data: {
        status: "FAILED",
        failureReason: error instanceof Error ? error.message.slice(0, 500) : "Gateway session creation failed.",
        completedAt: new Date(),
        sessionKey: null,
        gatewayUrl: null,
      },
    });
    throw new PaymentGatewayError(error instanceof Error ? error.message : "Online payment session could not be created.");
  }
}


async function createBkashPaymentGatewayAttempt(input: {
  accountId: string;
  userId: string;
  amount: number;
  idempotencyKey: string;
  billing: BillingInput;
}) {
  const doctorProfileId = await resolveDoctorProfileIdForAccount(input.accountId);
  const config = await resolveBkashRuntimeConfig({ doctorProfileId });
  const amount = gatewayAmount(input.amount);
  const providerKey = `bkash:${input.idempotencyKey}`.slice(0, 200);

  const prepareAttempt = () => serializable(async (tx) => {
    const duplicate = await tx.paymentGatewayAttempt.findUnique({
      where: { userId_idempotencyKey: { userId: input.userId, idempotencyKey: providerKey } },
    });
    if (duplicate) return { attempt: duplicate, created: false as const };

    const account = await tx.paymentAccount.findFirst({
      where: { id: input.accountId, userId: input.userId },
      include: {
        user: {
          select: {
            name: true,
            email: true,
            emailVerifiedAt: true,
            phone: true,
            phoneVerifiedAt: true,
          },
        },
        transactions: {
          select: {
            amount: true,
            type: true,
            status: true,
            method: true,
            transactionReference: true,
            note: true,
          },
        },
      },
    });
    if (!account) throw new PaymentGatewayError("Payment account was not found.");
    if (account.status === "REFUNDED") throw new PaymentGatewayError("A refunded account cannot accept payment.");
    if (account.domain === "COMMERCE" && account.referenceType === "CommerceOrder") {
      const commerceOrder = await tx.commerceOrder.findUnique({
        where: { id: account.referenceId },
        select: { status: true },
      });
      if (commerceOrder?.status === "CANCELLED") {
        throw new PaymentGatewayError("A cancelled order cannot accept online payment.");
      }
    }
    if (normalizedCurrency(account.currency) !== "BDT") {
      throw new PaymentGatewayError("bKash online payments are enabled only for BDT accounts.");
    }

    const accountUser = account.user;
    if (!accountUser) throw new PaymentGatewayError("Online payment requires a user-owned payment account.");
    if (!accountUser.phone) {
      throw new PaymentGatewayError("A phone number is required for online payment.");
    }
    if (!accountUser.phoneVerifiedAt && !accountUser.emailVerifiedAt) {
      throw new PaymentGatewayError("A verified phone number or email address is required for online payment.");
    }

    let verifiedPayments = Number(account.openingPaidAmount);
    let verifiedRefunds = Number(account.openingRefundedAmount);
    let pendingPayments = 0;
    for (const transaction of account.transactions) {
      const value = Number(transaction.amount);
      if (transaction.type === "PAYMENT" && transaction.status === "VERIFIED") verifiedPayments += value;
      if (transaction.type === "REFUND" && transaction.status === "VERIFIED") verifiedRefunds += value;
      if (
        transaction.type === "PAYMENT" &&
        transaction.status === "PENDING" &&
        !isUncompletedExternalGatewayTx(transaction)
      ) {
        pendingPayments += value;
      }
    }
    const outstanding = Math.max(0, Number(account.amountDue) - Math.max(0, verifiedPayments - verifiedRefunds));
    const available = Math.max(0, outstanding - pendingPayments);
    if (amount > available + 0.001) {
      throw new PaymentGatewayError("Online payment exceeds the available outstanding balance.");
    }

    const existingActive = await tx.paymentGatewayAttempt.findFirst({
      where: {
        accountId: account.id,
        status: { in: ["CREATED", "SESSION_CREATED", "VALIDATING", "REVIEW_REQUIRED"] },
      },
      orderBy: { createdAt: "desc" },
    });
    if (existingActive) {
      throw new PaymentGatewayError(
        existingActive.status === "REVIEW_REQUIRED"
          ? "A previous online payment requires finance review before another payment can be started."
          : "Another online payment attempt is still being reconciled for this account.",
      );
    }

    const attempt = await tx.paymentGatewayAttempt.create({
      data: {
        code: gatewayCode(),
        accountId: account.id,
        userId: input.userId,
        provider: "BKASH",
        status: "CREATED",
        idempotencyKey: providerKey,
        providerTransactionId: providerTransactionId(),
        amount: decimal(amount),
        currency: "BDT",
        expiresAt: new Date(Date.now() + config.attemptTtlMinutes * 60_000),
      },
    });

    return { attempt, created: true as const };
  });

  let prepared: Awaited<ReturnType<typeof prepareAttempt>>;
  try {
    prepared = await prepareAttempt();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const duplicate = await db.paymentGatewayAttempt.findUnique({
        where: { userId_idempotencyKey: { userId: input.userId, idempotencyKey: providerKey } },
      });
      if (duplicate) prepared = { attempt: duplicate, created: false as const };
      else throw error;
    } else {
      throw error;
    }
  }

  if (!prepared.created) {
    if (prepared.attempt.status === "SESSION_CREATED" && prepared.attempt.gatewayUrl) return prepared.attempt;
    throw new PaymentGatewayError("This bKash payment request has already been used. Refresh and try again.");
  }

  try {
    const created = await runWithBkashConfig(config, () =>
      createBkashPayment({
        merchantInvoiceNumber: prepared.attempt.providerTransactionId,
        payerReference: input.userId,
        amount,
        currency: "BDT",
      }),
    );

    return await db.paymentGatewayAttempt.update({
      where: { id: prepared.attempt.id },
      data: {
        status: "SESSION_CREATED",
        providerPaymentId: created.paymentId,
        gatewayUrl: created.gatewayUrl,
        providerStatus: created.providerStatus,
        failureReason: null,
      },
    });
  } catch (error) {
    await db.paymentGatewayAttempt.update({
      where: { id: prepared.attempt.id },
      data: {
        status: "FAILED",
        failureReason: error instanceof Error ? error.message.slice(0, 500) : "bKash session creation failed.",
        completedAt: new Date(),
        gatewayUrl: null,
      },
    });
    throw new PaymentGatewayError(error instanceof Error ? error.message : "bKash payment session could not be created.");
  }
}

export async function createPaymentGatewayAttempt(input: {
  provider?: PaymentGatewayProviderCode;
  accountId: string;
  userId: string;
  amount: number;
  idempotencyKey: string;
  billing: BillingInput;
}) {
  if (input.provider === "BKASH") return createBkashPaymentGatewayAttempt(input);
  return createSslCommerzPaymentGatewayAttempt(input);
}

export async function applySslCommerzValidation(input: {
  providerTransactionId: string;
  validation: SslCommerzValidation;
}) {
  const result = await serializable(async (tx) => {
    const attempt = await tx.paymentGatewayAttempt.findUnique({
      where: { providerTransactionId: input.providerTransactionId },
      include: { account: true },
    });
    if (!attempt) throw new PaymentGatewayError("Gateway payment attempt was not found.");
    if (attempt.status === "SUCCEEDED") return { attempt, credited: false, alreadyComplete: true };

    const rawRiskLevel = input.validation.risk_level;
    const parsedRiskLevel =
      rawRiskLevel == null || String(rawRiskLevel).trim() === "" ? null : Number(rawRiskLevel);
    const mismatch = gatewayEvidenceIssue(
      {
        attemptId: attempt.id,
        accountId: attempt.accountId,
        transactionId: attempt.providerTransactionId,
        amount: attempt.amount.toString(),
        currency: attempt.currency,
      },
      {
        status: input.validation.status,
        transactionId: input.validation.tran_id,
        amount: input.validation.amount,
        currency: input.validation.currency_type || input.validation.currency,
        attemptReference: input.validation.value_a,
        accountReference: input.validation.value_b,
        riskLevel: input.validation.risk_level,
      },
    );
    const validationData = {
      validationId: input.validation.val_id || attempt.validationId,
      bankTransactionId: input.validation.bank_tran_id || attempt.bankTransactionId,
      providerStatus: input.validation.status || null,
      riskLevel:
        parsedRiskLevel != null && Number.isFinite(parsedRiskLevel) ? parsedRiskLevel : null,
      riskTitle: input.validation.risk_title?.slice(0, 100) || null,
      validatedAt: new Date(),
    } as const;

    if (mismatch) {
      const updated = await tx.paymentGatewayAttempt.update({
        where: { id: attempt.id },
        data: {
          ...validationData,
          status: "REVIEW_REQUIRED",
          reviewReason: mismatch,
          failureReason: null,
          sessionKey: null,
          gatewayUrl: null,
        },
      });
      return { attempt: updated, credited: false, alreadyComplete: false };
    }

    if (attempt.account.domain === "COMMERCE" && attempt.account.referenceType === "CommerceOrder") {
      const commerceOrder = await tx.commerceOrder.findUnique({
        where: { id: attempt.account.referenceId },
        select: { status: true },
      });
      if (commerceOrder?.status === "CANCELLED") {
        const updated = await tx.paymentGatewayAttempt.update({
          where: { id: attempt.id },
          data: {
            ...validationData,
            status: "REVIEW_REQUIRED",
            reviewReason: "ORDER_ALREADY_CANCELLED",
            failureReason: null,
            sessionKey: null,
            gatewayUrl: null,
          },
        });
        return { attempt: updated, credited: false, alreadyComplete: false };
      }
    }

    const reference = input.validation.bank_tran_id || input.validation.val_id || attempt.providerTransactionId;
    const finance = await recordVerifiedGatewayPaymentInTransaction(tx, {
      accountId: attempt.accountId,
      userId: attempt.userId,
      gatewayAttemptId: attempt.id,
      amount: Number(attempt.amount),
      transactionReference: reference,
      note: `SSLCOMMERZ ${attempt.providerTransactionId}`,
    });

    if (finance.conflict) {
      const updated = await tx.paymentGatewayAttempt.update({
        where: { id: attempt.id },
        data: {
          ...validationData,
          status: "REVIEW_REQUIRED",
          reviewReason: finance.conflict,
          sessionKey: null,
          gatewayUrl: null,
        },
      });
      return { attempt: updated, credited: false, alreadyComplete: false };
    }

    const updated = await tx.paymentGatewayAttempt.update({
      where: { id: attempt.id },
      data: {
        ...validationData,
        status: "SUCCEEDED",
        reviewReason: null,
        failureReason: null,
        completedAt: new Date(),
        sessionKey: null,
        gatewayUrl: null,
      },
    });
    return { attempt: updated, credited: Boolean(finance.transaction), alreadyComplete: false };
  });

  if (result.attempt.status === "SUCCEEDED") {
    await createDashboardNotification({
      userId: result.attempt.userId,
      dedupeKey: `gateway:${result.attempt.id}:succeeded`,
      kind: "SUCCESS",
      department: "SYSTEM",
      title: "Online payment verified",
      message: `${result.attempt.code} · BDT ${Number(result.attempt.amount).toFixed(2)}`,
      href: "/dashboard/payments",
    });
  } else if (result.attempt.status === "REVIEW_REQUIRED") {
    await createDashboardNotification({
      userId: result.attempt.userId,
      dedupeKey: `gateway:${result.attempt.id}:review`,
      kind: "WARNING",
      department: "SYSTEM",
      title: "Payment is under review",
      message: "The gateway reported a payment that requires finance review before crediting your account.",
      href: "/dashboard/payments",
    });
  }

  return result;
}

export async function validateAndApplySslCommerz(input: { providerTransactionId: string; validationId: string }) {
  const attempt = await db.paymentGatewayAttempt.findUnique({
    where: { providerTransactionId: input.providerTransactionId },
    select: { accountId: true },
  });
  await db.paymentGatewayAttempt.updateMany({
    where: {
      providerTransactionId: input.providerTransactionId,
      status: { in: ["CREATED", "SESSION_CREATED", "VALIDATING", "REVIEW_REQUIRED"] },
    },
    data: { status: "VALIDATING" },
  });
  const doctorProfileId = attempt ? await resolveDoctorProfileIdForAccount(attempt.accountId) : null;
  const runtimeCfg = await resolveSslCommerzRuntimeConfig({ doctorProfileId });
  const validation = await runWithSslCommerzConfig(runtimeCfg, () =>
    validateSslCommerzTransaction(input.validationId),
  );
  return applySslCommerzValidation({ providerTransactionId: input.providerTransactionId, validation });
}


function bkashEvidenceIssue(
  attempt: {
    providerPaymentId: string | null;
    providerTransactionId: string;
    userId: string;
    amount: { toString(): string };
    currency: string;
  },
  payment: BkashPaymentResponse,
): string | null {
  if (payment.statusCode !== "0000") return "BKASH_STATUS_NOT_SUCCESS";
  if ((payment.transactionStatus ?? "").trim().toLowerCase() !== "completed") return "BKASH_TRANSACTION_NOT_COMPLETED";
  const paymentId = payment.paymentID || payment.paymentId || "";
  if (!attempt.providerPaymentId || paymentId !== attempt.providerPaymentId) return "BKASH_PAYMENT_ID_MISMATCH";
  if (!payment.trxID?.trim()) return "BKASH_TRANSACTION_ID_MISSING";
  if (!payment.merchantInvoiceNumber || payment.merchantInvoiceNumber !== attempt.providerTransactionId) {
    return "BKASH_INVOICE_MISMATCH";
  }
  if (!payment.payerReference || payment.payerReference !== attempt.userId) return "BKASH_PAYER_REFERENCE_MISMATCH";
  if (normalizedCurrency(payment.currency) !== normalizedCurrency(attempt.currency)) return "CURRENCY_MISMATCH";
  const actualAmount = Number(payment.amount);
  const expectedAmount = Number(attempt.amount.toString());
  if (!Number.isFinite(actualAmount) || Math.round(actualAmount * 100) !== Math.round(expectedAmount * 100)) {
    return "AMOUNT_MISMATCH";
  }
  return null;
}

export async function applyBkashPaymentResult(input: {
  providerPaymentId: string;
  payment: BkashPaymentResponse;
}) {
  const result = await serializable(async (tx) => {
    const attempt = await tx.paymentGatewayAttempt.findUnique({
      where: { providerPaymentId: input.providerPaymentId },
      include: { account: true },
    });
    if (!attempt || attempt.provider !== "BKASH") throw new PaymentGatewayError("bKash payment attempt was not found.");
    if (attempt.status === "SUCCEEDED") return { attempt, credited: false, alreadyComplete: true };

    const mismatch = bkashEvidenceIssue(attempt, input.payment);
    const evidence = {
      providerStatus: input.payment.transactionStatus || input.payment.statusMessage || null,
      bankTransactionId: input.payment.trxID?.slice(0, 120) || attempt.bankTransactionId,
      validatedAt: new Date(),
    } as const;

    if (mismatch) {
      const updated = await tx.paymentGatewayAttempt.update({
        where: { id: attempt.id },
        data: {
          ...evidence,
          status: "REVIEW_REQUIRED",
          reviewReason: mismatch,
          failureReason: null,
          gatewayUrl: null,
        },
      });
      return { attempt: updated, credited: false, alreadyComplete: false };
    }

    if (attempt.account.domain === "COMMERCE" && attempt.account.referenceType === "CommerceOrder") {
      const commerceOrder = await tx.commerceOrder.findUnique({
        where: { id: attempt.account.referenceId },
        select: { status: true },
      });
      if (commerceOrder?.status === "CANCELLED") {
        const updated = await tx.paymentGatewayAttempt.update({
          where: { id: attempt.id },
          data: {
            ...evidence,
            status: "REVIEW_REQUIRED",
            reviewReason: "ORDER_ALREADY_CANCELLED",
            failureReason: null,
            gatewayUrl: null,
          },
        });
        return { attempt: updated, credited: false, alreadyComplete: false };
      }
    }

    const finance = await recordVerifiedGatewayPaymentInTransaction(tx, {
      accountId: attempt.accountId,
      userId: attempt.userId,
      gatewayAttemptId: attempt.id,
      amount: Number(attempt.amount),
      transactionReference: input.payment.trxID!,
      note: `BKASH ${attempt.providerPaymentId}`,
    });

    if (finance.conflict) {
      const updated = await tx.paymentGatewayAttempt.update({
        where: { id: attempt.id },
        data: {
          ...evidence,
          status: "REVIEW_REQUIRED",
          reviewReason: finance.conflict,
          gatewayUrl: null,
        },
      });
      return { attempt: updated, credited: false, alreadyComplete: false };
    }

    const updated = await tx.paymentGatewayAttempt.update({
      where: { id: attempt.id },
      data: {
        ...evidence,
        status: "SUCCEEDED",
        reviewReason: null,
        failureReason: null,
        completedAt: new Date(),
        gatewayUrl: null,
      },
    });
    return { attempt: updated, credited: Boolean(finance.transaction), alreadyComplete: false };
  });

  if (result.attempt.status === "SUCCEEDED") {
    await createDashboardNotification({
      userId: result.attempt.userId,
      dedupeKey: `gateway:${result.attempt.id}:succeeded`,
      kind: "SUCCESS",
      department: "SYSTEM",
      title: "bKash payment verified",
      message: `${result.attempt.code} · BDT ${Number(result.attempt.amount).toFixed(2)}`,
      href: "/dashboard/payments",
    });
  } else if (result.attempt.status === "REVIEW_REQUIRED") {
    await createDashboardNotification({
      userId: result.attempt.userId,
      dedupeKey: `gateway:${result.attempt.id}:review`,
      kind: "WARNING",
      department: "SYSTEM",
      title: "bKash payment is under review",
      message: "bKash returned payment evidence that requires finance review before the account can be credited.",
      href: "/dashboard/payments",
    });
  }

  return result;
}

export async function executeAndApplyBkash(providerPaymentId: string) {
  const attempt = await db.paymentGatewayAttempt.findUnique({
    where: { providerPaymentId },
  });
  if (!attempt || attempt.provider !== "BKASH") throw new PaymentGatewayError("bKash payment attempt was not found.");
  if (attempt.status === "SUCCEEDED") return { attempt, credited: false, alreadyComplete: true };

  await db.paymentGatewayAttempt.updateMany({
    where: {
      id: attempt.id,
      status: { in: ["CREATED", "SESSION_CREATED", "VALIDATING", "REVIEW_REQUIRED"] },
    },
    data: { status: "VALIDATING" },
  });

  const doctorProfileId = await resolveDoctorProfileIdForAccount(attempt.accountId);
  const runtimeCfg = await resolveBkashRuntimeConfig({ doctorProfileId });

  let payment: BkashPaymentResponse;
  try {
    payment = await runWithBkashConfig(runtimeCfg, () => executeBkashPayment(providerPaymentId));
  } catch (executeError) {
    try {
      payment = await runWithBkashConfig(runtimeCfg, () => queryBkashPayment(providerPaymentId));
    } catch {
      throw new PaymentGatewayError(
        executeError instanceof Error ? executeError.message : "bKash payment execution could not be confirmed.",
      );
    }
  }

  if (payment.statusCode !== "0000" || (payment.transactionStatus ?? "").trim().toLowerCase() !== "completed") {
    const message = payment.statusMessage || payment.errorMessage || "bKash did not complete the payment.";
    const updated = await db.paymentGatewayAttempt.update({
      where: { id: attempt.id },
      data: {
        status: "FAILED",
        providerStatus: payment.transactionStatus || payment.statusMessage || payment.statusCode || null,
        failureReason: message.slice(0, 500),
        completedAt: new Date(),
        gatewayUrl: null,
      },
    });
    return { attempt: updated, credited: false, alreadyComplete: false };
  }

  return applyBkashPaymentResult({ providerPaymentId, payment });
}

export async function markBkashGatewayAttemptTerminal(input: {
  providerPaymentId: string;
  status: Extract<PaymentGatewayAttemptStatus, "FAILED" | "CANCELLED">;
  reason: string;
}) {
  return db.paymentGatewayAttempt.updateMany({
    where: {
      provider: "BKASH",
      providerPaymentId: input.providerPaymentId,
      status: { notIn: ["SUCCEEDED", "REVIEW_REQUIRED"] },
    },
    data: {
      status: input.status,
      providerStatus: input.status,
      failureReason: input.reason.slice(0, 500),
      completedAt: new Date(),
      gatewayUrl: null,
    },
  });
}

export async function markGatewayAttemptTerminal(input: {
  providerTransactionId: string;
  status: Extract<PaymentGatewayAttemptStatus, "FAILED" | "CANCELLED">;
  reason: string;
}) {
  return db.paymentGatewayAttempt.updateMany({
    where: {
      providerTransactionId: input.providerTransactionId,
      status: { notIn: ["SUCCEEDED", "REVIEW_REQUIRED"] },
    },
    data: {
      status: input.status,
      providerStatus: input.status,
      failureReason: input.reason.slice(0, 500),
      completedAt: new Date(),
      sessionKey: null,
      gatewayUrl: null,
    },
  });
}


export async function revalidateGatewayAttempt(attemptId: string) {
  const attempt = await db.paymentGatewayAttempt.findUnique({ where: { id: attemptId } });
  if (!attempt) throw new PaymentGatewayError("Gateway payment attempt was not found.");
  if (attempt.status === "SUCCEEDED") return { attempt, credited: false, alreadyComplete: true };

  if (attempt.provider === "BKASH") {
    if (!attempt.providerPaymentId) throw new PaymentGatewayError("bKash payment id is missing from this attempt.");
    const doctorProfileId = await resolveDoctorProfileIdForAccount(attempt.accountId);
    const runtimeCfg = await resolveBkashRuntimeConfig({ doctorProfileId });
    const payment = await runWithBkashConfig(runtimeCfg, () =>
      queryBkashPayment(attempt.providerPaymentId),
    );
    if (payment.statusCode !== "0000" || (payment.transactionStatus ?? "").trim().toLowerCase() !== "completed") {
      throw new PaymentGatewayError(payment.statusMessage || "bKash does not report a completed transaction yet.");
    }
    return applyBkashPaymentResult({ providerPaymentId: attempt.providerPaymentId, payment });
  }

  const doctorProfileId = await resolveDoctorProfileIdForAccount(attempt.accountId);
  const sslCfg = await resolveSslCommerzRuntimeConfig({ doctorProfileId });
  let validation: SslCommerzValidation | null = null;
  if (attempt.validationId) {
    validation = await runWithSslCommerzConfig(sslCfg, () =>
      validateSslCommerzTransaction(attempt.validationId!),
    );
  } else {
    validation = await runWithSslCommerzConfig(sslCfg, () =>
      querySslCommerzTransaction(attempt.providerTransactionId),
    );
  }
  if (!validation?.val_id) throw new PaymentGatewayError("SSLCOMMERZ does not report a completed transaction yet.");
  return applySslCommerzValidation({ providerTransactionId: attempt.providerTransactionId, validation });
}

function enabledGatewayProviders(): PaymentGatewayProviderCode[] {
  if (paymentGatewayConfig.mode === "both") return ["SSLCOMMERZ", "BKASH"];
  if (paymentGatewayConfig.mode === "sslcommerz") return ["SSLCOMMERZ"];
  if (paymentGatewayConfig.mode === "bkash") return ["BKASH"];
  return [];
}

/**
 * Verifies a bKash server-to-server IPN notification by querying bKash directly;
 * raw IPN payloads are treated strictly as advisory triggers and never credit the ledger.
 */
export async function verifyAndApplyBkashFromIpn(input: {
  paymentId?: string | null;
  merchantInvoiceNumber?: string | null;
  advisoryStatus?: string | null;
}) {
  const paymentId = input.paymentId?.trim() || null;
  const invoice = input.merchantInvoiceNumber?.trim() || null;
  if (!paymentId && !invoice) {
    return { matched: false as const, status: "UNKNOWN" as const, alreadyComplete: false };
  }

  const attempt = await db.paymentGatewayAttempt.findFirst({
    where: {
      provider: "BKASH",
      ...(paymentId ? { providerPaymentId: paymentId } : { providerTransactionId: invoice! }),
    },
  });
  if (!attempt) {
    return { matched: false as const, status: "UNKNOWN" as const, alreadyComplete: false };
  }
  if (attempt.status === "SUCCEEDED") {
    return { matched: true as const, status: "SUCCEEDED" as const, alreadyComplete: true };
  }
  if (!attempt.providerPaymentId) {
    return { matched: true as const, status: attempt.status, alreadyComplete: false };
  }

  await db.paymentGatewayAttempt.updateMany({
    where: {
      id: attempt.id,
      status: { in: ["CREATED", "SESSION_CREATED", "VALIDATING", "REVIEW_REQUIRED"] },
    },
    data: { status: "VALIDATING" },
  });

  const doctorProfileId = await resolveDoctorProfileIdForAccount(attempt.accountId);
  const runtimeCfg = await resolveBkashRuntimeConfig({ doctorProfileId });
  const payment = await runWithBkashConfig(runtimeCfg, () =>
    queryBkashPayment(attempt.providerPaymentId),
  );
  if (payment.statusCode === "0000" && (payment.transactionStatus ?? "").trim().toLowerCase() === "completed") {
    const result = await applyBkashPaymentResult({
      providerPaymentId: attempt.providerPaymentId,
      payment,
    });
    return {
      matched: true as const,
      status: result.attempt.status,
      alreadyComplete: result.alreadyComplete,
    };
  }

  const normalizedAdvisory = (input.advisoryStatus ?? "").trim().toLowerCase();
  if (normalizedAdvisory === "cancelled" || normalizedAdvisory === "canceled") {
    await markBkashGatewayAttemptTerminal({
      providerPaymentId: attempt.providerPaymentId,
      status: "CANCELLED",
      reason: "bKash IPN reported payment cancellation.",
    });
    return { matched: true as const, status: "CANCELLED" as const, alreadyComplete: false };
  }
  if (["failed", "failure", "expired"].includes(normalizedAdvisory)) {
    await markBkashGatewayAttemptTerminal({
      providerPaymentId: attempt.providerPaymentId,
      status: "FAILED",
      reason: `bKash IPN reported status: ${normalizedAdvisory}`,
    });
    return { matched: true as const, status: "FAILED" as const, alreadyComplete: false };
  }

  return { matched: true as const, status: attempt.status, alreadyComplete: false };
}

export function isAbandonedOnlineOrderEligible(input: {
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  orderCreatedAt: Date;
  cutoff: Date;
  now: Date;
  graceMs?: number;
  account: {
    paidAmount: number | { toString(): string };
    openingPaidAmount: number | { toString(): string };
    transactions: Array<{ type: string; status: string }>;
    gatewayAttempts: Array<{ status: string; expiresAt: Date; updatedAt: Date }>;
  } | null;
}): { eligible: boolean; reason?: string } {
  if (input.paymentMethod !== "ONLINE_GATEWAY") {
    return { eligible: false, reason: "NOT_ONLINE_GATEWAY" };
  }
  if (input.orderStatus !== "PENDING") {
    return { eligible: false, reason: "ORDER_NOT_PENDING" };
  }
  if (input.paymentStatus !== "UNPAID") {
    return { eligible: false, reason: "PAYMENT_NOT_UNPAID" };
  }
  if (input.orderCreatedAt > input.cutoff) {
    return { eligible: false, reason: "WITHIN_ORDER_WINDOW" };
  }

  if (input.account) {
    if (
      Number(input.account.paidAmount.toString()) > 0.001 ||
      Number(input.account.openingPaidAmount.toString()) > 0.001
    ) {
      return { eligible: false, reason: "ACCOUNT_HAS_PAID_BALANCE" };
    }

    const hasBlockingTransaction = input.account.transactions.some(
      (tx) => tx.type === "PAYMENT" && (tx.status === "PENDING" || tx.status === "VERIFIED"),
    );
    if (hasBlockingTransaction) {
      return { eligible: false, reason: "HAS_ACTIVE_OR_VERIFIED_PAYMENT" };
    }

    const graceMs = input.graceMs ?? 5 * 60_000;
    const graceCutoff = input.now.getTime() - graceMs;
    const blockingStatuses = new Set(["CREATED", "SESSION_CREATED", "VALIDATING", "REVIEW_REQUIRED", "SUCCEEDED"]);
    const terminalStatuses = new Set(["FAILED", "CANCELLED", "EXPIRED"]);

    for (const attempt of input.account.gatewayAttempts) {
      if (blockingStatuses.has(attempt.status)) {
        return { eligible: false, reason: `ACTIVE_ATTEMPT_${attempt.status}` };
      }
      if (!terminalStatuses.has(attempt.status) && attempt.expiresAt > input.now) {
        return { eligible: false, reason: "ATTEMPT_NOT_EXPIRED" };
      }
      if (attempt.updatedAt.getTime() > graceCutoff) {
        return { eligible: false, reason: "RECENT_ATTEMPT_GRACE_WINDOW" };
      }
    }
  }

  return { eligible: true };
}

/**
 * Cancels abandoned unpaid ONLINE_GATEWAY orders past the expiry cutoff
 * and restores deducted product stock inside Serializable transactions.
 */
export async function cancelAbandonedOnlineOrders(options?: { now?: Date }) {
  if (paymentGatewayConfig.abandonedOrderMinutes <= 0) {
    return { scanned: 0, cancelled: 0, failed: 0 };
  }

  const now = options?.now ?? new Date();
  const cutoff = new Date(now.getTime() - paymentGatewayConfig.abandonedOrderMinutes * 60_000);

  const candidates = await db.commerceOrder.findMany({
    where: {
      paymentMethod: "ONLINE_GATEWAY",
      status: "PENDING",
      paymentStatus: "UNPAID",
      createdAt: { lte: cutoff },
    },
    select: { id: true },
    orderBy: { createdAt: "asc" },
    take: paymentGatewayConfig.abandonedOrderBatchSize,
  });

  let cancelled = 0;
  let failed = 0;

  for (const candidate of candidates) {
    try {
      const outcome = await serializable(async (tx) => {
        const order = await tx.commerceOrder.findUnique({
          where: { id: candidate.id },
          include: { items: true },
        });
        if (!order) return null;

        const account = await tx.paymentAccount.findUnique({
          where: {
            domain_referenceType_referenceId: {
              domain: "COMMERCE",
              referenceType: "CommerceOrder",
              referenceId: order.id,
            },
          },
          select: {
            id: true,
            paidAmount: true,
            openingPaidAmount: true,
            transactions: { select: { type: true, status: true } },
            gatewayAttempts: { select: { status: true, expiresAt: true, updatedAt: true } },
          },
        });

        const eligibility = isAbandonedOnlineOrderEligible({
          orderStatus: order.status,
          paymentStatus: order.paymentStatus,
          paymentMethod: order.paymentMethod,
          orderCreatedAt: order.createdAt,
          cutoff,
          now,
          account,
        });
        if (!eligibility.eligible) return null;

        const existingReversals = await tx.stockMovement.count({
          where: { referenceType: "CommerceOrderCancellation", referenceId: order.id },
        });
        if (existingReversals === 0) {
          for (const item of order.items) {
            const variant = await tx.productVariant.findUnique({ where: { id: item.variantId } });
            if (!variant) {
              throw new PaymentGatewayError(`Variant ${item.sku} was not found while auto-restocking ${order.code}.`);
            }
            const balanceAfter = applyStockDelta(variant.stockOnHand, item.quantity);
            await tx.productVariant.update({ where: { id: variant.id }, data: { stockOnHand: balanceAfter } });
            await tx.stockMovement.create({
              data: {
                variantId: variant.id,
                type: "SALE_REVERSAL",
                quantity: item.quantity,
                balanceAfter,
                referenceType: "CommerceOrderCancellation",
                referenceId: order.id,
                note: `Auto-restocked after abandoned online payment expired for ${order.code}`,
                createdById: null,
              },
            });
          }
        }

        await tx.commerceOrder.update({
          where: { id: order.id },
          data: {
            status: "CANCELLED",
            cancelledAt: now,
            cancellationReason: "Automatically cancelled because online payment was not completed before expiry.",
          },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            fromStatus: "PENDING",
            toStatus: "CANCELLED",
            actorId: null,
            note: "Automatically cancelled and restocked after online payment expired.",
          },
        });

        return {
          orderId: order.id,
          userId: order.userId,
          code: order.code,
          restockedItemCount: existingReversals === 0 ? order.items.length : 0,
        };
      });

      if (!outcome) continue;
      cancelled += 1;

      await createDashboardNotification({
        userId: outcome.userId,
        dedupeKey: `order:${outcome.orderId}:auto-cancelled`,
        kind: "WARNING",
        department: "COMMERCE",
        title: "Unpaid online order expired",
        message: `${outcome.code} was cancelled and items were returned to stock because online payment was not completed.`,
        href: "/dashboard/shopping/orders",
      });

      await writeAuditLog({
        actorId: null,
        action: "STATUS_CHANGE",
        department: "COMMERCE",
        targetType: "CommerceOrder",
        targetId: outcome.orderId,
        metadata: {
          reason: "ABANDONED_ONLINE_PAYMENT_EXPIRED",
          code: outcome.code,
          restockedItemCount: outcome.restockedItemCount,
        },
      });
    } catch (error) {
      failed += 1;
      console.error("Abandoned online order cancellation failed", candidate.id, error);
    }
  }

  return { scanned: candidates.length, cancelled, failed };
}

export async function reconcileGatewayAttempts() {
  const envProviders = enabledGatewayProviders();
  const runtimeProviders = (await listActiveRuntimeGateways())
    .map((item) => item.code)
    .filter((code): code is PaymentGatewayProviderCode => code === "SSLCOMMERZ" || code === "BKASH");
  const providers = [...new Set<PaymentGatewayProviderCode>([...envProviders, ...runtimeProviders])];
  if (!providers.length) {
    return { scanned: 0, completed: 0, review: 0, expired: 0, failed: 0, abandonedOrdersCancelled: 0 };
  }

  const now = new Date();
  const attempts = await db.paymentGatewayAttempt.findMany({
    where: {
      provider: { in: providers },
      status: { in: ["CREATED", "SESSION_CREATED", "VALIDATING"] },
      updatedAt: { lt: new Date(now.getTime() - 60_000) },
    },
    orderBy: { updatedAt: "asc" },
    take: paymentGatewayConfig.reconcileBatchSize,
  });

  let completed = 0;
  let review = 0;
  let expired = 0;
  let failed = 0;

  for (const attempt of attempts) {
    try {
      const doctorProfileId = await resolveDoctorProfileIdForAccount(attempt.accountId);
      if (attempt.provider === "BKASH") {
        if (attempt.providerPaymentId) {
          const bkashCfg = await resolveBkashRuntimeConfig({ doctorProfileId });
          const payment = await runWithBkashConfig(bkashCfg, () =>
            queryBkashPayment(attempt.providerPaymentId),
          );
          if (payment.statusCode === "0000" && (payment.transactionStatus ?? "").trim().toLowerCase() === "completed") {
            const result = await applyBkashPaymentResult({
              providerPaymentId: attempt.providerPaymentId,
              payment,
            });
            if (result.attempt.status === "SUCCEEDED") completed += 1;
            if (result.attempt.status === "REVIEW_REQUIRED") review += 1;
            continue;
          }
        }
      } else {
        const sslCfg = await resolveSslCommerzRuntimeConfig({ doctorProfileId });
        const validation = await runWithSslCommerzConfig(sslCfg, () =>
          querySslCommerzTransaction(attempt.providerTransactionId),
        );
        if (validation?.val_id) {
          const result = await applySslCommerzValidation({
            providerTransactionId: attempt.providerTransactionId,
            validation,
          });
          if (result.attempt.status === "SUCCEEDED") completed += 1;
          if (result.attempt.status === "REVIEW_REQUIRED") review += 1;
          continue;
        }
      }

      if (attempt.expiresAt <= now) {
        const update = await db.paymentGatewayAttempt.updateMany({
          where: {
            id: attempt.id,
            status: { in: ["CREATED", "SESSION_CREATED", "VALIDATING"] },
          },
          data: {
            status: "EXPIRED",
            completedAt: now,
            failureReason: "Payment attempt expired after provider reconciliation found no completed transaction.",
            sessionKey: null,
            gatewayUrl: null,
          },
        });
        expired += update.count;
      }
    } catch (error) {
      failed += 1;
      console.error("Gateway reconciliation attempt failed", attempt.id, error);
    }
  }

  const abandoned = await cancelAbandonedOnlineOrders({ now });
  failed += abandoned.failed;

  return {
    scanned: attempts.length,
    completed,
    review,
    expired,
    failed,
    abandonedOrdersCancelled: abandoned.cancelled,
  };
}

