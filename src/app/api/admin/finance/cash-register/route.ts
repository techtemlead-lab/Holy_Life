import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { financeRedirect } from "@/lib/finance/api";
import {
  closeDailyCashRegister,
  openDailyCashRegister,
  verifyDailyCashRegister,
} from "@/lib/finance/clinic-service";
import { FinanceError } from "@/lib/finance/service";
import { optionalFinanceText } from "@/lib/finance/validation";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const back = "/admin/finance/expenses";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return financeRedirect(request, "/admin-login", "error", "Sign in is required.");

    const form = await readForm(request);
    const intent = String(form.get("intent") ?? "open").trim();

    if (intent === "verify") {
      if (
        !hasPermission(session.user, "system.finance.payment.verify") &&
        !hasPermission(session.user, "system.finance.expense.manage")
      ) {
        return financeRedirect(request, back, "error", "Supervisor / Accountant permission required to verify register.");
      }
      const registerId = String(form.get("registerId") ?? "").trim();
      await verifyDailyCashRegister({ registerId, actorId: session.user.id });
      return financeRedirect(request, back, "success", "Daily cash register verified and locked.");
    }

    if (!hasPermission(session.user, "system.finance.cash-register.manage")) {
      return financeRedirect(request, back, "error", "Cash register permission is required.");
    }

    if (intent === "close") {
      const registerId = String(form.get("registerId") ?? "").trim();
      const counted = Number(String(form.get("countedClosingCash") ?? "0"));
      if (!registerId || !Number.isFinite(counted) || counted < 0) {
        return financeRedirect(request, back, "error", "Enter a valid counted closing cash amount.");
      }
      await closeDailyCashRegister({
        registerId,
        actorId: session.user.id,
        countedClosingCash: counted,
        handoverTo: optionalFinanceText(form.get("handoverTo"), 120),
        handoverNote: optionalFinanceText(form.get("handoverNote"), 300),
      });
      return financeRedirect(request, back, "success", "Daily cash register closed with handover record.");
    }

    const opening = Number(String(form.get("openingCash") ?? "0"));
    if (!Number.isFinite(opening) || opening < 0) {
      return financeRedirect(request, back, "error", "Opening cash must be zero or greater.");
    }
    const dateRaw = String(form.get("registerDate") ?? "").trim();
    const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : undefined;
    await openDailyCashRegister({
      cashierUserId: session.user.id,
      openingCash: opening,
      dateStr,
    });
    return financeRedirect(request, back, "success", "Daily cash register opened.");
  } catch (error) {
    const message =
      error instanceof FinanceError || error instanceof Error
        ? error.message
        : "Cash register operation failed.";
    return financeRedirect(request, back, "error", message);
  }
}
