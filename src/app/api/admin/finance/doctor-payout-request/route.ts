import { NextRequest, NextResponse } from "next/server";
import type { DoctorPayoutMethod } from "@/generated/prisma/client";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession, hasPermission, isDoctorUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { financeRedirect } from "@/lib/finance/api";
import { createDoctorPayout, getAllDoctorsFinanceLedger } from "@/lib/finance/clinic-service";
import { FinanceError } from "@/lib/finance/service";
import { optionalFinanceText, positiveMoney, requiredFinanceText } from "@/lib/finance/validation";

const VALID_METHODS: readonly DoctorPayoutMethod[] = ["BANK_TRANSFER", "BKASH", "NAGAD", "ROCKET", "CASH"];

export async function POST(request: NextRequest): Promise<NextResponse> {
  const back = "/admin/healthcare/finance";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return financeRedirect(request, "/admin-login", "error", "Sign in is required.");

    const canRequest =
      isDoctorUser(session.user) ||
      hasPermission(session.user, "system.finance.doctor-wallet.view") ||
      hasPermission(session.user, "healthcare.doctors.schedule.manage");
    if (!canRequest) {
      return financeRedirect(request, back, "error", "Doctor access is required to request a payout.");
    }

    const ownDoctor = await db.doctorProfile.findUnique({
      where: { userId: session.user.id },
      select: { id: true, name: true },
    });
    if (!ownDoctor) {
      return financeRedirect(request, back, "error", "No doctor profile is linked to this account.");
    }

    const form = await readForm(request);
    const amount = positiveMoney(form.get("amount"), "Withdrawal amount");
    const method = String(form.get("method") ?? "BANK_TRANSFER").trim() as DoctorPayoutMethod;
    if (!VALID_METHODS.includes(method)) {
      return financeRedirect(request, back, "error", "Select a valid payout method.");
    }
    const accountDetails = requiredFinanceText(form.get("accountDetails"), 240, "Bank / MFS account details");
    const note = optionalFinanceText(form.get("note"), 300);

    const ledgerRows = await getAllDoctorsFinanceLedger();
    const myLedger = ledgerRows.find((r) => r.doctorId === ownDoctor.id);
    const available = myLedger?.pendingBalance ?? 0;
    if (amount > available + 0.001) {
      return financeRedirect(
        request,
        back,
        "error",
        `Requested amount (BDT ${amount.toFixed(2)}) exceeds your pending wallet balance (BDT ${available.toFixed(2)}).`,
      );
    }

    await createDoctorPayout({
      doctorId: ownDoctor.id,
      actorId: session.user.id,
      amount,
      method,
      accountDetails,
      status: "PENDING",
      note: note ?? "Requested by doctor from Finance & Wallet dashboard",
    });

    return financeRedirect(
      request,
      back,
      "success",
      `Payout request for BDT ${amount.toFixed(2)} submitted to Finance for processing.`,
    );
  } catch (error) {
    const message =
      error instanceof FinanceError || error instanceof Error
        ? error.message
        : "Payout request could not be submitted.";
    return financeRedirect(request, back, "error", message);
  }
}
