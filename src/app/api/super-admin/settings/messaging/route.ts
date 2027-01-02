import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import {
  AUTO_SMS_TRIGGER_KEYS,
  saveAutoSmsSettings,
  type AutoSmsTriggerKey,
} from "@/lib/messaging/auto-sms";
import type {
  CustomSmsAuthType,
  CustomSmsHttpMethod,
  CustomSmsPhoneFormat,
  SmsProviderType,
} from "@/lib/messaging/config";
import { dispatchMessagingBatch } from "@/lib/messaging/dispatcher";
import {
  clearEmailProviderSettings,
  clearSmsProviderSettings,
  getPublicMessagingProviderSettings,
  resolveEmailDraftForVerification,
  saveEmailProviderSettings,
  saveSmsProviderSettings,
  testEmailProviderConnection,
  testSmsProviderConfiguration,
  verifySmtpCredentials,
} from "@/lib/messaging/provider-vault";
import {
  resetSuperAdminSmsTemplate,
  saveSuperAdminSmsTemplate,
} from "@/lib/messaging/sms-templates";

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
      const enabled = body.enabled !== false;
      const autoEmailNotifications = body.autoEmailNotifications !== false;
      const testRecipient =
        typeof body.testEmail === "string" ? body.testEmail.trim() : undefined;
      const draft = {
        host: typeof body.host === "string" ? body.host : undefined,
        port:
          body.port !== undefined && Number.isFinite(Number(body.port))
            ? Number.parseInt(String(body.port), 10)
            : undefined,
        secure: typeof body.secure === "boolean" ? body.secure : undefined,
        user: typeof body.user === "string" ? body.user : undefined,
        password: typeof body.password === "string" ? body.password : undefined,
        fromName: typeof body.fromName === "string" ? body.fromName : "Holy Life",
        fromEmail: typeof body.fromEmail === "string" ? body.fromEmail : undefined,
        replyTo: typeof body.replyTo === "string" ? body.replyTo : undefined,
      };

      let lastTestStatus: "passed" | "failed" | undefined;
      let lastTestMessage: string | undefined;

      if (enabled && body.verify !== false) {
        const resolved = await resolveEmailDraftForVerification(draft);
        const check = await verifySmtpCredentials({
          ...resolved,
          testRecipientEmail: testRecipient || undefined,
        });
        if (!check.ok) {
          return NextResponse.json(
            {
              ok: false,
              error: check.message,
              settings: await getPublicMessagingProviderSettings(),
            },
            { status: 400 },
          );
        }
        lastTestStatus = "passed";
        lastTestMessage = check.message;
        draft.host = check.host;
        draft.port = check.port;
        draft.secure = check.secure;
        draft.user = resolved.user;
        draft.fromName = resolved.fromName;
        draft.fromEmail = resolved.fromEmail;
        draft.replyTo = resolved.replyTo;
        if (!draft.password?.trim() && resolved.password) {
          draft.password = resolved.password;
        }
      }

      const settings = await saveEmailProviderSettings({
        enabled,
        autoEmailNotifications,
        host: draft.host,
        port: draft.port,
        secure: draft.secure,
        user: draft.user,
        password: draft.password,
        fromName: draft.fromName,
        fromEmail: draft.fromEmail,
        replyTo: draft.replyTo,
        lastTestStatus,
        lastTestMessage,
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
          verified: Boolean(lastTestStatus === "passed"),
        },
      });
      return NextResponse.json({
        ok: true,
        message: settings.email.enabled
          ? lastTestMessage
            ? `Saved & enabled! ${lastTestMessage} OTP verification and automatic update emails are live.`
            : "SMTP email provider saved and enabled. OTP verification and email notifications are live."
          : "Email provider settings saved (currently disabled).",
        settings,
      });
    }

    if (action === "test_email") {
      const recipient = typeof body.testEmail === "string" ? body.testEmail.trim() : undefined;
      const draft = {
        host: typeof body.host === "string" ? body.host : undefined,
        port:
          body.port !== undefined && Number.isFinite(Number(body.port))
            ? Number.parseInt(String(body.port), 10)
            : undefined,
        secure: typeof body.secure === "boolean" ? body.secure : undefined,
        user: typeof body.user === "string" ? body.user : undefined,
        password: typeof body.password === "string" ? body.password : undefined,
        fromName: typeof body.fromName === "string" ? body.fromName : undefined,
        fromEmail: typeof body.fromEmail === "string" ? body.fromEmail : undefined,
        replyTo: typeof body.replyTo === "string" ? body.replyTo : undefined,
      };
      const hasDraft = Object.values(draft).some((v) => v !== undefined);
      const result = await testEmailProviderConnection(
        recipient || undefined,
        hasDraft ? draft : undefined,
      );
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
        customSmsApiUrl: typeof body.customSmsApiUrl === "string" ? body.customSmsApiUrl : undefined,
        customSmsMethod:
          typeof body.customSmsMethod === "string"
            ? (body.customSmsMethod as CustomSmsHttpMethod)
            : undefined,
        customSmsApiKey: typeof body.customSmsApiKey === "string" ? body.customSmsApiKey : undefined,
        customSmsAuthType:
          typeof body.customSmsAuthType === "string"
            ? (body.customSmsAuthType as CustomSmsAuthType)
            : undefined,
        customSmsAuthKeyName:
          typeof body.customSmsAuthKeyName === "string" ? body.customSmsAuthKeyName : undefined,
        customSmsSenderId:
          typeof body.customSmsSenderId === "string" ? body.customSmsSenderId : undefined,
        customSmsSenderParam:
          typeof body.customSmsSenderParam === "string" ? body.customSmsSenderParam : undefined,
        customSmsToParam:
          typeof body.customSmsToParam === "string" ? body.customSmsToParam : undefined,
        customSmsMessageParam:
          typeof body.customSmsMessageParam === "string" ? body.customSmsMessageParam : undefined,
        customSmsPhoneFormat:
          typeof body.customSmsPhoneFormat === "string"
            ? (body.customSmsPhoneFormat as CustomSmsPhoneFormat)
            : undefined,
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

    if (action === "save_sms_rules") {
      const rawTriggers =
        body.triggers && typeof body.triggers === "object" && !Array.isArray(body.triggers)
          ? (body.triggers as Record<string, unknown>)
          : {};
      const triggers: Partial<Record<AutoSmsTriggerKey, boolean>> = {};
      for (const key of AUTO_SMS_TRIGGER_KEYS) {
        if (typeof rawTriggers[key] === "boolean") {
          triggers[key] = rawTriggers[key] as boolean;
        }
      }

      const autoSmsSettings = await saveAutoSmsSettings({
        enabled: typeof body.enabled === "boolean" ? body.enabled : undefined,
        allowUnverifiedServicePhone:
          typeof body.allowUnverifiedServicePhone === "boolean"
            ? body.allowUnverifiedServicePhone
            : undefined,
        appointmentReminderHours:
          body.appointmentReminderHours !== undefined
            ? Number.parseInt(String(body.appointmentReminderHours), 10)
            : undefined,
        followUpReminderDays:
          body.followUpReminderDays !== undefined
            ? Number.parseInt(String(body.followUpReminderDays), 10)
            : undefined,
        triggers: triggers as Record<AutoSmsTriggerKey, boolean>,
      });

      const settings = await getPublicMessagingProviderSettings();
      await writeAuditLog({
        ...auditBase,
        targetType: "AutoSmsSettings",
        action: "UPDATE",
        targetId: "rules",
        metadata: {
          enabled: autoSmsSettings.enabled,
          allowUnverifiedServicePhone: autoSmsSettings.allowUnverifiedServicePhone,
          appointmentReminderHours: autoSmsSettings.appointmentReminderHours,
          followUpReminderDays: autoSmsSettings.followUpReminderDays,
          activeTriggers: AUTO_SMS_TRIGGER_KEYS.filter((k) => autoSmsSettings.triggers[k]).length,
        },
      });

      return NextResponse.json({
        ok: true,
        message: autoSmsSettings.enabled
          ? "SMS message controls saved and active."
          : "SMS message controls saved (automated SMS paused).",
        autoSmsSettings,
        settings,
      });
    }

    if (action === "save_sms_template") {
      const code = typeof body.code === "string" ? body.code.trim() : "";
      const templateBody = typeof body.body === "string" ? body.body : "";
      const smsTemplates = await saveSuperAdminSmsTemplate({
        code,
        body: templateBody,
        actorId: session.user.id,
      });
      await writeAuditLog({
        ...auditBase,
        targetType: "MessagingTemplate",
        action: "UPDATE",
        targetId: code.toUpperCase(),
        metadata: {
          code: code.toUpperCase(),
          channel: "SMS",
          length: templateBody.trim().length,
        },
      });
      return NextResponse.json({
        ok: true,
        message: `SMS template ${code.toUpperCase()} saved.`,
        smsTemplates,
      });
    }

    if (action === "reset_sms_template") {
      const code = typeof body.code === "string" ? body.code.trim() : "";
      const smsTemplates = await resetSuperAdminSmsTemplate({
        code,
        actorId: session.user.id,
      });
      await writeAuditLog({
        ...auditBase,
        targetType: "MessagingTemplate",
        action: "DELETE",
        targetId: code.toUpperCase(),
        metadata: {
          code: code.toUpperCase(),
          channel: "SMS",
          resetToDefault: true,
        },
      });
      return NextResponse.json({
        ok: true,
        message: `SMS template ${code.toUpperCase()} reset to built-in default.`,
        smsTemplates,
      });
    }

    if (action === "run_sms_dispatch") {
      const result = await dispatchMessagingBatch();
      await writeAuditLog({
        ...auditBase,
        targetType: "AutoSmsSettings",
        action: "UPDATE",
        targetId: "dispatch",
        metadata: {
          disabled: result.disabled,
          processed: result.processed,
          sent: result.sent,
          delivered: result.delivered,
          failed: result.failed,
          retried: result.retried,
        },
      });

      if (result.disabled) {
        return NextResponse.json(
          {
            ok: false,
            error: "No SMS or Email provider is connected yet. Enable a gateway above first.",
            result,
          },
          { status: 400 },
        );
      }

      const reminders =
        "automation" in result && result.automation
          ? ` Reminders checked: ${result.automation.appointmentReminders} appt, ${result.automation.followUpReminders} follow-up.`
          : "";
      return NextResponse.json({
        ok: true,
        message: `Queue processed: ${result.sent} sent, ${result.delivered} delivered, ${result.retried} scheduled retry, ${result.failed} failed.${reminders}`,
        result,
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
