import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { resolvePaymentGatewayManagerAccess } from "@/lib/payments/gateway/access";
import { isSupportedGatewayProvider } from "@/lib/payments/gateway/catalog";
import { testGatewayRecord } from "@/lib/payments/gateway/vault";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    const canTestGateways =
      Boolean(session?.user.isSuperAdmin) ||
      Boolean(
        session &&
          (hasPermission(session.user, "system.finance.gateway.view") ||
            hasPermission(session.user, "system.finance.gateway.manage") ||
            hasPermission(session.user, "system.settings.setting.manage") ||
            hasPermission(session.user, "healthcare.doctors.schedule.manage")),
      );
    const access = canTestGateways ? await resolvePaymentGatewayManagerAccess(session?.user) : null;
    if (!session || !access) {
      return NextResponse.json({ message: "Payment gateway access is required." }, { status: 403 });
    }

    const { provider: raw } = await context.params;
    const provider = raw.trim().toLowerCase();
    if (!isSupportedGatewayProvider(provider)) {
      return NextResponse.json({ message: "Unsupported payment gateway provider." }, { status: 400 });
    }

    const result = await testGatewayRecord(access.vaultScope, provider);

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: access.scope === "doctor" ? "HEALTHCARE" : "SYSTEM",
      targetType: "PaymentGatewayTest",
      targetId: `${access.scope}:${provider}`,
      metadata: { scope: access.scope, provider, ok: result.ok },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gateway test failed.";
    return NextResponse.json({ ok: false, message }, { status: 400 });
  }
}
