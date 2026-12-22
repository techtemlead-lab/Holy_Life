import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { financeRedirect } from "@/lib/finance/api";
import {
  voidAccountAdjustment,
  voidClinicExpense,
  voidPaymentTransaction,
} from "@/lib/finance/clinic-service";
import { FinanceError } from "@/lib/finance/service";
import { requiredFinanceText } from "@/lib/finance/validation";

function safeReturnPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/admin/") || raw.startsWith("//")) return "/admin/finance/billing";
  return raw;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let back = "/admin/finance/billing";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return financeRedirect(request, "/admin-login", "error", "Sign in is required.");
    if (!hasPermission(session.user, "system.finance.transaction.void")) {
      return financeRedirect(request, back, "error", "Only Admin / Accountant can void financial records.");
    }

    const form = await readForm(request);
    back = safeReturnPath(String(form.get("returnTo") ?? ""));
    const targetType = String(form.get("targetType") ?? "").trim();
    const targetId = String(form.get("targetId") ?? "").trim();
    const reason = requiredFinanceText(form.get("reason"), 300, "Void reason");

    if (!targetId) return financeRedirect(request, back, "error", "Target ID is required.");

    if (targetType === "TRANSACTION") {
      await voidPaymentTransaction({ transactionId: targetId, actorId: session.user.id, reason });
    } else if (targetType === "ADJUSTMENT") {
      await voidAccountAdjustment({ adjustmentId: targetId, actorId: session.user.id, reason });
    } else if (targetType === "EXPENSE") {
      await voidClinicExpense({ expenseId: targetId, actorId: session.user.id, reason });
    } else {
      return financeRedirect(request, back, "error", "Unsupported void target.");
    }

    return financeRedirect(request, back, "success", "Record marked as VOIDED and preserved in audit history.");
  } catch (error) {
    const message =
      error instanceof FinanceError || error instanceof Error
        ? error.message
        : "Could not void financial record.";
    return financeRedirect(request, back, "error", message);
  }
}
