import type { PaymentGatewayAttemptStatus } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { refundBkashPayment } from "@/lib/payments/gateway/bkash";
import {
  paymentGatewayConfig,
  paymentGatewayProviderAvailable,
  type PaymentGatewayProviderCode,
} from "@/lib/payments/gateway/config";
import { refundSslCommerzTransaction } from "@/lib/payments/gateway/sslcommerz";

export class PaymentGatewayRefundError extends Error {}

export type GatewayRefundAttemptCandidate = {
  id: string;
  provider: PaymentGatewayProviderCode;
  status: PaymentGatewayAttemptStatus;
  amount: { toString(): string } | number;
  providerPaymentId: string | null;
  bankTransactionId: string | null;
};

export type GatewayRefundSelection =
  | { eligible: true; attempt: GatewayRefundAttemptCandidate }
  | {
      eligible: false;
      reason:
        | "NO_GATEWAY_PAYMENT"
        | "MULTIPLE_GATEWAY_PAYMENTS"
        | "AMOUNT_EXCEEDS_GATEWAY_ATTEMPT"
        | "MISSING_BANK_TRANSACTION_ID"
        | "MISSING_BKASH_PAYMENT_ID";
    };

export type GatewayRefundExecutionResult =
  | {
      executed: true;
      provider: PaymentGatewayProviderCode;
      status: "success" | "processing" | "completed";
      refundReference: string;
      attemptId: string;
    }
  | {
      executed: false;
      skippedReason: "NO_GATEWAY_PAYMENT" | "AUTO_REFUND_DISABLED" | "PROVIDER_UNAVAILABLE";
    };

/**
 * Pure selector that determines whether a payment account has a single eligible
 * gateway payment attempt for an automated provider refund.
 */
export function selectGatewayRefundTarget(
  attempts: GatewayRefundAttemptCandidate[],
  refundAmount: number,
): GatewayRefundSelection {
  const succeeded = attempts.filter((attempt) => attempt.status === "SUCCEEDED");
  if (succeeded.length === 0) {
    return { eligible: false, reason: "NO_GATEWAY_PAYMENT" };
  }
  if (succeeded.length > 1) {
    return { eligible: false, reason: "MULTIPLE_GATEWAY_PAYMENTS" };
  }

  const target = succeeded[0]!;
  const capturedAmount = Number(target.amount.toString());
  if (!Number.isFinite(refundAmount) || refundAmount <= 0 || refundAmount > capturedAmount + 0.001) {
    return { eligible: false, reason: "AMOUNT_EXCEEDS_GATEWAY_ATTEMPT" };
  }
  if (!target.bankTransactionId?.trim()) {
    return { eligible: false, reason: "MISSING_BANK_TRANSACTION_ID" };
  }
  if (target.provider === "BKASH" && !target.providerPaymentId?.trim()) {
    return { eligible: false, reason: "MISSING_BKASH_PAYMENT_ID" };
  }

  return { eligible: true, attempt: target };
}

function ineligibleReasonMessage(
  reason: Exclude<GatewayRefundSelection, { eligible: true }>["reason"],
): string {
  switch (reason) {
    case "MULTIPLE_GATEWAY_PAYMENTS":
      return "Multiple online gateway payments exist for this account. Refund via the provider portal and record the manual refund in Finance.";
    case "AMOUNT_EXCEEDS_GATEWAY_ATTEMPT":
      return "Refund amount exceeds the single captured online gateway attempt.";
    case "MISSING_BANK_TRANSACTION_ID":
      return "The captured gateway attempt is missing the provider bank transaction id required for automated refund.";
    case "MISSING_BKASH_PAYMENT_ID":
      return "The captured bKash attempt is missing its payment id required for automated refund.";
    case "NO_GATEWAY_PAYMENT":
      return "No online gateway payment exists for this account.";
  }
}

/**
 * Executes an SSLCommerz or bKash refund outside any database transaction when
 * the payment account was settled through a single eligible online attempt.
 */
export async function executeGatewayRefundForAccount(input: {
  accountId: string;
  amount: number;
  reason: string;
  sku: string;
  referenceId: string;
}): Promise<GatewayRefundExecutionResult> {
  const attempts = await db.paymentGatewayAttempt.findMany({
    where: { accountId: input.accountId, status: "SUCCEEDED" },
    select: {
      id: true,
      provider: true,
      status: true,
      amount: true,
      providerPaymentId: true,
      bankTransactionId: true,
    },
    orderBy: { completedAt: "desc" },
  });

  const selection = selectGatewayRefundTarget(attempts, input.amount);
  if (!selection.eligible) {
    if (selection.reason === "NO_GATEWAY_PAYMENT") {
      return { executed: false, skippedReason: "NO_GATEWAY_PAYMENT" };
    }
    if (!paymentGatewayConfig.autoRefundEnabled) {
      return { executed: false, skippedReason: "AUTO_REFUND_DISABLED" };
    }
    throw new PaymentGatewayRefundError(ineligibleReasonMessage(selection.reason));
  }

  if (!paymentGatewayConfig.autoRefundEnabled) {
    return { executed: false, skippedReason: "AUTO_REFUND_DISABLED" };
  }
  if (!paymentGatewayProviderAvailable(selection.attempt.provider)) {
    return { executed: false, skippedReason: "PROVIDER_UNAVAILABLE" };
  }

  if (selection.attempt.provider === "BKASH") {
    const result = await refundBkashPayment({
      paymentId: selection.attempt.providerPaymentId!,
      trxId: selection.attempt.bankTransactionId!,
      amount: input.amount,
      sku: input.sku,
      reason: input.reason,
    });
    return {
      executed: true,
      provider: "BKASH",
      status: result.status,
      refundReference: result.refundReference,
      attemptId: selection.attempt.id,
    };
  }

  const result = await refundSslCommerzTransaction({
    bankTransactionId: selection.attempt.bankTransactionId!,
    amount: input.amount,
    remarks: input.reason,
    referenceId: input.referenceId,
  });
  return {
    executed: true,
    provider: "SSLCOMMERZ",
    status: result.status,
    refundReference: result.refundReference,
    attemptId: selection.attempt.id,
  };
}
