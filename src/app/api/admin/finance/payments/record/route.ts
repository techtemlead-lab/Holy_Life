import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { financeRedirect } from "@/lib/finance/api";
import { isAssignedDoctorForAppointment } from "@/lib/finance/appointment-doctor-access";
import {
  canFinanceDomainAction,
  paymentWorkspacePath,
  resolveSafeFinanceReturnTo,
} from "@/lib/finance/department-access";
import {
  reconcilePaymentAccountForReference,
  recordVerifiedTransaction,
} from "@/lib/finance/service";
import {
  manualPaymentMethod,
  optionalFinanceText,
  positiveMoney,
  requiredFinanceText,
} from "@/lib/finance/validation";

export async function POST(request: NextRequest): Promise<NextResponse> {
  let path = "/admin/finance";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return financeRedirect(request, path, "error", "Admin session is required.");
    }

    const form = await readForm(request);
    const rawAccountId = String(form.get("accountId") ?? "").trim();
    const rawAppointmentId = String(form.get("appointmentId") ?? "").trim();
    const rawReturnTo = String(form.get("returnTo") ?? "").trim();
    const type = String(form.get("type") ?? "PAYMENT") === "REFUND" ? "REFUND" : "PAYMENT";
    const action = type === "REFUND" ? "refund" : "record";

    let account: {
      id: string;
      domain: "HEALTHCARE" | "COMMERCE" | "LEARNING";
      referenceType: string;
      referenceId: string;
    } | null = null;

    if (rawAccountId) {
      account = await db.paymentAccount.findUnique({
        where: { id: rawAccountId },
        select: { id: true, domain: true, referenceType: true, referenceId: true },
      });
    } else if (rawAppointmentId) {
      const canPreAuthorize =
        canFinanceDomainAction(session.user, "HEALTHCARE", action) ||
        (type === "PAYMENT" && (await isAssignedDoctorForAppointment(session.user.id, rawAppointmentId)));
      path = resolveSafeFinanceReturnTo(rawReturnTo, paymentWorkspacePath("HEALTHCARE", "manual"));
      if (!canPreAuthorize) {
        return financeRedirect(request, path, "error", "You do not have permission for this department payment action.");
      }
      const reconciled = await reconcilePaymentAccountForReference({
        domain: "HEALTHCARE",
        referenceType: "Appointment",
        referenceId: rawAppointmentId,
      });
      account = reconciled
        ? {
            id: reconciled.id,
            domain: reconciled.domain,
            referenceType: reconciled.referenceType,
            referenceId: reconciled.referenceId,
          }
        : null;
    } else {
      requiredFinanceText(form.get("accountId"), 120, "Payment account");
    }

    if (!account) {
      return financeRedirect(request, path, "error", "Payment account was not found.");
    }
    path = resolveSafeFinanceReturnTo(rawReturnTo, paymentWorkspacePath(account.domain, "manual"));

    const hasDepartmentPermission = canFinanceDomainAction(session.user, account.domain, action);
    const isDoctorOwnerPayment =
      !hasDepartmentPermission &&
      type === "PAYMENT" &&
      account.domain === "HEALTHCARE" &&
      account.referenceType === "Appointment" &&
      (await isAssignedDoctorForAppointment(session.user.id, account.referenceId));
    if (!hasDepartmentPermission && !isDoctorOwnerPayment) {
      return financeRedirect(request, path, "error", "You do not have permission for this department payment action.");
    }

    const amount = positiveMoney(form.get("amount"), type === "REFUND" ? "Refund amount" : "Payment amount");
    const method = type === "PAYMENT" ? manualPaymentMethod(form.get("method")) : null;
    const transactionReference = optionalFinanceText(form.get("transactionReference"), 160);
    const note = optionalFinanceText(form.get("note"), 500);

    const result = await recordVerifiedTransaction({
      accountId: account.id,
      actorId: session.user.id,
      type,
      amount,
      method,
      transactionReference,
      note,
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: account.domain,
      targetType: type === "REFUND" ? "PaymentRefund" : "PaymentTransaction",
      targetId: result.transaction.id,
      metadata: {
        code: result.transaction.code,
        accountId: account.id,
        amount,
        type,
        status: result.refreshed.status,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return financeRedirect(
      request,
      path,
      "success",
      type === "REFUND" ? "Manual refund recorded." : "Payment recorded and marked as paid.",
    );
  } catch (error) {
    console.error("Admin finance transaction failed", error);
    return financeRedirect(
      request,
      path,
      "error",
      error instanceof Error ? error.message : "Finance transaction could not be recorded.",
    );
  }
}
