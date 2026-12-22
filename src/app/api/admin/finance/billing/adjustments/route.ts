import { NextRequest, NextResponse } from "next/server";
import type { FinanceAdjustmentKind, FinanceDiscountMode } from "@/generated/prisma/client";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { financeRedirect } from "@/lib/finance/api";
import { addAccountAdjustment } from "@/lib/finance/clinic-service";
import { FinanceError } from "@/lib/finance/service";
import { optionalFinanceText } from "@/lib/finance/validation";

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

    const form = await readForm(request);
    back = safeReturnPath(String(form.get("returnTo") ?? ""));
    const kind = String(form.get("kind") ?? "").trim() as FinanceAdjustmentKind;
    if (kind !== "ADDITIONAL_CHARGE" && kind !== "DISCOUNT") {
      return financeRedirect(request, back, "error", "Invalid adjustment kind.");
    }

    if (kind === "DISCOUNT") {
      if (!hasPermission(session.user, "system.finance.discount.manage")) {
        return financeRedirect(request, back, "error", "Only Admin / Accountant can apply discounts or waivers.");
      }
    } else if (
      !hasPermission(session.user, "system.finance.billing.adjust") &&
      !hasPermission(session.user, "system.finance.payment.record")
    ) {
      return financeRedirect(request, back, "error", "Permission denied to add billing charges.");
    }

    const accountId = String(form.get("accountId") ?? "").trim();
    const label = optionalFinanceText(form.get("label"), 140) ?? (kind === "DISCOUNT" ? "Discount" : "Service Charge");
    const chargeCategory = optionalFinanceText(form.get("chargeCategory"), 60);
    const couponCode = optionalFinanceText(form.get("couponCode"), 40);
    const reason = optionalFinanceText(form.get("reason"), 300);
    const rawMode = String(form.get("discountMode") ?? "FLAT").trim();
    const discountMode: FinanceDiscountMode = rawMode === "PERCENTAGE" ? "PERCENTAGE" : "FLAT";
    const rawAmount = String(form.get("amount") ?? "").trim();
    const parsedAmount = rawAmount ? Number(rawAmount) : 0;
    if (!couponCode && (!Number.isFinite(parsedAmount) || parsedAmount <= 0)) {
      return financeRedirect(request, back, "error", "Enter a positive amount or a valid promo coupon code.");
    }

    await addAccountAdjustment({
      accountId,
      actorId: session.user.id,
      kind,
      label,
      chargeCategory,
      discountMode,
      discountValue: parsedAmount,
      amount: parsedAmount,
      couponCode,
      reason,
    });

    return financeRedirect(
      request,
      back,
      "success",
      kind === "DISCOUNT" ? "Discount applied and invoice updated." : "Additional charge added to invoice.",
    );
  } catch (error) {
    const message =
      error instanceof FinanceError || error instanceof Error
        ? error.message
        : "Billing adjustment failed.";
    return financeRedirect(request, back, "error", message);
  }
}
