import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Headset,
  MessageCircle,
  MessageSquare,
  Plus,
  Search,
} from "lucide-react";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Prisma, SupportTicketPriority, SupportTicketStatus } from "@/generated/prisma/client";
import { PageHeader, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const STATUSES = ["OPEN", "IN_PROGRESS", "WAITING_ON_USER", "RESOLVED", "CLOSED"] as const;
const PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;
const CATEGORIES = ["GENERAL", "ACCOUNT", "APPOINTMENT", "ORDER", "COURSE", "PAYMENT"] as const;

function tone(status: SupportTicketStatus): "success" | "warning" | "info" | "neutral" {
  if (status === "RESOLVED" || status === "CLOSED") return "success";
  if (status === "WAITING_ON_USER") return "warning";
  if (status === "IN_PROGRESS") return "info";
  return "neutral";
}

function priorityBadgeClass(priority: SupportTicketPriority): string {
  if (priority === "URGENT") return "border-rose-300 bg-rose-50 text-rose-800";
  if (priority === "HIGH") return "border-amber-300 bg-amber-50 text-amber-900";
  if (priority === "LOW") return "border-zinc-200 bg-zinc-50 text-zinc-600";
  return "border-sky-200 bg-sky-50 text-sky-800";
}

function statusTabHref(
  nextStatus: string,
  q: string,
  priority: string | undefined,
  category: string | undefined,
): string {
  const params = new URLSearchParams();
  if (nextStatus) params.set("status", nextStatus);
  if (q) params.set("q", q);
  if (priority) params.set("priority", priority);
  if (category) params.set("category", category);
  const qs = params.toString();
  return qs ? `/admin/messages/support?${qs}` : "/admin/messages/support";
}

function formatDhaka(date: Date): string {
  return date.toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function AdminSupportPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    priority?: string;
    category?: string;
    error?: string;
    success?: string;
  }>;
}) {
  const session = await requirePermission("system.messaging.campaign.view", "/admin/messages/support");
  const canManage =
    hasPermission(session.user, "system.messaging.campaign.send") || session.user.isSuperAdmin;

  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 120);
  const status = STATUSES.includes(params.status as (typeof STATUSES)[number])
    ? (params.status as SupportTicketStatus)
    : undefined;
  const priority = PRIORITIES.includes(params.priority as (typeof PRIORITIES)[number])
    ? (params.priority as SupportTicketPriority)
    : undefined;
  const rawCategory = params.category ?? "";
  const category = CATEGORIES.includes(rawCategory as (typeof CATEGORIES)[number])
    ? rawCategory
    : undefined;

  const where: Prisma.SupportTicketWhereInput = {
    ...(status ? { status } : {}),
    ...(priority ? { priority } : {}),
    ...(category ? { category } : {}),
    ...(q
      ? {
          OR: [
            { code: { contains: q, mode: "insensitive" } },
            { subject: { contains: q, mode: "insensitive" } },
            { user: { name: { contains: q, mode: "insensitive" } } },
            { user: { email: { contains: q, mode: "insensitive" } } },
            { user: { phone: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [
    tickets,
    openCount,
    inProgressCount,
    waitingCount,
    resolvedCount,
    closedCount,
    urgentCount,
    openLiveChats,
    members,
  ] = await Promise.all([
    db.supportTicket.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        _count: { select: { messages: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { body: true, isStaff: true, createdAt: true },
        },
      },
      orderBy: [{ priority: "desc" }, { lastMessageAt: "desc" }],
      take: 150,
    }),
    db.supportTicket.count({ where: { status: "OPEN" } }),
    db.supportTicket.count({ where: { status: "IN_PROGRESS" } }),
    db.supportTicket.count({ where: { status: "WAITING_ON_USER" } }),
    db.supportTicket.count({ where: { status: "RESOLVED" } }),
    db.supportTicket.count({ where: { status: "CLOSED" } }),
    db.supportTicket.count({
      where: { priority: "URGENT", status: { notIn: ["RESOLVED", "CLOSED"] } },
    }),
    db.liveChatThread.count({ where: { status: { in: ["OPEN", "ASSIGNED"] } } }),
    canManage
      ? db.user.findMany({
          where: { status: "ACTIVE", isSuperAdmin: false },
          select: { id: true, name: true, email: true, phone: true },
          orderBy: { createdAt: "desc" },
          take: 80,
        })
      : Promise.resolve([]),
  ]);

  const needsReply = openCount + inProgressCount;
  const totalTickets = openCount + inProgressCount + waitingCount + resolvedCount + closedCount;
  const hasActiveFilters = Boolean(status || priority || category || q);

  return (
    <div className="admin-page space-y-5">
      <PageHeader
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 !text-xs !font-semibold text-foreground transition hover:bg-muted"
              href="/admin/messages/live-chat"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
              <span>Live chat</span>
              {openLiveChats > 0 ? (
                <span className="rounded-full bg-emerald-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {openLiveChats}
                </span>
              ) : null}
            </Link>
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 !text-xs !font-semibold text-foreground transition hover:bg-muted"
              href="/admin/messages"
            >
              <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Communications</span>
            </Link>
          </div>
        }
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Communications", href: "/admin/messages" },
          { label: "Support" },
        ]}
        description="Track member inquiries, see the latest reply at a glance, escalate urgent issues, and resolve tickets in one click."
        eyebrow="Helpdesk queue"
        title="Support tickets"
      />

      {params.error ? (
        <div className="notice-box notice-danger">
          <strong>Action required</strong>
          <p>{params.error}</p>
        </div>
      ) : null}
      {params.success ? (
        <div className="notice-box notice-success">
          <strong>Success</strong>
          <p>{params.success}</p>
        </div>
      ) : null}

      {/* Clickable KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link className="block" href="/admin/messages/support?status=OPEN">
          <Card className="h-full border-border/80 transition hover:border-emerald-300 hover:shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Needs reply</span>
                <Headset className="h-3.5 w-3.5 text-amber-600" />
              </div>
              <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-foreground">
                {needsReply}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {openCount} open · {inProgressCount} in progress
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link className="block" href="/admin/messages/support?status=WAITING_ON_USER">
          <Card className="h-full border-border/80 transition hover:border-emerald-300 hover:shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Waiting on member</span>
                <Clock className="h-3.5 w-3.5 text-sky-600" />
              </div>
              <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-foreground">
                {waitingCount}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">Staff replied, awaiting answer</p>
            </CardContent>
          </Card>
        </Link>

        <Link className="block" href="/admin/messages/support?priority=URGENT">
          <Card
            className={`h-full transition hover:shadow-sm ${
              urgentCount > 0
                ? "border-rose-200 bg-rose-50/40 hover:border-rose-300"
                : "border-border/80 hover:border-emerald-300"
            }`}
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Urgent cases</span>
                <AlertCircle
                  className={`h-3.5 w-3.5 ${urgentCount > 0 ? "text-rose-600" : "text-muted-foreground"}`}
                />
              </div>
              <p
                className={`mt-1.5 text-2xl font-bold tracking-tight tabular-nums ${
                  urgentCount > 0 ? "text-rose-700" : "text-foreground"
                }`}
              >
                {urgentCount}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">Active urgent priority</p>
            </CardContent>
          </Card>
        </Link>

        <Link className="block" href="/admin/messages/support?status=RESOLVED">
          <Card className="h-full border-border/80 transition hover:border-emerald-300 hover:shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Resolved & closed</span>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
              </div>
              <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-foreground">
                {resolvedCount + closedCount}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {resolvedCount} resolved · {closedCount} closed
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Collapsible Staff Create Support Ticket Drawer */}
      {canManage ? (
        <details className="group overflow-hidden rounded-xl border border-emerald-200/80 bg-emerald-50/40 shadow-xs">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 hover:bg-emerald-50/70">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-800 text-white">
                <Plus className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-emerald-950">Create support ticket for member</p>
                <p className="text-xs text-emerald-900/75">
                  Log a phone call, walk-in request, or WhatsApp issue directly into the tracked helpdesk queue.
                </p>
              </div>
            </div>
            <span className="rounded-full border border-emerald-300 bg-white px-3 py-1 text-xs font-semibold text-emerald-900">
              + New ticket
            </span>
          </summary>

          <form
            action="/api/admin/messages/support"
            className="space-y-4 border-t border-emerald-200/70 bg-card p-5"
            method="post"
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-muted-foreground">Member</span>
                <select
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                  name="memberId"
                  required
                >
                  <option value="">Select active member…</option>
                  {members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name} ({member.phone ?? member.email ?? "No contact"})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-muted-foreground">Subject</span>
                <input
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                  maxLength={180}
                  name="subject"
                  placeholder="Short summary of the member's issue"
                  required
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-muted-foreground">Category</span>
                <select
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                  defaultValue="GENERAL"
                  name="category"
                >
                  {CATEGORIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-muted-foreground">Priority</span>
                <select
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                  defaultValue="NORMAL"
                  name="priority"
                >
                  {PRIORITIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-muted-foreground">Initial message / summary</span>
              <textarea
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm leading-relaxed outline-none focus:border-emerald-700"
                maxLength={4000}
                name="message"
                placeholder="Describe what the member reported and any immediate action taken. They will be notified in their dashboard."
                required
                rows={3}
              />
            </label>

            <div className="flex justify-end">
              <button
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-4 !text-xs !font-semibold !text-white shadow-sm transition hover:opacity-95"
                style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                type="submit"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create ticket</span>
              </button>
            </div>
          </form>
        </details>
      ) : null}

      {/* Quick Status Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { key: "", label: "All", count: totalTickets },
          { key: "OPEN", label: "Open", count: openCount },
          { key: "IN_PROGRESS", label: "In progress", count: inProgressCount },
          { key: "WAITING_ON_USER", label: "Waiting on user", count: waitingCount },
          { key: "RESOLVED", label: "Resolved", count: resolvedCount },
          { key: "CLOSED", label: "Closed", count: closedCount },
        ].map((tab) => {
          const active = (status ?? "") === tab.key;
          return (
            <Link
              key={tab.key || "ALL"}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-emerald-900 bg-emerald-900 text-white"
                  : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
              href={statusTabHref(tab.key, q, priority, category)}
              style={active ? { backgroundColor: "#0C2E28", color: "#ffffff" } : undefined}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  active ? "bg-white/20 text-white" : "bg-muted text-foreground"
                }`}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Auto-Filter Bar (no manual submit button per V11.40 contract) */}
      <Card className="border-border/80 shadow-xs">
        <CardContent className="p-3.5">
          <AutoFilterForm className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm outline-none transition placeholder:text-muted-foreground focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                defaultValue={q}
                name="q"
                placeholder="Search ticket code, subject, member name, email or phone"
              />
            </div>

            <select
              aria-label="Filter support tickets by status"
              className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-emerald-700"
              defaultValue={status ?? ""}
              name="status"
            >
              <option value="">All statuses</option>
              {STATUSES.map((item) => (
                <option key={item} value={item}>
                  {item.replaceAll("_", " ")}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter support tickets by priority"
              className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-emerald-700"
              defaultValue={priority ?? ""}
              name="priority"
            >
              <option value="">All priorities</option>
              {PRIORITIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter support tickets by category"
              className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-emerald-700"
              defaultValue={category ?? ""}
              name="category"
            >
              <option value="">All categories</option>
              {CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            {hasActiveFilters ? (
              <Link
                className="inline-flex h-9 items-center rounded-lg border border-border bg-background px-3 text-xs font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground"
                href="/admin/messages/support"
              >
                Reset
              </Link>
            ) : null}
          </AutoFilterForm>
        </CardContent>
      </Card>

      {/* Rich Helpdesk Queue */}
      <Card className="overflow-hidden border-border/80 shadow-xs">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/25 px-5 py-3.5">
          <div>
            <CardTitle className="text-base font-semibold">Ticket queue</CardTitle>
            <CardDescription className="text-xs">
              Showing {tickets.length} ticket{tickets.length === 1 ? "" : "s"} sorted by priority and latest activity.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {tickets.length > 0 ? (
            <div className="divide-y divide-border/60">
              {tickets.map((ticket) => {
                const latest = ticket.messages[0];
                const isClosedLike = ticket.status === "RESOLVED" || ticket.status === "CLOSED";
                const borderAccent =
                  ticket.priority === "URGENT"
                    ? "border-l-4 border-l-rose-500"
                    : ticket.priority === "HIGH"
                      ? "border-l-4 border-l-amber-500"
                      : "border-l-4 border-l-transparent";

                return (
                  <div
                    className={`flex flex-col gap-3 p-4 transition hover:bg-muted/20 lg:flex-row lg:items-center lg:justify-between ${borderAccent}`}
                    key={ticket.id}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${priorityBadgeClass(ticket.priority)}`}
                        >
                          {ticket.priority}
                        </span>
                        <code className="rounded bg-muted px-2 py-0.5 text-[11px] font-semibold text-foreground">
                          {ticket.code}
                        </code>
                        <span className="rounded-full bg-muted/80 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {ticket.category}
                        </span>
                        <StatusBadge tone={tone(ticket.status)}>
                          {ticket.status.replaceAll("_", " ")}
                        </StatusBadge>
                        <span className="text-[11px] text-muted-foreground">
                          {formatDhaka(ticket.lastMessageAt)}
                        </span>
                      </div>

                      <Link
                        className="block text-sm font-semibold text-foreground hover:text-emerald-800 hover:underline"
                        href={`/admin/messages/support/${ticket.id}`}
                      >
                        {ticket.subject}
                      </Link>

                      {latest ? (
                        <p className="line-clamp-1 text-xs text-muted-foreground">
                          <strong className="font-semibold text-foreground/80">
                            {latest.isStaff ? "Staff: " : "Member: "}
                          </strong>
                          {latest.body}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">{ticket.user.name}</span>
                        <span>{ticket.user.phone ?? ticket.user.email ?? "No contact"}</span>
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="h-3 w-3" />
                          {ticket._count.messages} message{ticket._count.messages === 1 ? "" : "s"}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {canManage && !isClosedLike ? (
                        <form action={`/api/admin/messages/support/${ticket.id}/status`} method="post">
                          <input name="status" type="hidden" value="RESOLVED" />
                          <input name="returnTo" type="hidden" value="/admin/messages/support" />
                          <button
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 !text-xs !font-semibold !text-emerald-900 transition hover:bg-emerald-100"
                            type="submit"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Resolve</span>
                          </button>
                        </form>
                      ) : null}
                      <Link
                        className="inline-flex h-8 items-center gap-1 rounded-lg px-3.5 !text-xs !font-semibold !text-white transition hover:opacity-95"
                        href={`/admin/messages/support/${ticket.id}`}
                        style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                      >
                        <span>Open</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Headset className="h-5 w-5" />
              </span>
              <p className="text-sm font-semibold text-foreground">
                {hasActiveFilters
                  ? "No support ticket matches the current filters."
                  : "Support queue is completely clear"}
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                When members submit tickets from their dashboard they appear here immediately. You can also log a ticket above or check real-time inquiries in Live Chat.
              </p>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                {hasActiveFilters ? (
                  <Link
                    className="inline-flex h-8 items-center rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted"
                    href="/admin/messages/support"
                  >
                    Clear filters
                  </Link>
                ) : null}
                <Link
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                  href="/admin/messages/live-chat"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>Open Live Chat</span>
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
