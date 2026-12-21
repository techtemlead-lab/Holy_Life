import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { resolvePaymentGatewayManagerAccess } from "@/lib/payments/gateway/access";
import { isSupportedGatewayProvider } from "@/lib/payments/gateway/catalog";
import { deleteGatewayRecord, setDefaultGateway, toggleGatewayActive } from "@/lib/payments/gateway/vault";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    const canManageGateways =
      Boolean(session?.user.isSuperAdmin) ||
      Boolean(
        session &&
          (hasPermission(session.user, "system.finance.gateway.manage") ||
            hasPermission(session.user, "system.settings.setting.manage") ||
            hasPermission(session.user, "healthcare.doctors.schedule.manage")),
      );
    const access = canManageGateways ? await resolvePaymentGatewayManagerAccess(session?.user) : null;
    if (!session || !access) {
      return NextResponse.json({ message: "Payment gateway access is required." }, { status: 403 });
    }
    if (!access.canWrite) {
      return NextResponse.json({ message: "Read-only permission cannot modify gateways." }, { status: 403 });
    }

    const { provider: raw } = await context.params;
    const provider = raw.trim().toLowerCase();
    if (!isSupportedGatewayProvider(provider)) {
      return NextResponse.json({ message: "Unsupported payment gateway provider." }, { status: 400 });
    }

    const body = (await request.json()) as { is_active?: boolean; is_default?: boolean };
    let item;
    if (body.is_default === true) {
      item = await setDefaultGateway(access.vaultScope, provider);
    } else if (typeof body.is_active === "boolean") {
      item = await toggleGatewayActive(access.vaultScope, provider, body.is_active);
    } else {
      return NextResponse.json({ message: "No valid gateway update supplied." }, { status: 400 });
    }

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: access.scope === "doctor" ? "HEALTHCARE" : "SYSTEM",
      targetType: "PaymentGatewayConfig",
      targetId: item.id,
      metadata: {
        scope: access.scope,
        provider: item.provider,
        is_active: item.is_active,
        is_default: item.is_default,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({ item });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update gateway status.";
    return NextResponse.json({ message }, { status: 400 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    const canManageGateways =
      Boolean(session?.user.isSuperAdmin) ||
      Boolean(
        session &&
          (hasPermission(session.user, "system.finance.gateway.manage") ||
            hasPermission(session.user, "system.settings.setting.manage") ||
            hasPermission(session.user, "healthcare.doctors.schedule.manage")),
      );
    const access = canManageGateways ? await resolvePaymentGatewayManagerAccess(session?.user) : null;
    if (!session || !access) {
      return NextResponse.json({ message: "Payment gateway access is required." }, { status: 403 });
    }
    if (!access.canWrite) {
      return NextResponse.json({ message: "Read-only permission cannot remove gateways." }, { status: 403 });
    }

    const { provider: raw } = await context.params;
    const provider = raw.trim().toLowerCase();
    if (!isSupportedGatewayProvider(provider)) {
      return NextResponse.json({ message: "Unsupported payment gateway provider." }, { status: 400 });
    }

    await deleteGatewayRecord(access.vaultScope, provider);

    await writeAuditLog({
      actorId: session.user.id,
      action: "DELETE",
      department: access.scope === "doctor" ? "HEALTHCARE" : "SYSTEM",
      targetType: "PaymentGatewayConfig",
      targetId: `${access.scope}:${provider}`,
      metadata: { scope: access.scope, provider },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to remove gateway.";
    return NextResponse.json({ message }, { status: 400 });
  }
}
