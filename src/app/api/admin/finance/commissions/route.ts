import { NextRequest, NextResponse } from "next/server";
import type { CommissionRuleType } from "@/generated/prisma/client";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { financeRedirect } from "@/lib/finance/api";
import { upsertDoctorCommissionRule } from "@/lib/finance/clinic-service";
import { FinanceError } from "@/lib/finance/service";
import { optionalFinanceText } from "@/lib/finance/validation";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const back = "/admin/finance/payouts";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return financeRedirect(request, "/admin-login", "error", "Sign in is required.");
    if (!hasPermission(session.user, "system.finance.commission.manage")) {
      return financeRedirect(request, back, "error", "Commission management permission is required.");
    }

    const form = await readForm(request);
    const doctorId = String(form.get("doctorId") ?? "").trim();
    const ruleType = String(form.get("ruleType") ?? "PERCENTAGE").trim() as CommissionRuleType;
    if (!doctorId || (ruleType !== "PERCENTAGE" && ruleType !== "FIXED")) {
      return financeRedirect(request, back, "error", "Valid doctor and commission rule type are required.");
    }

    const clinicShareValue = Number(String(form.get("clinicShareValue") ?? "0"));
    const onlineRaw = String(form.get("onlineClinicShareValue") ?? "").trim();
    const onlineClinicShareValue = onlineRaw === "" ? null : Number(onlineRaw);
    const notes = optionalFinanceText(form.get("notes"), 300);

    await upsertDoctorCommissionRule({
      doctorId,
      actorId: session.user.id,
      ruleType,
      clinicShareValue,
      onlineClinicShareValue,
      notes,
    });

    return financeRedirect(request, back, "success", "Doctor commission / revenue split rule saved.");
  } catch (error) {
    const message =
      error instanceof FinanceError || error instanceof Error
        ? error.message
        : "Could not save commission rule.";
    return financeRedirect(request, back, "error", message);
  }
}
