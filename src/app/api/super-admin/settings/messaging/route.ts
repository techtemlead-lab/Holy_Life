import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import type { SmsProviderType } from "@/lib/messaging/config";
import {
  clearEmailProviderSettings,
  clearSmsProviderSettings,
  saveEmailProviderSettings,
  saveSmsProviderSettings,
  testEmailProviderConnection,
  testSmsProviderConfiguration,
} from "@/lib/messaging/provider-vault";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !session.user.isSuperAdmin) {
      return NextResponse.json({ ok: false, error: "Super Admin access required." }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const action = typeof body.action === "string" ? body.action.trim() : "";

    const auditBase = {
      actorId: session.user.id,
      department: "SYSTEM" as const,
      targetType: "MessagingProviderSettings",
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    };

    if (action === "save_email") {
      const settings = await saveEmailProviderSettings({
        enabled: body.enabled === true,
        autoEmailNotifications: body.autoEmailNotifications !== false,
        host: String(body.host ?? ""),
        port: Number.parseInt(String(body.port ?? "587"), 10),
        secure: body.secure === true,
        user: String(body.user ?? ""),
        password: typeof body.password === "string" ? body.password : undefined,
        fromName: String(body.fromName ?? "Holy Life"),
        fromEmail: String(body.fromEmail ?? ""),
        replyTo: typeof body.replyTo === "string" ? body.replyTo : undefined,
      });
      await writeAuditLog({
        ...auditBase,
        action: "UPDATE",
        targetId: "email",
        metadata: {
          channel: "EMAIL",
          enabled: settings.email.enabled,
          autoEmailNotifications: settings.email.autoEmailNotifications,
          host: settings.email.host,
          port: settings.email.port,
          secure: settings.email.secure,
          fromEmail: settings.email.fromEmail,
        },
      });
      return NextResponse.json({
        ok: true,
        message: settings.email.enabled
          ? "SMTP email provider saved and enabled. OTP verification and email notifications are live."
          : "Email provider settings saved (currently disabled).",
        settings,
      });
    }

    if (action === "test_email") {
      const recipient = typeof body.testEmail === "string" ? body.testEmail.trim() : undefined;
      const result = await testEmailProviderConnection(recipient || undefined);
      await writeAuditLog({
        ...auditBase,
        action: "VERIFY",
        targetId: "email",
        metadata: { channel: "EMAIL", ok: result.ok, sentTest: Boolean(recipient) },
      });
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    if (action === "clear_email") {
      const settings = await clearEmailProviderSettings();
      await writeAuditLog({
        ...auditBase,
        action: "DELETE",
        targetId: "email",
        metadata: { channel: "EMAIL" },
      });
      return NextResponse.json({
        ok: true,
        message: "Saved SMTP email credentials cleared.",
        settings,
      });
    }

    if (action === "save_sms") {
      const provider = String(body.provider ?? "disabled").trim().toLowerCase() as SmsProviderType;
      const settings = await saveSmsProviderSettings({
        enabled: body.enabled === true,
        provider,
        sslWirelessSid: typeof body.sslWirelessSid === "string" ? body.sslWirelessSid : undefined,
        sslWirelessApiUrl: typeof body.sslWirelessApiUrl === "string" ? body.sslWirelessApiUrl : undefined,
        sslWirelessApiToken: typeof body.sslWirelessApiToken === "string" ? body.sslWirelessApiToken : undefined,
        bulkSmsBdSenderId: typeof body.bulkSmsBdSenderId === "string" ? body.bulkSmsBdSenderId : undefined,
        bulkSmsBdApiUrl: typeof body.bulkSmsBdApiUrl === "string" ? body.bulkSmsBdApiUrl : undefined,
        bulkSmsBdApiKey: typeof body.bulkSmsBdApiKey === "string" ? body.bulkSmsBdApiKey : undefined,
        twilioAccountSid: typeof body.twilioAccountSid === "string" ? body.twilioAccountSid : undefined,
        twilioFromNumber: typeof body.twilioFromNumber === "string" ? body.twilioFromNumber : undefined,
        twilioApiUrl: typeof body.twilioApiUrl === "string" ? body.twilioApiUrl : undefined,
        twilioAuthToken: typeof body.twilioAuthToken === "string" ? body.twilioAuthToken : undefined,
      });
      await writeAuditLog({
        ...auditBase,
        action: "UPDATE",
        targetId: "sms",
        metadata: {
          channel: "SMS",
          enabled: settings.sms.enabled,
          provider: settings.sms.provider,
        },
      });
      return NextResponse.json({
        ok: true,
        message: settings.sms.enabled
          ? `SMS OTP provider (${settings.sms.provider.toUpperCase()}) saved and enabled.`
          : "SMS provider settings saved (currently disabled).",
        settings,
      });
    }

    if (action === "test_sms") {
      const testPhone = typeof body.testPhone === "string" ? body.testPhone.trim() : undefined;
      const result = await testSmsProviderConfiguration(testPhone || undefined);
      await writeAuditLog({
        ...auditBase,
        action: "VERIFY",
        targetId: "sms",
        metadata: { channel: "SMS", ok: result.ok, sentTest: Boolean(testPhone) },
      });
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    if (action === "clear_sms") {
      const settings = await clearSmsProviderSettings();
      await writeAuditLog({
        ...auditBase,
        action: "DELETE",
        targetId: "sms",
        metadata: { channel: "SMS" },
      });
      return NextResponse.json({
        ok: true,
        message: "Saved SMS provider credentials cleared.",
        settings,
      });
    }

    return NextResponse.json({ ok: false, error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("Messaging provider settings update failed", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Could not update provider settings.",
      },
      { status: 400 },
    );
  }
}
