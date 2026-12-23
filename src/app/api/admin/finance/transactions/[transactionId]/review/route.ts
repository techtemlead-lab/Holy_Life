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
import { reviewPendingTransaction } from "@/lib/finance/service";
import { optionalFinanceText } from "@/lib/finance/validation";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ transactionId: string }> },
): Promise<NextResponse> {
  let path = "/admin/finance";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return financeRedirect(request, path, "error", "Admin session is required.");
    }

    const { transactionId } = await params;
    const current = await db.paymentTransaction.findUnique({
      where: { id: transactionId },
      select: {
        account: {
          select: {
            domain: true,
            referenceType: true,
            referenceId: true,
          },
        },
      },
    });
    if (!current) {
      return financeRedirect(request, path, "error", "Payment transaction was not found.");
    }

    const form = await readForm(request);
    path = resolveSafeFinanceReturnTo(
      String(form.get("returnTo") ?? ""),
      paymentWorkspacePath(current.account.domain, "manual"),
    );

    const hasDepartmentVerify = canFinanceDomainAction(session.user, current.account.domain, "verify");
    const isDoctorOwner =
      !hasDepartmentVerify &&
      current.account.domain === "HEALTHCARE" &&
      current.account.referenceType === "Appointment" &&
      (await isAssignedDoctorForAppointment(session.user.id, current.account.referenceId));
    if (!hasDepartmentVerify && !isDoctorOwner) {
      return financeRedirect(request, path, "error", "Payment verification permission is required for this department.");
    }

    const raw = String(form.get("status") ?? "");
    if (!["VERIFIED", "REJECTED"].includes(raw)) {
      return financeRedirect(request, path, "error", "Review status is invalid.");
    }

    const transaction = await reviewPendingTransaction({
      transactionId,
      actorId: session.user.id,
      status: raw as "VERIFIED" | "REJECTED",
      note: optionalFinanceText(form.get("note"), 500),
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "STATUS_CHANGE",
      department: current.account.domain,
      targetType: "PaymentTransaction",
      targetId: transaction.id,
      metadata: { code: transaction.code, status: transaction.status },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return financeRedirect(request, path, "success", `Payment ${transaction.status.toLowerCase()}.`);
  } catch (error) {
    console.error("Payment review failed", error);
    return financeRedirect(
      request,
      path,
      "error",
      error instanceof Error ? error.message : "Payment could not be reviewed.",
    );
  }
}
