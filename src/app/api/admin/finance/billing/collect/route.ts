import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { financeRedirect } from "@/lib/finance/api";
import { FinanceError, recordVerifiedTransaction } from "@/lib/finance/service";
import { manualPaymentMethod, optionalFinanceText, positiveMoney } from "@/lib/finance/validation";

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

    const canCollect =
      hasPermission(session.user, "system.finance.billing.collect") ||
      hasPermission(session.user, "system.finance.payment.record");
    if (!canCollect) {
      return financeRedirect(request, back, "error", "You do not have permission to collect payments.");
    }

    const form = await readForm(request);
    back = safeReturnPath(String(form.get("returnTo") ?? ""));
    const accountId = String(form.get("accountId") ?? "").trim();
    if (!accountId) return financeRedirect(request, back, "error", "Payment account is required.");

    const amount = positiveMoney(form.get("amount"), "Payment amount");
    const method = manualPaymentMethod(form.get("method"));
    const transactionReference = optionalFinanceText(form.get("transactionReference"), 120);
    const note = optionalFinanceText(form.get("note"), 500) ?? "Counter payment collected";

    const result = await recordVerifiedTransaction({
      accountId,
      actorId: session.user.id,
      type: "PAYMENT",
      amount,
      method,
      transactionReference,
      note,
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: result.transaction.account.domain === "HEALTHCARE" ? "HEALTHCARE" : "SYSTEM",
      targetType: "PaymentTransaction",
      targetId: result.transaction.id,
      metadata: {
        code: result.transaction.code,
        accountId,
        referenceCode: result.transaction.account.referenceCode,
        amount,
        method,
        source: "COUNTER_BILLING",
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return financeRedirect(request, back, "success", `Collected ${result.transaction.code} (${method}). Receipt generated.`);
  } catch (error) {
    const message =
      error instanceof FinanceError || error instanceof Error
        ? error.message
        : "Counter payment could not be collected.";
    return financeRedirect(request, back, "error", message);
  }
}
