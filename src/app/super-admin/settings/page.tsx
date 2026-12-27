import { CheckCircle2, CreditCard, Megaphone, ShieldCheck, SlidersHorizontal } from "lucide-react";
import {
  SuperAdminSettingsWorkspace,
  type SettingsAuditEntry,
  type SettingsTabId,
} from "@/components/super-admin/super-admin-settings-workspace";
import { ButtonLink, PageHeader } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { DEFAULT_WEBSITE_BRANDING } from "@/lib/cms/defaults";
import { getRuntimeCacheStats } from "@/lib/cache/runtime-cache";
import { getWebsiteBranding } from "@/lib/cms/queries";
import { formatAuditTimeDhaka } from "@/lib/dashboard/activity-audit-utils";
import { db } from "@/lib/db";
import { getAutoSmsSettings } from "@/lib/messaging/auto-sms";
import { hiddenNavigationHrefs } from "@/lib/navigation/runtime";
import { getPublicMessagingProviderSettings } from "@/lib/messaging/provider-vault";
import { listSuperAdminSmsTemplates } from "@/lib/messaging/sms-templates";
import { listGatewayRecords } from "@/lib/payments/gateway/vault";
import { applicationRuntimeSettings } from "@/lib/settings/runtime";

export const dynamic = "force-dynamic";

function resolveTab(raw: string | undefined): SettingsTabId {
  if (raw === "messaging" || raw === "banner" || raw === "branding" || raw === "system" || raw === "features") {
    return raw;
  }
  return "features";
}

function summarizeAuditMetadata(targetType: string, metadata: unknown): string {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    if (targetType === "WebsiteBranding") return "Updated brand settings";
    if (targetType === "MessagingProviderSettings") return "Updated messaging provider";
    if (targetType === "AutoSmsSettings") return "Updated SMS delivery rules";
    if (targetType === "MessagingTemplate") return "Updated SMS template";
    return "Updated runtime settings";
  }
  const data = metadata as Record<string, unknown>;
  if (targetType === "WebsiteBranding") {
    const name = typeof data.name === "string" ? data.name : "Brand";
    return `${name} · WhatsApp ${data.hasWhatsApp ? "set" : "unset"} · Map ${data.hasCustomMap ? "custom" : "auto"}`;
  }
  if (targetType === "MessagingProviderSettings") {
    const channel = typeof data.channel === "string" ? data.channel : "SMS";
    const provider = typeof data.provider === "string" ? ` (${data.provider.toUpperCase()})` : "";
    return `${channel}${provider} provider updated`;
  }
  if (targetType === "AutoSmsSettings") {
    if (typeof data.activeTriggers === "number") {
      return `Auto-SMS ${data.enabled ? "enabled" : "paused"} · ${data.activeTriggers} triggers active`;
    }
    return `Queue dispatch · ${String(data.sent ?? 0)} sent, ${String(data.failed ?? 0)} failed`;
  }
  if (targetType === "MessagingTemplate") {
    const code = typeof data.code === "string" ? data.code : "SMS";
    return data.resetToDefault ? `Reset ${code} to default` : `Saved ${code} template`;
  }
  const section = typeof data.section === "string" ? data.section : "features";
  if (section === "reset") return "Reset all runtime switches to safe defaults";
  if (section === "banner") {
    return `Banner ${data.announcementBannerEnabled ? "enabled" : "hidden"} (${String(data.announcementBannerTone ?? "info")})`;
  }
  const max = data.maxOpenSupportTicketsPerMember ?? "—";
  return `Features updated · max tickets ${String(max)}`;
}

export default async function SuperAdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; tab?: string }>;
}) {
  await requireSuperAdminSession("/super-admin/settings");
  const query = await searchParams;
  const initialTab = resolveTab(query.tab);

  const [
    settings,
    branding,
    hiddenPublic,
    hiddenAdmin,
    hiddenDashboard,
    activeUsers,
    activeAdmins,
    rbacRoles,
    gateways,
    messagingProviders,
    autoSmsSettings,
    smsTemplates,
    rawAuditLogs,
  ] = await Promise.all([
    applicationRuntimeSettings(),
    getWebsiteBranding().catch(() => DEFAULT_WEBSITE_BRANDING),
    hiddenNavigationHrefs("PUBLIC_SITE").catch(() => new Set<string>()),
    hiddenNavigationHrefs("ADMIN_PANEL").catch(() => new Set<string>()),
    hiddenNavigationHrefs("USER_DASHBOARD").catch(() => new Set<string>()),
    db.user.count({ where: { status: "ACTIVE" } }),
    db.user.count({
      where: {
        isSuperAdmin: false,
        status: "ACTIVE",
        roles: { some: { role: { isAdminRole: true } } },
      },
    }),
    db.role.count({ where: { isAdminRole: true, status: "ACTIVE" } }),
    listGatewayRecords({ scope: "platform" }).catch(() => []),
    getPublicMessagingProviderSettings(),
    getAutoSmsSettings(),
    listSuperAdminSmsTemplates(),
    db.auditLog.findMany({
      where: {
        targetType: {
          in: [
            "ApplicationRuntimeSettings",
            "WebsiteBranding",
            "MessagingProviderSettings",
            "AutoSmsSettings",
            "MessagingTemplate",
          ],
        },
      },
      include: { actor: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  const activeModules = [
    settings.memberRegistrationEnabled,
    settings.supportTicketsEnabled,
    settings.wellnessSelfEnrollmentEnabled,
    settings.publicAppointmentsEnabled,
    settings.storeCheckoutEnabled,
    settings.courseEnrollmentEnabled,
  ].filter(Boolean).length;

  const activeGateways = gateways.filter((g) => g.is_active).length;
  const cacheStats = getRuntimeCacheStats();

  const auditLogs: SettingsAuditEntry[] = rawAuditLogs.map((log) => ({
    id: log.id,
    action: log.action,
    targetType: log.targetType ?? "SystemSetting",
    actorName: log.actor?.name ?? log.actor?.email ?? "System",
    createdAtLabel: formatAuditTimeDhaka(log.createdAt),
    summary: summarizeAuditMetadata(log.targetType ?? "", log.metadata),
  }));

  return (
    <div className="admin-page space-y-5">
      <PageHeader
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/super-admin/control/navigation" icon="globe" variant="secondary">
              Navigation control
            </ButtonLink>
            <ButtonLink href="/super-admin/sms-gateway" icon="message" variant="secondary">
              SMS gateway
            </ButtonLink>
            <ButtonLink href="/super-admin/payment-gateways" icon="settings" variant="secondary">
              Payment gateways
            </ButtonLink>
          </div>
        }
        breadcrumbs={[
          { label: "Super Admin", href: "/super-admin" },
          { label: "Global settings" },
        ]}
        description="Server-enforced feature switches, live public announcement bar, brand & clinic location, and audited control-plane status."
        eyebrow="Owner settings"
        title="Global settings"
      />

      {query.error ? (
        <div className="form-alert error" role="alert">
          {query.error}
        </div>
      ) : null}
      {query.success ? (
        <div className="form-alert success" role="status">
          {query.success}
        </div>
      ) : null}

      {/* Executive KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-xs font-medium text-muted-foreground">Active modules</span>
            <strong className="block text-xl font-extrabold text-foreground tabular-nums">
              {activeModules} / 6
            </strong>
            <span className="block text-[11px] text-muted-foreground">
              Server-enforced switches
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
            <Megaphone className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-xs font-medium text-muted-foreground">Public banner</span>
            <strong className="block text-xl font-extrabold text-foreground">
              {settings.announcementBannerEnabled ? "Live" : "Hidden"}
            </strong>
            <span className="block truncate text-[11px] text-muted-foreground">
              {settings.announcementBannerEnabled
                ? settings.announcementBannerText || "Active notice"
                : "No notice published"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
            <CreditCard className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-xs font-medium text-muted-foreground">
              Payment gateways
            </span>
            <strong className="block text-xl font-extrabold text-foreground tabular-nums">
              {activeGateways} active
            </strong>
            <span className="block text-[11px] text-muted-foreground">
              {gateways.length} total configured
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-xs font-medium text-muted-foreground">Owner security</span>
            <strong className="inline-flex items-center gap-1 text-base font-extrabold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Protected
            </strong>
            <span className="block text-[11px] text-muted-foreground">
              {activeAdmins} admins · {rbacRoles} RBAC roles
            </span>
          </div>
        </div>
      </div>

      <SuperAdminSettingsWorkspace
        auditLogs={auditLogs}
        autoSmsSettings={autoSmsSettings}
        branding={branding}
        cacheStats={cacheStats}
        initialSettings={settings}
        initialTab={initialTab}
        messagingProviders={messagingProviders}
        smsTemplates={smsTemplates}
        system={{
          activeUsers,
          activeAdmins,
          rbacRoles,
          activeGateways,
          totalGateways: gateways.length,
          hiddenPublicNav: hiddenPublic.size,
          hiddenAdminNav: hiddenAdmin.size,
          hiddenDashboardNav: hiddenDashboard.size,
        }}
      />
    </div>
  );
}
