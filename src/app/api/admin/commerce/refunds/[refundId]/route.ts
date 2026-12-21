import { Prisma, RefundStatus } from "@/generated/prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { commerceRedirect } from "@/lib/commerce/api";
import { assertRefundTransition, type RefundState } from "@/lib/commerce/status";
import { optionalText, requiredText } from "@/lib/commerce/validation";
import { db } from "@/lib/db";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { recordVerifiedTransactionInTransaction } from "@/lib/finance/service";
import {
  executeGatewayRefundForAccount,
  type GatewayRefundExecutionResult,
} from "@/lib/payments/gateway/refund";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ refundId: string }> },
): Promise<NextResponse> {
  const { refundId } = await params;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "commerce.orders.refund.approve")) {
      return commerceRedirect(request, "/admin/commerce/orders/returns", "error", "Refund approval permission is required.");
    }
    const form = await readForm(request);
    const status = requiredText(form, "status", 30);
    if (!Object.values(RefundStatus).includes(status as RefundStatus)) {
      return commerceRedirect(request, "/admin/commerce/orders/returns", "error", "Refund status is invalid.");
    }
    const resolutionNote = optionalText(form, "resolutionNote", 1000);
    let gatewayRefund: GatewayRefundExecutionResult | null = null;
    if (status === "COMPLETED") {
      const preflight = await db.refundRequest.findUnique({ where: { id: refundId }, include: { order: true } });
      if (preflight && preflight.status === "APPROVED" && preflight.order.status === "DELIVERED") {
        const orderTotal = Number(preflight.order.grandTotal);
        const requestAmount = Number(preflight.amount);
        const [completedCount, account, existingRefundTx] = await Promise.all([
          db.refundRequest.count({
            where: { orderId: preflight.orderId, status: "COMPLETED", id: { not: preflight.id } },
          }),
          db.paymentAccount.findUnique({
            where: {
              domain_referenceType_referenceId: {
                domain: "COMMERCE",
                referenceType: "CommerceOrder",
                referenceId: preflight.orderId,
              },
            },
            select: { id: true, paidAmount: true, refundedAmount: true },
          }),
          db.paymentTransaction.findUnique({
            where: { code: `RFD-REQUEST-${preflight.id}` },
            select: { id: true },
          }),
        ]);
        const tolerance = 0.001;
        if (completedCount === 0 && account && !existingRefundTx && requestAmount <= orderTotal) {
          const paidAmount = Number(account.paidAmount);
          const refundedAmount = Number(account.refundedAmount);
          const remaining = Math.max(0, requestAmount - refundedAmount);
          const netPaid = Math.max(0, paidAmount - refundedAmount);
          if (
            paidAmount + tolerance >= orderTotal &&
            refundedAmount <= requestAmount + tolerance &&
            remaining > tolerance &&
            remaining <= netPaid + tolerance
          ) {
            gatewayRefund = await executeGatewayRefundForAccount({
              accountId: account.id,
              amount: remaining,
              reason: resolutionNote || preflight.reason || "Commerce refund request completed.",
              sku: preflight.order.code,
              referenceId: `RFD-REQ-${preflight.id}`,
            });
          }
        }
      }
    }

    const result = await db.$transaction(async (tx) => {
      const existing = await tx.refundRequest.findUnique({ where: { id: refundId }, include: { order: true } });
      if (!existing) throw new Error("Refund request was not found.");
      const next = status as RefundState;
      if (existing.status === next) {
        return {
          refund: existing,
          orderId: existing.orderId,
          userId: existing.userId,
          code: existing.order.code,
          financeTransactionId: null,
          financeRefundRecorded: 0,
          financeRefundAlreadyRecorded: 0,
          changed: false,
        };
      }
      assertRefundTransition(existing.status as RefundState, next);
      if (Number(existing.amount) > Number(existing.order.grandTotal)) {
        throw new Error("Refund exceeds the paid order total.");
      }
      let financeTransactionId: string | null = null;
      let financeRefundRecorded = 0;
      let financeRefundAlreadyRecorded = 0;
      if (next === "COMPLETED") {
        if (existing.order.status !== "DELIVERED") {
          throw new Error("Only a delivered order can be completed as refunded.");
        }
        const completedCount = await tx.refundRequest.count({
          where: { orderId: existing.orderId, status: "COMPLETED", id: { not: existing.id } },
        });
        if (completedCount > 0) throw new Error("This order has already been refunded.");

        const paymentAccount = await tx.paymentAccount.findUnique({
          where: {
            domain_referenceType_referenceId: {
              domain: "COMMERCE",
              referenceType: "CommerceOrder",
              referenceId: existing.orderId,
            },
          },
          select: { id: true, paidAmount: true, refundedAmount: true },
        });
        if (!paymentAccount) {
          throw new Error("The unified finance account for this order is missing.");
        }

        const orderTotal = Number(existing.order.grandTotal);
        const requestAmount = Number(existing.amount);
        const paidAmount = Number(paymentAccount.paidAmount);
        const refundedAmount = Number(paymentAccount.refundedAmount);
        const tolerance = 0.001;

        if (paidAmount + tolerance < orderTotal) {
          throw new Error("Only a fully paid delivered order can be refunded.");
        }
        if (refundedAmount > requestAmount + tolerance) {
          throw new Error("Verified refunds already exceed this refund request amount.");
        }

        financeRefundAlreadyRecorded = Math.min(refundedAmount, requestAmount);
        const remainingRefundAmount = Math.max(0, requestAmount - refundedAmount);
        const verifiedNetPaid = Math.max(0, paidAmount - refundedAmount);
        if (remainingRefundAmount > verifiedNetPaid + tolerance) {
          throw new Error("Refund exceeds the verified net paid amount.");
        }

        if (remainingRefundAmount > tolerance) {
          const financeResult = await recordVerifiedTransactionInTransaction(tx, {
            accountId: paymentAccount.id,
            actorId: session.user.id,
            code: `RFD-REQUEST-${existing.id}`,
            type: "REFUND",
            amount: remainingRefundAmount,
            transactionReference: gatewayRefund?.executed
              ? `${gatewayRefund.provider}:REFUND:${gatewayRefund.refundReference}`
              : `REFUND:${existing.id}`,
            note: gatewayRefund?.executed
              ? `${resolutionNote || "Commerce refund request completed."} (${gatewayRefund.provider} refund ${gatewayRefund.refundReference})`
              : resolutionNote || "Commerce refund request completed.",
          });
          financeTransactionId = financeResult.transaction.id;
          financeRefundRecorded = remainingRefundAmount;
        }
      }

      const refund = await tx.refundRequest.update({
        where: { id: refundId },
        data: {
          status: next,
          resolutionNote,
          resolvedById: session.user.id,
          resolvedAt: next === "REQUESTED" ? null : new Date(),
        },
      });
      if (next === "COMPLETED") {
        await tx.commerceOrder.update({
          where: { id: existing.orderId },
          data: { status: "REFUNDED", paymentStatus: "REFUNDED", updatedById: session.user.id },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId: existing.orderId,
            fromStatus: existing.order.status,
            toStatus: "REFUNDED",
            actorId: session.user.id,
            note: resolutionNote || "Full refund completed.",
          },
        });
      }
      return {
        refund,
        orderId: existing.orderId,
        userId: existing.userId,
        code: existing.order.code,
        financeTransactionId,
        financeRefundRecorded,
        financeRefundAlreadyRecorded,
        changed: true,
      };
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 20_000,
    });

    if (result.changed && result.refund.status === "COMPLETED") {
      await createDashboardNotification({
        userId: result.userId,
        dedupeKey: `commerce-refund:${result.refund.id}:completed`,
        kind: "WARNING",
        department: "COMMERCE",
        title: "Order refund completed",
        message: `${result.code} · BDT ${Number(result.refund.amount).toFixed(2)}`,
        href: "/dashboard/payments",
      });
    }

    await writeAuditLog({
      actorId: session.user.id,
      action: "STATUS_CHANGE",
      department: "COMMERCE",
      targetType: "RefundRequest",
      targetId: result.refund.id,
      metadata: {
        status,
        orderId: result.orderId,
        amount: result.refund.amount.toString(),
        financeTransactionId: result.financeTransactionId,
        financeRefundRecorded: result.financeRefundRecorded,
        financeRefundAlreadyRecorded: result.financeRefundAlreadyRecorded,
        gatewayRefundProvider: gatewayRefund?.executed ? gatewayRefund.provider : null,
        gatewayRefundReference: gatewayRefund?.executed ? gatewayRefund.refundReference : null,
        gatewayRefundStatus: gatewayRefund?.executed ? gatewayRefund.status : (gatewayRefund?.skippedReason ?? null),
        changed: result.changed,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return commerceRedirect(request, `/admin/commerce/orders/${result.orderId}`, "success", "Refund request updated.");
  } catch (error) {
    console.error("Refund resolution failed", error);
    return commerceRedirect(
      request,
      "/admin/commerce/orders/returns",
      "error",
      error instanceof Error ? error.message : "Refund could not be updated.",
    );
  }
}
