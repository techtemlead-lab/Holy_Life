import { NextRequest, NextResponse } from "next/server";
import type { FinanceFeeType } from "@/generated/prisma/client";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession, hasPermission, isDoctorUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { financeRedirect } from "@/lib/finance/api";
import { FINANCE_FEE_TYPES } from "@/lib/finance/clinic-rules";
import { upsertDoctorFeeRules } from "@/lib/finance/clinic-service";
import { FinanceError } from "@/lib/finance/service";

function safeReturnPath(raw: string | null, fallback: string): string {
  if (!raw || !raw.startsWith("/admin/") || raw.startsWith("//")) return fallback;
  return raw;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let back = "/admin/finance/billing";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return financeRedirect(request, "/admin-login", "error", "Sign in is required.");

    const form = await readForm(request);
    back = safeReturnPath(String(form.get("returnTo") ?? ""), back);
    const doctorId = String(form.get("doctorId") ?? "").trim();
    if (!doctorId) return financeRedirect(request, back, "error", "Doctor ID is required.");

    const canManageAllFees = hasPermission(session.user, "system.finance.fee.manage");
    if (!canManageAllFees) {
      const ownDoctor = await db.doctorProfile.findFirst({
        where: { id: doctorId, userId: session.user.id },
        select: { id: true },
      });
      const allowedDoctorSelfService =
        isDoctorUser(session.user) ||
        hasPermission(session.user, "system.finance.doctor-wallet.view") ||
        hasPermission(session.user, "healthcare.doctors.schedule.manage");
      if (!ownDoctor || !allowedDoctorSelfService) {
        return financeRedirect(request, back, "error", "Permission denied to modify this doctor fee structure.");
      }
    }

    const fees: Partial<Record<FinanceFeeType, number>> = {};
    for (const feeMeta of FINANCE_FEE_TYPES) {
      const raw = String(form.get(`fee_${feeMeta.key}`) ?? "").trim();
      if (raw === "") continue;
      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1_000_000) {
        return financeRedirect(request, back, "error", `Invalid amount for ${feeMeta.label}.`);
      }
      fees[feeMeta.key] = Math.round(parsed * 100) / 100;
    }

    await upsertDoctorFeeRules({ doctorId, actorId: session.user.id, fees });
    return financeRedirect(request, back, "success", "Doctor visit-type fee structure saved.");
  } catch (error) {
    const message =
      error instanceof FinanceError || error instanceof Error
        ? error.message
        : "Could not save doctor fees.";
    return financeRedirect(request, back, "error", message);
  }
}
