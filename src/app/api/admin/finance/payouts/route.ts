import { NextRequest, NextResponse } from "next/server";
import type { DoctorPayoutMethod, DoctorPayoutStatus } from "@/generated/prisma/client";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { financeRedirect } from "@/lib/finance/api";
import { createDoctorPayout, updateDoctorPayoutStatus } from "@/lib/finance/clinic-service";
import { FinanceError } from "@/lib/finance/service";
import { optionalFinanceText, positiveMoney, requiredFinanceText } from "@/lib/finance/validation";

const VALID_METHODS: readonly DoctorPayoutMethod[] = ["BANK_TRANSFER", "BKASH", "NAGAD", "ROCKET", "CASH"];
const VALID_STATUSES: readonly DoctorPayoutStatus[] = ["PENDING", "PROCESSING", "PAID", "CANCELLED"];

function parseOptionalDate(raw: string | null): Date | null {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) return null;
  return new Date(`${raw.trim()}T00:00:00.000Z`);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const back = "/admin/finance/payouts";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return financeRedirect(request, "/admin-login", "error", "Sign in is required.");
    if (!hasPermission(session.user, "system.finance.payout.manage")) {
      return financeRedirect(request, back, "error", "Doctor payout permission is required.");
    }

    const form = await readForm(request);
    const intent = String(form.get("intent") ?? "create").trim();

    if (intent === "status") {
      const payoutId = String(form.get("payoutId") ?? "").trim();
      const status = String(form.get("status") ?? "").trim() as DoctorPayoutStatus;
      if (!payoutId || !VALID_STATUSES.includes(status)) {
        return financeRedirect(request, back, "error", "Invalid payout status update.");
      }
      await updateDoctorPayoutStatus({
        payoutId,
        actorId: session.user.id,
        status,
        transactionRef: optionalFinanceText(form.get("transactionRef"), 120),
        transferDate: parseOptionalDate(String(form.get("transferDate") ?? "")),
        note: optionalFinanceText(form.get("note"), 300),
      });
      return financeRedirect(request, back, "success", `Payout marked as ${status}.`);
    }

    const doctorId = String(form.get("doctorId") ?? "").trim();
    const amount = positiveMoney(form.get("amount"), "Payout amount");
    const method = String(form.get("method") ?? "BANK_TRANSFER").trim() as DoctorPayoutMethod;
    const status = String(form.get("status") ?? "PENDING").trim() as DoctorPayoutStatus;
    if (!doctorId || !VALID_METHODS.includes(method) || !VALID_STATUSES.includes(status)) {
      return financeRedirect(request, back, "error", "Invalid doctor payout details.");
    }

    await createDoctorPayout({
      doctorId,
      actorId: session.user.id,
      amount,
      method,
      accountDetails: requiredFinanceText(form.get("accountDetails"), 240, "Bank/MFS account details"),
      transferDate: parseOptionalDate(String(form.get("transferDate") ?? "")),
      transactionRef: optionalFinanceText(form.get("transactionRef"), 120),
      status,
      periodFrom: parseOptionalDate(String(form.get("periodFrom") ?? "")),
      periodTo: parseOptionalDate(String(form.get("periodTo") ?? "")),
      note: optionalFinanceText(form.get("note"), 300),
    });

    return financeRedirect(request, back, "success", "Doctor payout recorded.");
  } catch (error) {
    const message =
      error instanceof FinanceError || error instanceof Error
        ? error.message
        : "Could not process doctor payout.";
    return financeRedirect(request, back, "error", message);
  }
}
