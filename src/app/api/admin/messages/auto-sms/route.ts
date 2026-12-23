import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import {
  AUTO_SMS_TRIGGER_KEYS,
  type AutoSmsTriggerKey,
  saveAutoSmsSettings,
} from "@/lib/messaging/auto-sms";
import { dispatchMessagingBatch } from "@/lib/messaging/dispatcher";
import { testSmsProviderConfiguration } from "@/lib/messaging/provider-vault";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (
      !session ||
      (!hasPermission(session.user, "system.messaging.template.manage") && !session.user.isSuperAdmin)
    ) {
      return NextResponse.json(
        { ok: false, error: "Auto-SMS management permission is required." },
        { status: 403 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const action = typeof body.action === "string" ? body.action.trim() : "";

    const auditBase = {
      actorId: session.user.id,
      department: "SYSTEM" as const,
      targetType: "AutoSmsSettings",
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    };

    if (action === "save_rules") {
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

      const settings = await saveAutoSmsSettings({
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

      await writeAuditLog({
        ...auditBase,
        action: "UPDATE",
        targetId: "rules",
        metadata: {
          enabled: settings.enabled,
          allowUnverifiedServicePhone: settings.allowUnverifiedServicePhone,
          appointmentReminderHours: settings.appointmentReminderHours,
          followUpReminderDays: settings.followUpReminderDays,
          activeTriggers: AUTO_SMS_TRIGGER_KEYS.filter((k) => settings.triggers[k]).length,
        },
      });

      return NextResponse.json({
        ok: true,
        message: settings.enabled
          ? "Auto-SMS rules saved and active."
          : "Auto-SMS rules saved (master switch is OFF).",
        settings,
      });
    }

    if (action === "run_dispatch") {
      const result = await dispatchMessagingBatch();
      await writeAuditLog({
        ...auditBase,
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
            error: "No SMS or Email provider is connected yet. Configure one in Super Admin → Settings → Messaging.",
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

    if (action === "send_test_sms") {
      const testPhone = typeof body.testPhone === "string" ? body.testPhone.trim() : "";
      if (!testPhone) {
        return NextResponse.json(
          { ok: false, error: "Enter a mobile number (e.g., 017XXXXXXXX) to send a test SMS." },
          { status: 400 },
        );
      }
      const result = await testSmsProviderConfiguration(testPhone);
      await writeAuditLog({
        ...auditBase,
        action: "VERIFY",
        targetId: "test-sms",
        metadata: { ok: result.ok },
      });
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    return NextResponse.json({ ok: false, error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("Auto-SMS admin action failed", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Auto-SMS operation failed.",
      },
      { status: 400 },
    );
  }
}
