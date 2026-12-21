import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { resolvePaymentGatewayManagerAccess } from "@/lib/payments/gateway/access";
import { isSupportedGatewayProvider, type SaveGatewayPayload } from "@/lib/payments/gateway/catalog";
import { listGatewayRecords, saveGatewayRecord } from "@/lib/payments/gateway/vault";

export async function GET(): Promise<NextResponse> {
  const session = await getCurrentSession();
  const access = await resolvePaymentGatewayManagerAccess(session?.user);
  if (!access) {
    return NextResponse.json({ message: "Payment gateway management access is required." }, { status: 403 });
  }

  const items = await listGatewayRecords(access.vaultScope);
  return NextResponse.json({
    scope: access.scope,
    label: access.label,
    canWrite: access.canWrite,
    doctorSlug: access.scope === "doctor" ? access.doctorSlug : undefined,
    items,
  });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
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
      return NextResponse.json({ message: "Payment gateway management access is required." }, { status: 403 });
    }
    if (!access.canWrite) {
      return NextResponse.json({ message: "You do not have permission to edit gateway credentials." }, { status: 403 });
    }

    const body = (await request.json()) as Partial<SaveGatewayPayload>;
    const rawProvider = String(body.provider ?? "").trim().toLowerCase();
    if (!isSupportedGatewayProvider(rawProvider)) {
      return NextResponse.json({ message: "Unsupported payment gateway provider." }, { status: 400 });
    }

    const saved = await saveGatewayRecord(access.vaultScope, {
      existingId: body.existingId,
      provider: rawProvider,
      display_name: typeof body.display_name === "string" ? body.display_name : rawProvider.toUpperCase(),
      mode: body.mode === "live" ? "live" : "sandbox",
      is_active: Boolean(body.is_active),
      is_default: Boolean(body.is_default),
      supported_currencies: Array.isArray(body.supported_currencies) ? body.supported_currencies : ["BDT"],
      notes: typeof body.notes === "string" ? body.notes : undefined,
      credentials:
        body.credentials && typeof body.credentials === "object" && !Array.isArray(body.credentials)
          ? (body.credentials as Record<string, string>)
          : {},
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: access.scope === "doctor" ? "HEALTHCARE" : "SYSTEM",
      targetType: "PaymentGatewayConfig",
      targetId: saved.id,
      metadata: {
        scope: access.scope,
        provider: saved.provider,
        mode: saved.mode,
        is_active: saved.is_active,
        is_default: saved.is_default,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({ item: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save gateway credentials.";
    return NextResponse.json({ message }, { status: 400 });
  }
}
