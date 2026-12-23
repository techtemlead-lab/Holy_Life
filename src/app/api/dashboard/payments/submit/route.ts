import { NextRequest, NextResponse } from "next/server";
import { appUrl } from "@/lib/http/redirect";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { notifySuperAdmins } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";
import { financeRedirect } from "@/lib/finance/api";
import { paymentWorkspacePath } from "@/lib/finance/department-access";
import { submitManualPayment } from "@/lib/finance/service";
import {
  manualPaymentMethod,
  optionalFinanceText,
  positiveMoney,
  requiredFinanceText,
  validateManualTransactionReference,
} from "@/lib/finance/validation";

function safeReturnTo(value: FormDataEntryValue | null): string {
  const path = String(value ?? "").trim();
  if (
    path === "/dashboard/healthcare/appointments" ||
    path === "/dashboard/healthcare/appointments/upcoming" ||
    path === "/dashboard/healthcare/appointments/history" ||
    /^\/dashboard\/healthcare\/appointments\/[a-zA-Z0-9_-]+$/.test(path) ||
    path === "/dashboard/shopping/orders" ||
    /^\/dashboard\/shopping\/orders\/detail(?:\?[a-zA-Z0-9_=&%-]+)?$/.test(path) ||
    path === "/dashboard/payments"
  ) {
    return path;
  }
  return "/dashboard/payments";
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let path = "/dashboard/payments";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return NextResponse.redirect(appUrl("/login?returnTo=/dashboard/payments"), 303);

    const form = await readForm(request);
    path = safeReturnTo(form.get("returnTo"));
    const accountId = requiredFinanceText(form.get("accountId"), 120, "Payment account");
    const amount = positiveMoney(form.get("amount"), "Payment amount");
    const method = manualPaymentMethod(form.get("method"));
    const validatedRef = validateManualTransactionReference(
      form.get("transactionReference"),
      method,
    );
    const note = optionalFinanceText(form.get("note"), 500);

    const transaction = await submitManualPayment({
      accountId,
      userId: session.user.id,
      amount,
      method,
      transactionReference: validatedRef.normalized,
      note,
    });

    const account = await db.paymentAccount.findUnique({
      where: { id: accountId },
      select: { domain: true, referenceCode: true, currency: true },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: account?.domain ?? "SYSTEM",
      targetType: "PaymentTransaction",
      targetId: transaction.id,
      metadata: {
        code: transaction.code,
        accountId,
        amount,
        method,
        transactionReference: validatedRef.normalized,
        status: transaction.status,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    if (account) {
      await notifySuperAdmins({
        dedupeKey: `payment:${transaction.id}:manual-submitted`,
        kind: "ACTION",
        department: account.domain,
        title: `Manual ${method} payment submitted (verify TrxID)`,
        message: `${account.referenceCode} · TrxID: ${validatedRef.normalized ?? "N/A"} · ${account.currency} ${amount.toFixed(2)}`,
        href: `${paymentWorkspacePath(account.domain, "manual")}?search=${encodeURIComponent(validatedRef.normalized ?? account.referenceCode)}`,
        excludeUserId: session.user.id,
      });
    }

    return financeRedirect(
      request,
      path,
      "success",
      `Transaction ID ${validatedRef.normalized ?? ""} submitted for admin verification.`,
    );
  } catch (error) {
    console.error("Manual payment submission failed", error);
    return financeRedirect(
      request,
      path,
      "error",
      error instanceof Error ? error.message : "Payment submission failed.",
    );
  }
}
