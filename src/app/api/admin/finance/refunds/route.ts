import { NextRequest, NextResponse } from "next/server";
import type { FinanceRefundStatus } from "@/generated/prisma/client";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { financeRedirect } from "@/lib/finance/api";
import {
  createFinanceRefundRequest,
  reviewFinanceRefundRequest,
  saveRefundPolicyConfig,
} from "@/lib/finance/clinic-service";
import { FinanceError } from "@/lib/finance/service";
import {
  manualPaymentMethod,
  optionalFinanceText,
  requiredFinanceText,
} from "@/lib/finance/validation";

const VALID_STATUSES: readonly FinanceRefundStatus[] = ["REQUESTED", "APPROVED", "REFUNDED", "REJECTED"];

export async function POST(request: NextRequest): Promise<NextResponse> {
  const back = "/admin/finance/refunds";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return financeRedirect(request, "/admin-login", "error", "Sign in is required.");

    const canManage =
      hasPermission(session.user, "system.finance.refund.manage") ||
      hasPermission(session.user, "system.finance.payment.refund");
    if (!canManage) {
      return financeRedirect(request, back, "error", "Refund management permission is required.");
    }

    const form = await readForm(request);
    const intent = String(form.get("intent") ?? "request").trim();

    if (intent === "policy") {
      const clampPct = (name: string, fallback: number) => {
        const val = Number(String(form.get(name) ?? fallback));
        return Number.isFinite(val) ? Math.min(100, Math.max(0, Math.round(val))) : fallback;
      };
      const clampHrs = (name: string, fallback: number) => {
        const val = Number(String(form.get(name) ?? fallback));
        return Number.isFinite(val) ? Math.min(720, Math.max(0, Math.round(val))) : fallback;
      };
      await saveRefundPolicyConfig(session.user.id, {
        doctorCancelRefundPercent: clampPct("doctorCancelRefundPercent", 100),
        earlyCancelHours: clampHrs("earlyCancelHours", 24),
        earlyCancelRefundPercent: clampPct("earlyCancelRefundPercent", 100),
        lateCancelHours: clampHrs("lateCancelHours", 4),
        lateCancelRefundPercent: clampPct("lateCancelRefundPercent", 50),
        noShowRefundPercent: clampPct("noShowRefundPercent", 0),
      });
      return financeRedirect(request, back, "success", "Refund policy rules updated.");
    }

    if (intent === "review") {
      const refundRequestId = String(form.get("refundRequestId") ?? "").trim();
      const status = String(form.get("status") ?? "").trim() as FinanceRefundStatus;
      if (!refundRequestId || !VALID_STATUSES.includes(status)) {
        return financeRedirect(request, back, "error", "Invalid refund workflow status.");
      }
      const rawAmt = String(form.get("approvedAmount") ?? "").trim();
      const approvedAmount = rawAmt ? Number(rawAmt) : null;
      const rawMethod = String(form.get("refundMethod") ?? "").trim();
      const refundMethod = rawMethod ? manualPaymentMethod(rawMethod) : null;
      await reviewFinanceRefundRequest({
        refundRequestId,
        actorId: session.user.id,
        status,
        approvedAmount,
        refundMethod,
        transactionReference: optionalFinanceText(form.get("transactionReference"), 120),
        reviewNote: optionalFinanceText(form.get("reviewNote"), 400),
      });
      return financeRedirect(request, back, "success", `Refund request moved to ${status}.`);
    }

    const accountId = String(form.get("accountId") ?? "").trim();
    if (!accountId) return financeRedirect(request, back, "error", "Select a paid account.");
    const rawCancelledBy = String(form.get("cancelledBy") ?? "PATIENT").trim();
    const cancelledBy =
      rawCancelledBy === "DOCTOR" || rawCancelledBy === "ADMIN" ? rawCancelledBy : "PATIENT";
    const rawHrs = String(form.get("hoursBeforeAppointment") ?? "").trim();
    const hoursBeforeAppointment = rawHrs ? Number(rawHrs) : undefined;
    const rawAmt = String(form.get("requestedAmount") ?? "").trim();
    const requestedAmount = rawAmt ? Number(rawAmt) : null;
    const reason = requiredFinanceText(form.get("reason"), 400, "Refund reason");

    await createFinanceRefundRequest({
      accountId,
      actorId: session.user.id,
      cancelledBy,
      hoursBeforeAppointment,
      requestedAmount,
      reason,
    });

    return financeRedirect(request, back, "success", "Refund request submitted with policy evaluation.");
  } catch (error) {
    const message =
      error instanceof FinanceError || error instanceof Error
        ? error.message
        : "Refund action failed.";
    return financeRedirect(request, back, "error", message);
  }
}
