import { FileText, MessageSquare, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { MessagingProviderPanel } from "@/components/super-admin/messaging-provider-panel";
import { ButtonLink, PageHeader } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { AUTO_SMS_TRIGGER_KEYS, getAutoSmsSettings } from "@/lib/messaging/auto-sms";
import { getPublicMessagingProviderSettings } from "@/lib/messaging/provider-vault";
import { listSuperAdminSmsTemplates } from "@/lib/messaging/sms-templates";

export const dynamic = "force-dynamic";

export default async function SuperAdminSmsGatewayPage() {
  await requireSuperAdminSession("/super-admin/sms-gateway");

  const [messagingProviders, autoSmsSettings, smsTemplates] = await Promise.all([
    getPublicMessagingProviderSettings(),
    getAutoSmsSettings(),
    listSuperAdminSmsTemplates(),
  ]);

  const activeTriggers = AUTO_SMS_TRIGGER_KEYS.filter(
    (key) => autoSmsSettings.triggers[key],
  ).length;
  const customizedTemplates = smsTemplates.filter((item) => item.isCustomized).length;

  return (
    <div className="admin-page space-y-5">
      <PageHeader
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/super-admin/settings?tab=messaging" icon="settings" variant="secondary">
              Email SMTP &amp; OTP
            </ButtonLink>
            <ButtonLink href="/admin/messages" icon="message" variant="secondary">
              Delivery logs
            </ButtonLink>
          </div>
        }
        breadcrumbs={[
          { label: "Super Admin", href: "/super-admin" },
          { label: "SMS Gateway" },
        ]}
        description="Configure SMS gateway API credentials, toggle which automated messages are sent or paused, and edit every SMS template message."
        eyebrow="Owner messaging control"
        title="SMS Gateway & Templates"
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-xs font-medium text-muted-foreground">Gateway status</span>
            <strong className="block text-lg font-extrabold text-foreground">
              {messagingProviders.sms.isConfigured ? "Connected" : "Not set"}
            </strong>
            <span className="block text-[11px] uppercase text-muted-foreground">
              {messagingProviders.sms.provider}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-xs font-medium text-muted-foreground">Active messages</span>
            <strong className="block text-lg font-extrabold text-foreground tabular-nums">
              {activeTriggers} / {AUTO_SMS_TRIGGER_KEYS.length}
            </strong>
            <span className="block text-[11px] text-muted-foreground">
              Auto-SMS {autoSmsSettings.enabled ? "ON" : "Paused"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
            <FileText className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-xs font-medium text-muted-foreground">Custom templates</span>
            <strong className="block text-lg font-extrabold text-foreground tabular-nums">
              {customizedTemplates} / {smsTemplates.length}
            </strong>
            <span className="block text-[11px] text-muted-foreground">
              Editable SMS bodies
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-xs font-medium text-muted-foreground">Phone OTP SMS</span>
            <strong className="block text-lg font-extrabold text-foreground">
              {autoSmsSettings.triggers.OTP_VERIFICATION ? "Enabled" : "Disabled"}
            </strong>
            <span className="block text-[11px] text-muted-foreground">
              {messagingProviders.otpMode === "active" ? "OTP mode active" : "Auto-register mode"}
            </span>
          </div>
        </div>
      </div>

      <MessagingProviderPanel
        focus="sms"
        initial={messagingProviders}
        initialAutoSms={autoSmsSettings}
        initialTemplates={smsTemplates}
      />
    </div>
  );
}
