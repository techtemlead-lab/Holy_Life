import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Mail,
  MessageSquare,
  Phone,
  RotateCcw,
  Send,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { SupportReplyComposer } from "@/components/messaging/support-reply-composer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

function tone(status: string): "success" | "warning" | "info" | "neutral" {
  if (status === "RESOLVED" || status === "CLOSED") return "success";
  if (status === "WAITING_ON_USER") return "warning";
  if (status === "IN_PROGRESS") return "info";
  return "neutral";
}

function priorityBadgeClass(priority: string): string {
  if (priority === "URGENT") return "border-rose-300 bg-rose-50 text-rose-800";
  if (priority === "HIGH") return "border-amber-300 bg-amber-50 text-amber-900";
  if (priority === "LOW") return "border-zinc-200 bg-zinc-50 text-zinc-600";
  return "border-sky-200 bg-sky-50 text-sky-800";
}

function formatDhaka(date: Date): string {
  return date.toLocaleString("en-BD", {
    timeZone: "Asia/Dhaka",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function initialOf(name: string): string {
  const clean = name.trim();
  return clean ? clean[0].toUpperCase() : "M";
}

export default async function AdminSupportTicketPage({
  params,
  searchParams,
}: {
  params: Promise<{ ticketId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [{ ticketId }, query, session] = await Promise.all([
    params,
    searchParams,
    requirePermission("system.messaging.campaign.view", "/admin/messages/support"),
  ]);

  const ticket = await db.supportTicket.findUnique({
    where: { id: ticketId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          patientProfile: { select: { id: true, patientCode: true } },
        },
      },
      messages: {
        include: { author: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!ticket) notFound();

  const canReply =
    hasPermission(session.user, "system.messaging.campaign.send") || session.user.isSuperAdmin;
  const isResolvedOrClosed = ticket.status === "RESOLVED" || ticket.status === "CLOSED";

  return (
    <div className="admin-page space-y-5">
      <PageHeader
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canReply && !isResolvedOrClosed ? (
              <form action={`/api/admin/messages/support/${ticket.id}/status`} method="post">
                <input name="status" type="hidden" value="RESOLVED" />
                <button
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 !text-xs !font-semibold !text-emerald-900 transition hover:bg-emerald-100"
                  type="submit"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Mark resolved</span>
                </button>
              </form>
            ) : null}
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 !text-xs !font-semibold text-foreground transition hover:bg-muted"
              href="/admin/messages/support"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to queue</span>
            </Link>
          </div>
        }
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Support", href: "/admin/messages/support" },
          { label: ticket.code },
        ]}
        description={`${ticket.user.name} · ${ticket.user.phone ?? ticket.user.email ?? "No contact on file"}`}
        eyebrow={`${ticket.priority} priority · ${ticket.category}`}
        title={ticket.subject}
      />

      {query.error ? (
        <div className="notice-box notice-danger">
          <strong>Action required</strong>
          <p>{query.error}</p>
        </div>
      ) : null}
      {query.success ? (
        <div className="notice-box notice-success">
          <strong>Success</strong>
          <p>{query.success}</p>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Conversation & Reply Column */}
        <div className="min-w-0 space-y-5">
          <Card className="overflow-hidden border-border/80 shadow-xs">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/25 px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <MessageSquare className="h-4 w-4 text-emerald-700" />
                <CardTitle className="text-base font-semibold">Conversation</CardTitle>
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                  {ticket.messages.length} message{ticket.messages.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${priorityBadgeClass(ticket.priority)}`}
                >
                  {ticket.priority}
                </span>
                <StatusBadge tone={tone(ticket.status)}>
                  {ticket.status.replaceAll("_", " ")}
                </StatusBadge>
              </div>
            </CardHeader>

            <CardContent className="bg-[#f8f6f1] p-5">
              <div className="space-y-4">
                {ticket.messages.map((message) => {
                  const isStaff = message.isStaff;
                  return (
                    <div
                      className={`flex gap-3 ${isStaff ? "flex-row-reverse" : "flex-row"}`}
                      key={message.id}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          isStaff
                            ? "bg-emerald-900 text-white"
                            : "border border-border bg-white text-emerald-950"
                        }`}
                      >
                        {isStaff ? (
                          <ShieldCheck className="h-4 w-4" />
                        ) : (
                          initialOf(ticket.user.name)
                        )}
                      </span>

                      <div
                        className={`min-w-0 max-w-[82%] space-y-1 ${isStaff ? "items-end text-right" : "items-start text-left"}`}
                      >
                        <div
                          className={`flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground ${
                            isStaff ? "justify-end" : "justify-start"
                          }`}
                        >
                          <strong className="font-semibold text-foreground">
                            {isStaff ? `${message.author.name} (Staff)` : ticket.user.name}
                          </strong>
                          <span>{formatDhaka(message.createdAt)}</span>
                        </div>
                        <article
                          className={`break-words rounded-2xl px-4 py-3 text-left text-sm leading-relaxed shadow-xs [overflow-wrap:anywhere] ${
                            isStaff
                              ? "rounded-tr-sm text-white"
                              : "rounded-tl-sm border border-border/80 bg-white text-foreground"
                          }`}
                          style={isStaff ? { backgroundColor: "#0C2E28", color: "#ffffff" } : undefined}
                        >
                          <p className="whitespace-pre-wrap">{message.body}</p>
                        </article>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Reply Composer or Closed Ticket Notice */}
          {canReply ? (
            ticket.status === "CLOSED" ? (
              <Card className="border-amber-200 bg-amber-50/50 shadow-xs">
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                  <div>
                    <p className="text-sm font-semibold text-amber-950">This ticket is closed</p>
                    <p className="text-xs text-amber-900/80">
                      Reopen the ticket to send a new reply to {ticket.user.name}.
                    </p>
                  </div>
                  <form action={`/api/admin/messages/support/${ticket.id}/status`} method="post">
                    <input name="status" type="hidden" value="OPEN" />
                    <button
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg px-4 !text-xs !font-semibold !text-white transition hover:opacity-95"
                      style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                      type="submit"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reopen ticket</span>
                    </button>
                  </form>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-border/80 shadow-xs">
                <CardHeader className="border-b border-border/60 bg-muted/25 px-5 py-3.5">
                  <CardTitle className="text-base font-semibold">Reply to {ticket.user.name}</CardTitle>
                  <CardDescription className="text-xs">
                    Use a quick reply chip or write a custom update.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-5">
                  <SupportReplyComposer ticketId={ticket.id} />
                </CardContent>
              </Card>
            )
          ) : null}
        </div>

        {/* Sticky Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          {/* Member Card */}
          <Card className="border-border/80 shadow-xs">
            <CardHeader className="border-b border-border/60 bg-muted/25 px-4 py-3">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <UserRound className="h-4 w-4 text-emerald-700" />
                <span>Member details</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-900">
                  {initialOf(ticket.user.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{ticket.user.name}</p>
                  {ticket.user.patientProfile ? (
                    <p className="text-xs text-muted-foreground">
                      Patient ID: {ticket.user.patientProfile.patientCode}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">Registered member</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate text-foreground">{ticket.user.phone ?? "No phone"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate text-foreground">{ticket.user.email ?? "No email"}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                {ticket.user.patientProfile ? (
                  <Link
                    className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100"
                    href={`/admin/healthcare/patients/${ticket.user.patientProfile.id}`}
                  >
                    <span>Open patient chart</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                ) : null}
                <Link
                  className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground transition hover:bg-muted"
                  href="/admin/messages?view=add"
                >
                  <Send className="h-3 w-3" />
                  <span>Send SMS / Email</span>
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Status & Priority Card */}
          {canReply ? (
            <Card className="border-border/80 shadow-xs">
              <CardHeader className="border-b border-border/60 bg-muted/25 px-4 py-3">
                <CardTitle className="text-sm font-semibold">Manage status & priority</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 p-4">
                <form
                  action={`/api/admin/messages/support/${ticket.id}/status`}
                  className="space-y-3"
                  method="post"
                >
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-muted-foreground">Status</span>
                    <select
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                      defaultValue={ticket.status}
                      name="status"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="IN_PROGRESS">IN PROGRESS</option>
                      <option value="WAITING_ON_USER">WAITING ON USER</option>
                      <option value="RESOLVED">RESOLVED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-muted-foreground">Priority</span>
                    <select
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-emerald-700"
                      defaultValue={ticket.priority}
                      name="priority"
                    >
                      <option value="LOW">LOW</option>
                      <option value="NORMAL">NORMAL</option>
                      <option value="HIGH">HIGH</option>
                      <option value="URGENT">URGENT</option>
                    </select>
                  </label>

                  <button
                    className="inline-flex h-9 w-full items-center justify-center rounded-lg px-4 !text-xs !font-semibold !text-white transition hover:opacity-95"
                    style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                    type="submit"
                  >
                    Update ticket
                  </button>
                </form>

                {isResolvedOrClosed ? (
                  <form action={`/api/admin/messages/support/${ticket.id}/status`} method="post">
                    <input name="status" type="hidden" value="OPEN" />
                    <button
                      className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 !text-xs !font-semibold text-foreground transition hover:bg-muted"
                      type="submit"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reopen ticket</span>
                    </button>
                  </form>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          {/* Ticket Timeline Card */}
          <Card className="border-border/80 shadow-xs">
            <CardHeader className="border-b border-border/60 bg-muted/25 px-4 py-3">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <CalendarClock className="h-4 w-4 text-muted-foreground" />
                <span>Ticket summary</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Code</span>
                <code className="rounded bg-muted px-1.5 py-0.5 font-semibold text-foreground">
                  {ticket.code}
                </code>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Category</span>
                <span className="font-semibold text-foreground">{ticket.category}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Created</span>
                <span className="text-foreground">{formatDhaka(ticket.createdAt)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Last activity</span>
                <span className="text-foreground">{formatDhaka(ticket.lastMessageAt)}</span>
              </div>
              {ticket.resolvedAt ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Resolved</span>
                  <span className="font-semibold text-emerald-800">
                    {formatDhaka(ticket.resolvedAt)}
                  </span>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
