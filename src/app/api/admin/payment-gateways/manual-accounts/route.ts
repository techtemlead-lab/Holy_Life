import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { canFinanceDomainAction } from "@/lib/finance/department-access";
import {
  sanitizeManualPaymentAccounts,
  saveManualPaymentAccounts,
} from "@/lib/finance/manual-accounts";

export const dynamic = "force-dynamic";

function canManageManualAccounts(user: NonNullable<Awaited<ReturnType<typeof getCurrentSession>>>["user"]): boolean {
  return (
    user.isSuperAdmin ||
    hasPermission(user, "system.finance.gateway.manage") ||
    canFinanceDomainAction(user, "COMMERCE", "gatewayManage") ||
    canFinanceDomainAction(user, "HEALTHCARE", "gatewayManage")
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
  } catch {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  if (!canManageManualAccounts(session.user)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const contentType = request.headers.get("content-type") ?? "";
    let rawBody: Record<string, unknown> = {};
    if (contentType.includes("application/json")) {
      rawBody = ((await request.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
    } else {
      const form = await request.formData();
      rawBody = {
        enabled: form.get("enabled") === "on" || form.get("enabled") === "true" || form.get("enabled") === "1",
        bkashNumber: String(form.get("bkashNumber") ?? ""),
        bkashType: String(form.get("bkashType") ?? "Personal"),
        nagadNumber: String(form.get("nagadNumber") ?? ""),
        nagadType: String(form.get("nagadType") ?? "Personal"),
        rocketNumber: String(form.get("rocketNumber") ?? ""),
        rocketType: String(form.get("rocketType") ?? "Personal"),
        bankDetails: String(form.get("bankDetails") ?? ""),
        instructions: String(form.get("instructions") ?? ""),
      };
    }

    const config = await saveManualPaymentAccounts(sanitizeManualPaymentAccounts(rawBody));

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "SYSTEM",
      targetType: "ManualPaymentAccounts",
      targetId: "finance.manual-payment-accounts.v1",
      metadata: {
        enabled: config.enabled,
        hasBkash: Boolean(config.bkashNumber),
        hasNagad: Boolean(config.nagadNumber),
        hasRocket: Boolean(config.rocketNumber),
        hasBank: Boolean(config.bankDetails),
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({ ok: true, config });
  } catch (error) {
    console.error("Failed saving manual payment accounts", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not save manual payment accounts." },
      { status: 400 },
    );
  }
}
