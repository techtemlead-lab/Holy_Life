import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Download,
  Headset,
  Mail,
  MessageCircle,
  MessageSquare,
  Plus,
  Send,
  Settings,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { AutoSmsPanel } from "@/components/messaging/auto-sms-panel";
import { CampaignComposerPresets } from "@/components/messaging/campaign-composer-presets";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ManagementModeTabs,
  ManagementSearch,
  PageHeader,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { AUTO_SMS_TRIGGER_KEYS, getAutoSmsSettings } from "@/lib/messaging/auto-sms";
import { messagingConfig } from "@/lib/messaging/config";
import { getPublicMessagingProviderSettings } from "@/lib/messaging/provider-vault";
import { messagingAdminSnapshot } from "@/lib/messaging/queries";
import { SMS_AUTOMATION_TEMPLATE_GUIDE } from "@/lib/messaging/sms";
import { maskedTarget } from "@/lib/messaging/validation";
import { QUICK_WHATSAPP_TEMPLATE_GUIDE } from "@/lib/messaging/whatsapp";

export const dynamic = "force-dynamic";

const AUTOMATION_KINDS = [
  "APPOINTMENT_CONFIRMATION",
  "APPOINTMENT_REMINDER",
  "FOLLOW_UP_REMINDER",
  "PAYMENT_CONFIRMATION",
  "ORDER_STATUS",
  "COURSE_ENROLLMENT_CONFIRMATION",
  "PROGRAM_ENROLLMENT_CONFIRMATION",
] as const;

const CHANNELS = ["EMAIL", "SMS", "WHATSAPP"] as const;
const DEPARTMENTS = ["HEALTHCARE", "COMMERCE", "LEARNING", "WEBSITE", "SYSTEM"] as const;

function tone(status: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "DELIVERED" || status === "COMPLETED" || status === "ACTIVE") return "success";
  if (status === "FAILED") return "danger";
  if (status === "QUEUED" || status === "PROCESSING" || status === "SENDING") return "warning";
  if (status === "SENT") return "info";
  return "neutral";
}

function channelBadgeClass(channel: string): string {
  if (channel === "EMAIL") return "border-sky-200 bg-sky-50 text-sky-900";
  if (channel === "SMS") return "border-violet-200 bg-violet-50 text-violet-900";
  if (channel === "WHATSAPP") return "border-emerald-200 bg-emerald-50 text-emerald-900";
  return "border-border bg-muted text-foreground";
}

function matches(query: string, ...values: Array<string | number | null | undefined>): boolean {
  if (!query) return true;
  const needle = query.toLocaleLowerCase();
  return values.some((value) => String(value ?? "").toLocaleLowerCase().includes(needle));
}

function automationLabel(value: string | null | undefined): string {
  if (!value) return "Manual";
  return value.replaceAll("_", " ").toLocaleLowerCase().replace(/^./, (char) => char.toUpperCase());
}

function formatDhaka(value: Date | null | undefined): string {
  if (!value) return "Immediate";
  return value.toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function typeHref(nextType: string, q: string, channel: string, status: string, automation: string): string {
  const params = new URLSearchParams();
  if (nextType) params.set("type", nextType);
  if (q) params.set("q", q);
  if (channel) params.set("channel", channel);
  if (status) params.set("status", status);
  if (automation) params.set("automation", automation);
  const qs = params.toString();
  return qs ? `/admin/messages?${qs}` : "/admin/messages";
}

export default async function AdminMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{
    success?: string;
    error?: string;
    q?: string;
    view?: string;
    type?: string;
    channel?: string;
    status?: string;
    automation?: string;
    presetCode?: string;
    presetChannel?: string;
    presetName?: string;
    presetDepartment?: string;
  }>;
}) {
  const session = await requirePermission("system.messaging.campaign.view", "/admin/messages");
  const query = await searchParams;
  const canSend = hasPermission(session.user, "system.messaging.campaign.send");
  const canCancel = hasPermission(session.user, "system.messaging.campaign.cancel");
  const canViewTemplates = hasPermission(session.user, "system.messaging.template.view");
  const canManageTemplates = hasPermission(session.user, "system.messaging.template.manage");
  const canViewDeliveries = hasPermission(session.user, "system.messaging.delivery.view");
  const canRetry = hasPermission(session.user, "system.messaging.delivery.retry");
  const canAdd = canSend || canManageTemplates;
  const mode = canAdd && (query.view === "add" || Boolean(query.error)) ? "add" : "data";

  const q = (query.q ?? "").trim().slice(0, 120);
  const type = ["TEMPLATE", "CAMPAIGN", "DELIVERY"].includes(query.type ?? "") ? query.type ?? "" : "";
  const channel = CHANNELS.includes(query.channel as (typeof CHANNELS)[number]) ? query.channel ?? "" : "";
  const status = (query.status ?? "").trim().slice(0, 40);
  const automation = AUTOMATION_KINDS.includes(query.automation as (typeof AUTOMATION_KINDS)[number])
    ? query.automation ?? ""
    : "";

  const presetCode = (query.presetCode ?? "").trim().toUpperCase().replace(/[^A-Z0-9_]/g, "").slice(0, 80);
  const presetChannel = CHANNELS.includes((query.presetChannel ?? "").toUpperCase() as (typeof CHANNELS)[number])
    ? (query.presetChannel ?? "").toUpperCase()
    : "EMAIL";
  const presetName = (query.presetName ?? "").trim().slice(0, 120);
  const presetDepartment = DEPARTMENTS.includes(
    (query.presetDepartment ?? "").toUpperCase() as (typeof DEPARTMENTS)[number],
  )
    ? (query.presetDepartment ?? "").toUpperCase()
    : "SYSTEM";

  const [
    snapshot,
    providerSettings,
    autoSmsSettings,
    openChats,
    chatUnreadAgg,
    openTickets,
    urgentTickets,
    recentMembers,
  ] = await Promise.all([
    messagingAdminSnapshot({
      includeTemplates: canViewTemplates || canManageTemplates,
      includeDeliveries: canViewDeliveries || canRetry,
    }),
    getPublicMessagingProviderSettings(),
    getAutoSmsSettings(),
    db.liveChatThread.count({ where: { status: { in: ["OPEN", "ASSIGNED"] } } }),
    db.liveChatThread.aggregate({
      where: { status: { in: ["OPEN", "ASSIGNED"] } },
      _sum: { staffUnreadCount: true },
    }),
    db.supportTicket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    db.supportTicket.count({
      where: { priority: "URGENT", status: { notIn: ["RESOLVED", "CLOSED"] } },
    }),
    mode === "add" && canSend
      ? db.user.findMany({
          where: {
            status: "ACTIVE",
            isSuperAdmin: false,
          },
          select: { id: true, name: true, email: true, phone: true },
          orderBy: { createdAt: "desc" },
          take: 80,
        })
      : Promise.resolve([]),
  ]);

  const activeAutoSmsTriggers = AUTO_SMS_TRIGGER_KEYS.filter(
    (key) => autoSmsSettings.triggers[key],
  ).length;

  const unreadChatMessages = chatUnreadAgg._sum.staffUnreadCount ?? 0;
  const activeTemplates = snapshot.templates.filter((template) => template.status === "ACTIVE");
  const templateStatusByCode = new Map(snapshot.templates.map((t) => [t.code, t.status]));

  const templates =
    type === "CAMPAIGN" || type === "DELIVERY"
      ? []
      : snapshot.templates.filter(
          (template) =>
            matches(q, template.code, template.name, template.channel, template.department, template.status) &&
            (!channel || template.channel === channel) &&
            (!status || template.status === status),
        );
  const campaigns =
    type === "TEMPLATE" || type === "DELIVERY"
      ? []
      : snapshot.campaigns.filter(
          (campaign) =>
            matches(
              q,
              campaign.code,
              campaign.name,
              campaign.channel,
              campaign.purpose,
              campaign.audience,
              campaign.status,
            ) &&
            (!channel || campaign.channel === channel) &&
            (!status || campaign.status === status),
        );
  const deliveries =
    type === "TEMPLATE" || type === "CAMPAIGN"
      ? []
      : snapshot.deliveries.filter(
          (delivery) =>
            matches(
              q,
              delivery.user?.name,
              delivery.target,
              delivery.channel,
              delivery.purpose,
              delivery.status,
              delivery.providerStatus,
              delivery.automationKind,
            ) &&
            (!channel || delivery.channel === channel) &&
            (!status || delivery.status === status) &&
            (!automation || delivery.automationKind === automation),
        );

  const hasFilters = Boolean(type || channel || status || automation || q);

  return (
    <div className="admin-page management-mode-stack space-y-5">
      <PageHeader
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 !text-xs !font-semibold text-foreground transition hover:bg-muted"
              href="/admin/messages/live-chat"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
              <span>Live chat</span>
              {unreadChatMessages > 0 ? (
                <span className="rounded-full bg-emerald-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {unreadChatMessages}
                </span>
              ) : openChats > 0 ? (
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  {openChats}
                </span>
              ) : null}
            </Link>
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 !text-xs !font-semibold text-foreground transition hover:bg-muted"
              href="/admin/messages/support"
            >
              <Headset className="h-3.5 w-3.5 text-sky-700" />
              <span>Support</span>
              {openTickets > 0 ? (
                <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                  {openTickets}
                </span>
              ) : null}
            </Link>
            {session.user.isSuperAdmin ? (
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 !text-xs !font-semibold text-foreground transition hover:bg-muted"
                href="/super-admin/settings?tab=messaging"
              >
                <Settings className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Provider setup</span>
              </Link>
            ) : null}
          </div>
        }
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Communications" }]}
        description="Manage live chats, support tickets, email/SMS provider health, automated templates, and broadcasts from one workspace."
        eyebrow="Messaging operations"
        title="Communications center"
      />

      {canAdd ? (
        <ManagementModeTabs
          addLabel="Compose & templates"
          baseHref="/admin/messages"
          dataLabel="Communications"
          mode={mode}
        />
      ) : null}

      {query.success ? (
        <div className="notice-box notice-success">
          <strong>Success</strong>
          <p>{query.success}</p>
        </div>
      ) : null}
      {query.error ? (
        <div className="notice-box notice-danger">
          <strong>Action required</strong>
          <p>{query.error}</p>
        </div>
      ) : null}

      {mode === "data" ? (
        <>
          {/* Live Channel & Provider Status Strip */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card className="border-border/80 bg-card shadow-xs">
              <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-sky-200/70">
                      <Mail className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">Email (SMTP)</p>
                      <p className="text-xs text-muted-foreground">
                        {providerSettings.email.isConfigured
                          ? `Via ${providerSettings.email.source === "vault" ? "Admin Vault" : "Server Env"}`
                          : "No SMTP server connected"}
                      </p>
                    </div>
                  </div>
                  <StatusBadge tone={providerSettings.email.isConfigured ? "success" : "warning"}>
                    {providerSettings.email.isConfigured ? "Connected" : "Setup needed"}
                  </StatusBadge>
                </div>
                <div className="flex items-center justify-between border-t border-border/60 pt-2.5 text-xs">
                  <span className="truncate text-muted-foreground">
                    {providerSettings.email.fromEmail ||
                      providerSettings.email.host ||
                      `Mode: ${messagingConfig.mode.toUpperCase()}`}
                  </span>
                  {session.user.isSuperAdmin ? (
                    <Link
                      className="inline-flex shrink-0 items-center gap-1 font-semibold text-emerald-800 hover:underline"
                      href="/super-admin/settings?tab=messaging"
                    >
                      <span>{providerSettings.email.isConfigured ? "Manage" : "Set up"}</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  ) : null}
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/80 bg-card shadow-xs">
              <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-violet-200/70">
                      <Smartphone className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">SMS Gateway</p>
                      <p className="text-xs text-muted-foreground">
                        {providerSettings.sms.isConfigured
                          ? `${providerSettings.sms.provider.toUpperCase()} (${providerSettings.sms.source === "vault" ? "Vault" : "Env"})`
                          : "No SMS provider connected"}
                      </p>
                    </div>
                  </div>
                  <StatusBadge tone={providerSettings.sms.isConfigured ? "success" : "warning"}>
                    {providerSettings.sms.isConfigured ? "Connected" : "Setup needed"}
                  </StatusBadge>
                </div>
                <div className="flex items-center justify-between border-t border-border/60 pt-2.5 text-xs">
                  <span className="text-muted-foreground">
                    Auto-SMS:{" "}
                    <strong className="font-semibold text-foreground">
                      {autoSmsSettings.enabled ? `ON (${activeAutoSmsTriggers}/10)` : "OFF"}
                    </strong>{" "}
                    · OTP:{" "}
                    <strong className="font-semibold text-foreground">
                      {providerSettings.otpMode === "active" ? "ON" : "Auto"}
                    </strong>
                  </span>
                  <a
                    className="inline-flex shrink-0 items-center gap-1 font-semibold text-emerald-800 hover:underline"
                    href="#auto-sms"
                  >
                    <span>Rules</span>
                    <ArrowRight className="h-3 w-3" />
                  </a>
                </div>
              </CardContent>
            </Card>

            <Card className="border-emerald-200/80 bg-emerald-50/40 shadow-xs">
              <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white">
                      <MessageSquare className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-emerald-950">Live Support Inbox</p>
                      <p className="text-xs text-emerald-900/80">
                        {openChats} chat{openChats === 1 ? "" : "s"} · {unreadChatMessages} unread ·{" "}
                        {openTickets} ticket{openTickets === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>
                  {urgentTickets > 0 ? (
                    <StatusBadge tone="danger">{urgentTickets} urgent</StatusBadge>
                  ) : unreadChatMessages > 0 ? (
                    <StatusBadge tone="warning">{unreadChatMessages} new</StatusBadge>
                  ) : (
                    <StatusBadge tone="success">Clear</StatusBadge>
                  )}
                </div>
                <div className="flex items-center gap-3 border-t border-emerald-200/70 pt-2.5 text-xs">
                  <Link
                    className="inline-flex items-center gap-1 font-semibold text-emerald-900 hover:underline"
                    href="/admin/messages/live-chat"
                  >
                    <span>Open Live Chat</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                  <span className="text-emerald-300">|</span>
                  <Link
                    className="inline-flex items-center gap-1 font-semibold text-emerald-900 hover:underline"
                    href="/admin/messages/support"
                  >
                    <span>Support Queue</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Crisp Single 4-Card Operational KPI Row */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card className="border-border/80 shadow-xs">
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>30-day messages</span>
                  <Activity className="h-3.5 w-3.5 text-emerald-700" />
                </div>
                <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-foreground">
                  {snapshot.analytics.total}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {snapshot.analytics.automated} automated · {snapshot.campaigns.length} campaigns
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/80 shadow-xs">
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Delivery rate</span>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                </div>
                <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-foreground">
                  {snapshot.analytics.deliveryRate}%
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {snapshot.analytics.delivered} delivered · {snapshot.analytics.sent} awaiting receipt
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/80 shadow-xs">
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Queued / waiting</span>
                  <Send className="h-3.5 w-3.5 text-amber-600" />
                </div>
                <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-foreground">
                  {snapshot.queued}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {activeTemplates.length} active template{activeTemplates.length === 1 ? "" : "s"}
                </p>
              </CardContent>
            </Card>

            <Card
              className={`shadow-xs ${
                snapshot.failed > 0 ? "border-rose-200 bg-rose-50/40" : "border-border/80"
              }`}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Failed deliveries</span>
                  <AlertTriangle
                    className={`h-3.5 w-3.5 ${
                      snapshot.failed > 0 ? "text-rose-600" : "text-muted-foreground"
                    }`}
                  />
                </div>
                <p
                  className={`mt-1.5 text-2xl font-bold tracking-tight tabular-nums ${
                    snapshot.failed > 0 ? "text-rose-700" : "text-foreground"
                  }`}
                >
                  {snapshot.failed}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {snapshot.failed > 0 ? "Review & retry below" : "All clear"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Automatic SMS Flow & Rules Control Center */}
          <AutoSmsPanel
            activeTemplateCodes={activeTemplates.map((t) => t.code)}
            canManage={canManageTemplates || session.user.isSuperAdmin}
            initialSettings={autoSmsSettings}
            isSuperAdmin={session.user.isSuperAdmin}
            smsConnected={providerSettings.sms.isConfigured}
            smsProviderLabel={
              providerSettings.sms.isConfigured
                ? `${providerSettings.sms.provider.toUpperCase()} (${providerSettings.sms.source === "vault" ? "Vault" : "Env"})`
                : "No SMS provider connected"
            }
          />

          {/* Quick View Pills + Auto Filter Search */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { key: "", label: "All records", count: snapshot.campaigns.length + snapshot.templates.length + snapshot.deliveries.length },
                  { key: "CAMPAIGN", label: "Campaigns", count: snapshot.campaigns.length },
                  ...(canViewTemplates || canManageTemplates
                    ? [{ key: "TEMPLATE", label: "Templates", count: snapshot.templates.length }]
                    : []),
                  ...(canViewDeliveries || canRetry
                    ? [{ key: "DELIVERY", label: "Deliveries", count: snapshot.deliveries.length }]
                    : []),
                ].map((pill) => {
                  const active = type === pill.key;
                  return (
                    <Link
                      key={pill.key || "ALL"}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-emerald-900 bg-emerald-900 text-white"
                          : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                      href={typeHref(pill.key, q, channel, status, automation)}
                      style={active ? { backgroundColor: "#0C2E28", color: "#ffffff" } : undefined}
                    >
                      <span>{pill.label}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                          active ? "bg-white/20 text-white" : "bg-muted text-foreground"
                        }`}
                      >
                        {pill.count}
                      </span>
                    </Link>
                  );
                })}
              </div>

              {canAdd ? (
                <Link
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 !text-xs !font-semibold !text-white transition hover:opacity-95"
                  href="/admin/messages?view=add"
                  style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New message / campaign</span>
                </Link>
              ) : null}
            </div>

            <ManagementSearch
              action="/admin/messages"
              filterCount={4}
              hasActiveFilters={Boolean(type || channel || status || automation)}
              placeholder="Search template, campaign or delivery"
              query={q}
              resultLabel={`${templates.length + campaigns.length + deliveries.length} shown`}
            >
              <select
                aria-label="Filter communications by record type"
                className="management-filter-control"
                defaultValue={type}
                name="type"
              >
                <option value="">All records</option>
                <option value="TEMPLATE">Templates</option>
                <option value="CAMPAIGN">Campaigns</option>
                <option value="DELIVERY">Deliveries</option>
              </select>
              <select
                aria-label="Filter communications by channel"
                className="management-filter-control"
                defaultValue={channel}
                name="channel"
              >
                <option value="">All channels</option>
                <option value="EMAIL">Email</option>
                <option value="SMS">SMS</option>
                <option value="WHATSAPP">WhatsApp</option>
              </select>
              <select
                aria-label="Filter communications by status"
                className="management-filter-control"
                defaultValue={status}
                name="status"
              >
                <option value="">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="DRAFT">Draft</option>
                <option value="QUEUED">Queued</option>
                <option value="PROCESSING">Processing</option>
                <option value="SENT">Sent</option>
                <option value="DELIVERED">Delivered</option>
                <option value="FAILED">Failed</option>
                <option value="COMPLETED">Completed</option>
              </select>
              <select
                aria-label="Filter communications by automation"
                className="management-filter-control"
                defaultValue={automation}
                name="automation"
              >
                <option value="">All automations</option>
                {AUTOMATION_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {automationLabel(kind)}
                  </option>
                ))}
              </select>
            </ManagementSearch>
          </div>

          {/* Campaigns */}
          {type === "" || type === "CAMPAIGN" ? (
            <Card className="overflow-hidden border-border/80 shadow-xs">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/25 px-5 py-3.5">
                <div>
                  <CardTitle className="text-base font-semibold">Campaigns & broadcasts</CardTitle>
                  <CardDescription className="text-xs">
                    One-to-one messages and scheduled bulk Email, SMS, or WhatsApp announcements.
                  </CardDescription>
                </div>
                {canSend ? (
                  <Link
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-3 !text-xs !font-semibold text-foreground transition hover:bg-muted"
                    href="/admin/messages?view=add"
                  >
                    <Send className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Send message</span>
                  </Link>
                ) : null}
              </CardHeader>
              <CardContent className="p-0">
                {campaigns.length > 0 ? (
                  <div className="data-table-wrap">
                    <Table className="data-table min-w-[740px]">
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="px-5 py-2.5">Campaign</TableHead>
                          <TableHead className="px-4 py-2.5">Channel</TableHead>
                          <TableHead className="px-4 py-2.5">Audience</TableHead>
                          <TableHead className="px-4 py-2.5">Schedule</TableHead>
                          <TableHead className="px-4 py-2.5">Progress</TableHead>
                          <TableHead className="px-4 py-2.5">Status</TableHead>
                          <TableHead className="px-5 py-2.5 text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {campaigns.map((campaign) => {
                          const total = Math.max(campaign.recipientCount, 1);
                          const deliveredPct = Math.min(100, Math.round((campaign.deliveredCount / total) * 100));
                          return (
                            <TableRow key={campaign.id}>
                              <TableCell className="px-5 py-3">
                                <p className="font-semibold text-foreground">{campaign.name}</p>
                                <p className="text-xs text-muted-foreground">{campaign.code}</p>
                              </TableCell>
                              <TableCell className="px-4 py-3">
                                <span
                                  className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${channelBadgeClass(campaign.channel)}`}
                                >
                                  {campaign.channel}
                                </span>
                                <p className="mt-0.5 text-[11px] text-muted-foreground">{campaign.purpose}</p>
                              </TableCell>
                              <TableCell className="px-4 py-3 text-xs">
                                <p className="font-medium text-foreground">{campaign.audience}</p>
                                <p className="text-muted-foreground">{campaign.recipientCount} eligible</p>
                              </TableCell>
                              <TableCell className="px-4 py-3 text-xs text-muted-foreground">
                                {formatDhaka(campaign.scheduledAt)}
                              </TableCell>
                              <TableCell className="px-4 py-3">
                                <div className="w-36 space-y-1">
                                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                                    <div
                                      className="h-full rounded-full bg-emerald-600"
                                      style={{ width: `${deliveredPct}%` }}
                                    />
                                  </div>
                                  <p className="text-[11px] text-muted-foreground">
                                    {campaign.deliveredCount} delivered · {campaign.failedCount} failed
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell className="px-4 py-3">
                                <StatusBadge tone={tone(campaign.status)}>{campaign.status}</StatusBadge>
                              </TableCell>
                              <TableCell className="px-5 py-3 text-right">
                                {canCancel && (campaign.status === "QUEUED" || campaign.status === "PROCESSING") ? (
                                  <form action={`/api/admin/messages/campaigns/${campaign.id}/cancel`} method="post">
                                    <button
                                      className="inline-flex h-7 items-center rounded-md border border-rose-200 bg-rose-50 px-2.5 !text-xs !font-semibold !text-rose-800 transition hover:bg-rose-100"
                                      type="submit"
                                    >
                                      Cancel
                                    </button>
                                  </form>
                                ) : (
                                  <span className="text-xs text-muted-foreground">—</span>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      <Send className="h-4 w-4" />
                    </span>
                    <p className="text-sm font-semibold text-foreground">
                      {hasFilters ? "No campaign matches your current filters" : "No campaigns sent yet"}
                    </p>
                    <p className="max-w-md text-xs text-muted-foreground">
                      Send a single patient/member reminder or schedule an Email, SMS, or WhatsApp announcement in seconds.
                    </p>
                    {canSend ? (
                      <Link
                        className="mt-1 inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 !text-xs !font-semibold !text-white transition hover:opacity-95"
                        href="/admin/messages?view=add"
                        style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Send a message or campaign</span>
                      </Link>
                    ) : null}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}

          {/* Templates */}
          {(canViewTemplates || canManageTemplates) && (type === "" || type === "TEMPLATE") ? (
            <Card className="overflow-hidden border-border/80 shadow-xs">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/25 px-5 py-3.5">
                <div>
                  <CardTitle className="text-base font-semibold">Saved message templates</CardTitle>
                  <CardDescription className="text-xs">
                    Reusable Email, SMS, and WhatsApp templates for campaigns and automated workflows.
                  </CardDescription>
                </div>
                {canManageTemplates ? (
                  <Link
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-3 !text-xs !font-semibold text-foreground transition hover:bg-muted"
                    href="/admin/messages?view=add#template-creator"
                  >
                    <Plus className="h-3.5 w-3.5 text-emerald-700" />
                    <span>New template</span>
                  </Link>
                ) : null}
              </CardHeader>
              <CardContent className="p-0">
                {templates.length > 0 ? (
                  <div className="divide-y divide-border/50">
                    {templates.map((template) => (
                      <div className="p-4 hover:bg-muted/15" key={template.id}>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <code className="rounded bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">
                                {template.code}
                              </code>
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${channelBadgeClass(template.channel)}`}
                              >
                                {template.channel}
                              </span>
                              <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                {template.department ?? "SYSTEM"}
                              </span>
                              <StatusBadge tone={tone(template.status)}>{template.status}</StatusBadge>
                            </div>
                            <p className="text-sm font-semibold text-foreground">{template.name}</p>
                            <p className="line-clamp-2 text-xs text-muted-foreground">{template.body}</p>
                          </div>

                          {canManageTemplates ? (
                            <details className="w-full sm:w-auto">
                              <summary className="inline-flex h-8 cursor-pointer list-none items-center justify-center rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground transition hover:bg-muted">
                                Edit
                              </summary>
                              <form
                                action={`/api/admin/messages/templates/${template.id}`}
                                className="mt-3 w-full space-y-3 rounded-xl border border-border bg-background p-4 shadow-sm sm:min-w-[420px]"
                                method="post"
                              >
                                <label className="block space-y-1 text-xs">
                                  <span className="font-semibold text-muted-foreground">Name</span>
                                  <input
                                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                                    defaultValue={template.name}
                                    maxLength={120}
                                    name="name"
                                    required
                                  />
                                </label>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                  <label className="block space-y-1 text-xs">
                                    <span className="font-semibold text-muted-foreground">Channel</span>
                                    <select
                                      className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-sm"
                                      defaultValue={template.channel}
                                      name="channel"
                                    >
                                      <option value="EMAIL">Email</option>
                                      <option value="SMS">SMS</option>
                                      <option value="WHATSAPP">WhatsApp</option>
                                    </select>
                                  </label>
                                  <label className="block space-y-1 text-xs">
                                    <span className="font-semibold text-muted-foreground">Status</span>
                                    <select
                                      className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-sm"
                                      defaultValue={template.status}
                                      name="status"
                                    >
                                      <option value="DRAFT">Draft</option>
                                      <option value="ACTIVE">Active</option>
                                      <option value="ARCHIVED">Archived</option>
                                    </select>
                                  </label>
                                  <label className="block space-y-1 text-xs">
                                    <span className="font-semibold text-muted-foreground">Department</span>
                                    <select
                                      className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-sm"
                                      defaultValue={template.department ?? "SYSTEM"}
                                      name="department"
                                    >
                                      {DEPARTMENTS.map((dept) => (
                                        <option key={dept}>{dept}</option>
                                      ))}
                                    </select>
                                  </label>
                                </div>
                                <label className="block space-y-1 text-xs">
                                  <span className="font-semibold text-muted-foreground">Email subject</span>
                                  <input
                                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                                    defaultValue={template.subject ?? ""}
                                    maxLength={240}
                                    name="subject"
                                  />
                                </label>
                                <label className="block space-y-1 text-xs">
                                  <span className="font-semibold text-muted-foreground">Body</span>
                                  <textarea
                                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm leading-relaxed"
                                    defaultValue={template.body}
                                    maxLength={4000}
                                    name="body"
                                    required
                                    rows={4}
                                  />
                                </label>
                                <div className="flex justify-end">
                                  <button
                                    className="inline-flex h-8 items-center rounded-lg px-3.5 !text-xs !font-semibold !text-white transition hover:opacity-95"
                                    style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                                    type="submit"
                                  >
                                    Save template
                                  </button>
                                </div>
                              </form>
                            </details>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="px-6 py-8 text-center">
                    <p className="text-sm font-medium text-foreground">
                      {hasFilters ? "No template matches this search." : "No custom templates created yet."}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Built-in default wording is used automatically until you customize a template below.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}

          {/* Delivery Report */}
          {(canViewDeliveries || canRetry) && (type === "" || type === "DELIVERY") ? (
            <Card className="overflow-hidden border-border/80 shadow-xs">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/25 px-5 py-3.5">
                <div>
                  <CardTitle className="text-base font-semibold">Message delivery report</CardTitle>
                  <CardDescription className="text-xs">
                    Audit log of recent outbound Email, SMS, and WhatsApp deliveries with retry controls.
                  </CardDescription>
                </div>
                {canViewDeliveries ? (
                  <a
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 !text-xs !font-semibold text-foreground transition hover:bg-muted"
                    href="/api/admin/messages/reports/deliveries.csv"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export delivery report</span>
                  </a>
                ) : null}
              </CardHeader>
              <CardContent className="p-0">
                {deliveries.length > 0 ? (
                  <div className="data-table-wrap">
                    <Table className="data-table min-w-[740px]">
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="px-5 py-2.5">Recipient</TableHead>
                          <TableHead className="px-4 py-2.5">Channel</TableHead>
                          <TableHead className="px-4 py-2.5">Automation</TableHead>
                          <TableHead className="px-4 py-2.5">Status</TableHead>
                          <TableHead className="px-4 py-2.5">Attempts</TableHead>
                          <TableHead className="px-4 py-2.5">Provider</TableHead>
                          <TableHead className="px-5 py-2.5 text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {deliveries.map((delivery) => (
                          <TableRow key={delivery.id}>
                            <TableCell className="px-5 py-3">
                              <p className="font-semibold text-foreground">{delivery.user?.name ?? "Recipient"}</p>
                              <p className="text-xs text-muted-foreground">{maskedTarget(delivery.target)}</p>
                            </TableCell>
                            <TableCell className="px-4 py-3">
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${channelBadgeClass(delivery.channel)}`}
                              >
                                {delivery.channel}
                              </span>
                              <p className="mt-0.5 text-[11px] text-muted-foreground">{delivery.purpose}</p>
                            </TableCell>
                            <TableCell className="px-4 py-3 text-xs">
                              <p className="font-medium text-foreground">
                                {automationLabel(delivery.automationKind)}
                              </p>
                              {delivery.referenceType ? (
                                <p className="text-muted-foreground">{delivery.referenceType}</p>
                              ) : null}
                            </TableCell>
                            <TableCell className="px-4 py-3">
                              <StatusBadge tone={tone(delivery.status)}>{delivery.status}</StatusBadge>
                              {delivery.lastError ? (
                                <p className="mt-1 max-w-[220px] truncate text-[11px] text-rose-700">
                                  {delivery.lastError}
                                </p>
                              ) : null}
                            </TableCell>
                            <TableCell className="px-4 py-3 text-xs tabular-nums text-muted-foreground">
                              {delivery.attemptCount}/{delivery.maxAttempts}
                            </TableCell>
                            <TableCell className="px-4 py-3 text-xs text-muted-foreground">
                              {delivery.providerStatus ?? "—"}
                            </TableCell>
                            <TableCell className="px-5 py-3 text-right">
                              {delivery.status === "FAILED" && canRetry ? (
                                <form action={`/api/admin/messages/deliveries/${delivery.id}/retry`} method="post">
                                  <button
                                    className="inline-flex h-7 items-center rounded-md border border-emerald-200 bg-emerald-50 px-2.5 !text-xs !font-semibold !text-emerald-900 transition hover:bg-emerald-100"
                                    type="submit"
                                  >
                                    Retry
                                  </button>
                                </form>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="px-6 py-8 text-center text-xs text-muted-foreground">
                    No delivery logs match this filter yet. Once a campaign or OTP notification runs, delivery status appears here.
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}

          {/* Collapsible Analytics Drawer */}
          {canViewDeliveries || canRetry ? (
            <details
              className="group overflow-hidden rounded-xl border border-border/80 bg-card shadow-xs"
              open={snapshot.analytics.total > 0}
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 hover:bg-muted/25">
                <div className="flex items-center gap-2.5">
                  <BarChart3 className="h-4 w-4 text-emerald-700" />
                  <div>
                    <h2 className="text-sm font-semibold text-foreground">Advanced message analytics</h2>
                    <p className="text-xs text-muted-foreground">
                      Last 30 days breakdown by channel and automated workflow.
                    </p>
                  </div>
                </div>
                <ChevronDown className="h-4 w-4 text-muted-foreground transition group-open:rotate-180" />
              </summary>
              <div className="border-t border-border/60 p-5">
                {snapshot.analytics.channels.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="data-table-wrap">
                      <Table className="data-table text-xs">
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead className="px-3.5 py-2">Channel</TableHead>
                            <TableHead className="px-3 py-2 text-right">Total</TableHead>
                            <TableHead className="px-3 py-2 text-right">Delivered</TableHead>
                            <TableHead className="px-3 py-2 text-right">Failed</TableHead>
                            <TableHead className="px-3.5 py-2 text-right">Rate</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {snapshot.analytics.channels.map((item) => (
                            <TableRow key={item.channel}>
                              <TableCell className="px-3.5 py-2 font-semibold">{item.channel}</TableCell>
                              <TableCell className="px-3 py-2 text-right tabular-nums">{item.total}</TableCell>
                              <TableCell className="px-3 py-2 text-right tabular-nums">{item.delivered}</TableCell>
                              <TableCell className="px-3 py-2 text-right tabular-nums">{item.failed}</TableCell>
                              <TableCell className="px-3.5 py-2 text-right font-semibold tabular-nums">
                                {item.deliveryRate}%
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                    <div className="data-table-wrap">
                      <Table className="data-table text-xs">
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead className="px-3.5 py-2">Automation</TableHead>
                            <TableHead className="px-3 py-2 text-right">Total</TableHead>
                            <TableHead className="px-3 py-2 text-right">Delivered</TableHead>
                            <TableHead className="px-3 py-2 text-right">Failed</TableHead>
                            <TableHead className="px-3.5 py-2 text-right">Rate</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {snapshot.analytics.automations.map((item) => (
                            <TableRow key={item.automationKind}>
                              <TableCell className="px-3.5 py-2 font-semibold">
                                {automationLabel(item.automationKind)}
                              </TableCell>
                              <TableCell className="px-3 py-2 text-right tabular-nums">{item.total}</TableCell>
                              <TableCell className="px-3 py-2 text-right tabular-nums">{item.delivered}</TableCell>
                              <TableCell className="px-3 py-2 text-right tabular-nums">{item.failed}</TableCell>
                              <TableCell className="px-3.5 py-2 text-right font-semibold tabular-nums">
                                {item.deliveryRate}%
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No delivery analytics are available for the last 30 days yet.
                  </p>
                )}
              </div>
            </details>
          ) : null}

          {/* Collapsible Template Reference Guides with 1-Click Customize */}
          {canManageTemplates ? (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <details className="group overflow-hidden rounded-xl border border-border/80 bg-card shadow-xs">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 hover:bg-muted/25">
                  <div className="flex items-center gap-2.5">
                    <Smartphone className="h-4 w-4 text-violet-700" />
                    <div>
                      <h2 className="text-sm font-semibold text-foreground">SMS automation templates</h2>
                      <p className="text-xs text-muted-foreground">
                        7 workflow codes with safe built-in fallbacks. Click to customize wording.
                      </p>
                    </div>
                  </div>
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
                </summary>
                <div className="data-table-wrap border-0 border-t border-border/60 rounded-none shadow-none">
                  <Table className="data-table text-xs">
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="px-4 py-2">Automation</TableHead>
                        <TableHead className="px-3 py-2">Code</TableHead>
                        <TableHead className="px-3 py-2">Status</TableHead>
                        <TableHead className="px-4 py-2 text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {SMS_AUTOMATION_TEMPLATE_GUIDE.map((item) => {
                        const existingStatus = templateStatusByCode.get(item.code);
                        return (
                          <TableRow key={item.code}>
                            <TableCell className="px-4 py-2.5">
                              <p className="font-semibold text-foreground">{item.context}</p>
                              <p className="mt-0.5 text-[10px] text-muted-foreground">{item.variables}</p>
                            </TableCell>
                            <TableCell className="px-3 py-2.5">
                              <code className="rounded bg-muted px-1.5 py-0.5 text-[10px]">{item.code}</code>
                            </TableCell>
                            <TableCell className="px-3 py-2.5">
                              <StatusBadge tone={existingStatus === "ACTIVE" ? "success" : "neutral"}>
                                {existingStatus === "ACTIVE" ? "Active" : "Default"}
                              </StatusBadge>
                            </TableCell>
                            <TableCell className="px-4 py-2.5 text-right">
                              <Link
                                className="font-semibold text-emerald-800 hover:underline"
                                href={`/admin/messages?view=add&presetCode=${encodeURIComponent(item.code)}&presetChannel=SMS&presetName=${encodeURIComponent(item.context)}#template-creator`}
                              >
                                {existingStatus ? "Edit" : "Customize →"}
                              </Link>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </details>

              <details className="group overflow-hidden rounded-xl border border-border/80 bg-card shadow-xs">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 hover:bg-muted/25">
                  <div className="flex items-center gap-2.5">
                    <MessageCircle className="h-4 w-4 text-emerald-700" />
                    <div>
                      <h2 className="text-sm font-semibold text-foreground">WhatsApp quick templates</h2>
                      <p className="text-xs text-muted-foreground">
                        5 click-to-chat presets used across patients, orders, and prescriptions.
                      </p>
                    </div>
                  </div>
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
                </summary>
                <div className="data-table-wrap border-0 border-t border-border/60 rounded-none shadow-none">
                  <Table className="data-table text-xs">
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="px-4 py-2">Context</TableHead>
                        <TableHead className="px-3 py-2">Code</TableHead>
                        <TableHead className="px-3 py-2">Status</TableHead>
                        <TableHead className="px-4 py-2 text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {QUICK_WHATSAPP_TEMPLATE_GUIDE.map((item) => {
                        const existingStatus = templateStatusByCode.get(item.code);
                        return (
                          <TableRow key={item.code}>
                            <TableCell className="px-4 py-2.5">
                              <p className="font-semibold text-foreground">{item.context}</p>
                              <p className="mt-0.5 text-[10px] text-muted-foreground">{item.variables}</p>
                            </TableCell>
                            <TableCell className="px-3 py-2.5">
                              <code className="rounded bg-muted px-1.5 py-0.5 text-[10px]">{item.code}</code>
                            </TableCell>
                            <TableCell className="px-3 py-2.5">
                              <StatusBadge tone={existingStatus === "ACTIVE" ? "success" : "neutral"}>
                                {existingStatus === "ACTIVE" ? "Active" : "Built-in"}
                              </StatusBadge>
                            </TableCell>
                            <TableCell className="px-4 py-2.5 text-right">
                              <Link
                                className="font-semibold text-emerald-800 hover:underline"
                                href={`/admin/messages?view=add&presetCode=${encodeURIComponent(item.code)}&presetChannel=WHATSAPP&presetName=${encodeURIComponent(`WhatsApp ${item.context}`)}#template-creator`}
                              >
                                {existingStatus ? "Edit" : "Customize →"}
                              </Link>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </details>
            </div>
          ) : null}
        </>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {canSend ? (
            <Card className="border-border/80 shadow-xs">
              <CardHeader className="border-b border-border/60 bg-muted/25 px-5 py-4">
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <Send className="h-4 w-4 text-emerald-700" />
                  <span>Send message / campaign</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Send now or schedule a registered member, or broadcast to all eligible active users.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5">
                <CampaignComposerPresets />

                <form action="/api/admin/messages/send" className="space-y-4" method="post">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-muted-foreground">Campaign name</span>
                      <input
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                        id="campaign-name"
                        maxLength={140}
                        name="name"
                        placeholder="e.g. Friday Clinic Reminder"
                        required
                      />
                    </label>
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-muted-foreground">Channel</span>
                      <select
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                        defaultValue="EMAIL"
                        id="campaign-channel"
                        name="channel"
                      >
                        <option value="EMAIL">Email</option>
                        <option value="SMS">SMS</option>
                        <option value="WHATSAPP">WhatsApp</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-muted-foreground">Purpose</span>
                      <select
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                        defaultValue="SERVICE"
                        name="purpose"
                      >
                        <option value="SERVICE">Service / transactional</option>
                        <option value="MARKETING">Marketing (explicit opt-in only)</option>
                      </select>
                    </label>
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-muted-foreground">Department</span>
                      <select
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                        defaultValue="SYSTEM"
                        id="campaign-department"
                        name="department"
                      >
                        {DEPARTMENTS.map((dept) => (
                          <option key={dept}>{dept}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-muted-foreground">Audience</span>
                      <select
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                        defaultValue="USER"
                        name="audience"
                      >
                        <option value="USER">One active user</option>
                        <option value="ALL_ACTIVE">All eligible active users (bulk)</option>
                      </select>
                    </label>
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-muted-foreground">
                        Registered user email or phone
                      </span>
                      <input
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                        list="active-member-recipients"
                        maxLength={320}
                        name="recipient"
                        placeholder="Type name, email, or 01…"
                      />
                      <datalist id="active-member-recipients">
                        {recentMembers.map((member) => {
                          const target = member.email ?? member.phone;
                          if (!target) return null;
                          return (
                            <option
                              key={member.id}
                              label={`${member.name}${member.phone ? ` · ${member.phone}` : ""}`}
                              value={target}
                            />
                          );
                        })}
                      </datalist>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-muted-foreground">Active template</span>
                      <select
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                        defaultValue=""
                        name="templateId"
                      >
                        <option value="">No template — use message fields below</option>
                        {activeTemplates.map((template) => (
                          <option key={template.id} value={template.id}>
                            {template.code} · {template.channel}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-muted-foreground">Schedule (optional)</span>
                      <input
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                        name="scheduledAt" type="datetime-local"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-muted-foreground">Email subject</span>
                    <input
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                      id="campaign-subject"
                      maxLength={240}
                      name="subject"
                      placeholder="Required for Email campaigns"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-muted-foreground">Message body</span>
                    <textarea
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm leading-relaxed outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                      id="campaign-body"
                      maxLength={4000}
                      name="body"
                      placeholder="Write your message here. Variables: {{name}}, {{appUrl}}"
                      rows={5}
                    />
                  </label>

                  <div className="flex justify-end pt-1">
                    <button
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg px-4 !text-xs !font-semibold !text-white shadow-sm transition hover:opacity-95"
                      style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                      type="submit"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Queue campaign</span>
                    </button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {canManageTemplates ? (
            <Card className="border-border/80 shadow-xs" id="template-creator">
              <CardHeader className="border-b border-border/60 bg-muted/25 px-5 py-4">
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <Sparkles className="h-4 w-4 text-violet-700" />
                  <span>Add message template</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Create reusable Email, SMS, or WhatsApp copy. Use exact <code className="rounded bg-muted px-1">SMS_*</code> or{" "}
                  <code className="rounded bg-muted px-1">WA_*</code> codes to override workflow defaults.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5">
                {presetCode ? (
                  <div className="mb-4 rounded-xl border border-violet-200 bg-violet-50/70 px-3.5 py-2.5 text-xs text-violet-950">
                    Prefilled for workflow template <strong>{presetCode}</strong> ({presetChannel}). Complete the message body below and set status to Active.
                  </div>
                ) : null}

                <form action="/api/admin/messages/templates" className="space-y-4" method="post">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-muted-foreground">Template code</span>
                      <input
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm uppercase outline-none focus:border-emerald-700"
                        defaultValue={presetCode}
                        maxLength={80}
                        name="code"
                        placeholder="SMS_APPOINTMENT_REMINDER"
                        required
                      />
                    </label>
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-muted-foreground">Display name</span>
                      <input
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                        defaultValue={presetName}
                        maxLength={120}
                        name="name"
                        placeholder="Appointment Reminder"
                        required
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-muted-foreground">Channel</span>
                      <select
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                        defaultValue={presetChannel}
                        name="channel"
                      >
                        <option value="EMAIL">Email</option>
                        <option value="SMS">SMS</option>
                        <option value="WHATSAPP">WhatsApp</option>
                      </select>
                    </label>
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-muted-foreground">Status</span>
                      <select
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                        defaultValue={presetCode ? "ACTIVE" : "DRAFT"}
                        name="status"
                      >
                        <option value="DRAFT">Draft</option>
                        <option value="ACTIVE">Active</option>
                      </select>
                    </label>
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-muted-foreground">Department</span>
                      <select
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                        defaultValue={presetDepartment}
                        name="department"
                      >
                        {DEPARTMENTS.map((dept) => (
                          <option key={dept}>{dept}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-muted-foreground">Email subject</span>
                    <input
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                      maxLength={240}
                      name="subject"
                      placeholder="Required only for Email templates"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-muted-foreground">Body</span>
                    <textarea
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm leading-relaxed outline-none focus:border-emerald-700"
                      maxLength={4000}
                      name="body"
                      placeholder="Hello {{name}}, ..."
                      required
                      rows={5}
                    />
                  </label>

                  <div className="rounded-lg bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                    Common variables: <code>{"{{name}}"}</code>, <code>{"{{title}}"}</code>,{" "}
                    <code>{"{{message}}"}</code>, <code>{"{{appUrl}}"}</code>, <code>{"{{appointmentCode}}"}</code>,{" "}
                    <code>{"{{orderCode}}"}</code>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg px-4 !text-xs !font-semibold !text-white shadow-sm transition hover:opacity-95"
                      style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                      type="submit"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add template</span>
                    </button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}
        </div>
      )}
    </div>
  );
}
