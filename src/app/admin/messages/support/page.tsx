import Link from "next/link";
import type { Prisma, SupportTicketCategory, SupportTicketPriority, SupportTicketStatus } from "@/generated/prisma/client";
import { ButtonLink, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const STATUSES = ["OPEN", "IN_PROGRESS", "WAITING_ON_USER", "RESOLVED", "CLOSED"] as const;
const PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;

function tone(status: SupportTicketStatus): "success" | "warning" | "info" | "neutral" {
  if (status === "RESOLVED" || status === "CLOSED") return "success";
  if (status === "WAITING_ON_USER") return "warning";
  if (status === "IN_PROGRESS") return "info";
  return "neutral";
}

export default async function AdminSupportPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; priority?: string; category?: string; error?: string; success?: string }> }) {
  await requirePermission("system.messaging.campaign.view", "/admin/messages/support");
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 120);
  const status = STATUSES.includes(params.status as (typeof STATUSES)[number]) ? params.status as SupportTicketStatus : undefined;
  const priority = PRIORITIES.includes(params.priority as (typeof PRIORITIES)[number]) ? params.priority as SupportTicketPriority : undefined;
  const category = ["GENERAL", "ACCOUNT", "APPOINTMENT", "ORDER", "COURSE", "PAYMENT"].includes(params.category ?? "") ? params.category as SupportTicketCategory : undefined;
  const where: Prisma.SupportTicketWhereInput = {
    ...(status ? { status } : {}),
    ...(priority ? { priority } : {}),
    ...(category ? { category } : {}),
    ...(q ? { OR: [{ code: { contains: q, mode: "insensitive" } }, { subject: { contains: q, mode: "insensitive" } }, { user: { name: { contains: q, mode: "insensitive" } } }, { user: { email: { contains: q, mode: "insensitive" } } }, { user: { phone: { contains: q, mode: "insensitive" } } }] } : {}),
  };
  const [tickets, open, waiting, urgent] = await Promise.all([
    db.supportTicket.findMany({ where, include: { user: { select: { name: true, email: true, phone: true } }, _count: { select: { messages: true } } }, orderBy: [{ priority: "desc" }, { lastMessageAt: "desc" }], take: 150 }),
    db.supportTicket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    db.supportTicket.count({ where: { status: "WAITING_ON_USER" } }),
    db.supportTicket.count({ where: { priority: "URGENT", status: { notIn: ["RESOLVED", "CLOSED"] } } }),
  ]);

  return <>
    <PageHeader breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Communications", href: "/admin/messages" }, { label: "Support" }]} description="Handle member support tickets without relying on an external helpdesk." eyebrow="Local support" title="Support tickets" />
    {params.error ? <div className="form-alert error">{params.error}</div> : null}{params.success ? <div className="form-alert success">{params.success}</div> : null}
    <section className="metric-grid metric-grid-four"><MetricCard helper="Needs staff action" icon="message" label="Open" tone="warning" value={String(open)} /><MetricCard helper="Member reply required" icon="activity" label="Waiting" value={String(waiting)} /><MetricCard helper="Open urgent cases" icon="bell" label="Urgent" tone="health" value={String(urgent)} /><MetricCard helper="Current filter" icon="search" label="Listed" value={String(tickets.length)} /></section>
    <section className="filter-panel"><form className="filter-inline-form management-filter-inline" method="get"><div className="filter-search-field"><span>⌕</span><input defaultValue={q} name="q" placeholder="Code, subject, member" /></div><select defaultValue={status ?? ""} name="status"><option value="">All statuses</option>{STATUSES.map((item)=><option key={item} value={item}>{item.replaceAll("_"," ")}</option>)}</select><select defaultValue={priority ?? ""} name="priority"><option value="">All priorities</option>{PRIORITIES.map((item)=><option key={item} value={item}>{item}</option>)}</select><select defaultValue={category ?? ""} name="category"><option value="">All categories</option><option value="GENERAL">GENERAL</option><option value="ACCOUNT">ACCOUNT</option><option value="APPOINTMENT">APPOINTMENT</option><option value="ORDER">ORDER</option><option value="COURSE">COURSE</option><option value="PAYMENT">PAYMENT</option></select><button className="ui-button ui-button-secondary" type="submit">Filter</button><Link className="ui-button ui-button-quiet" href="/admin/messages/support">Reset</Link></form></section>
    <SectionCard title="Ticket queue"><div className="data-table-wrap"><table className="data-table"><thead><tr><th>Ticket</th><th>Member</th><th>Priority</th><th>Messages</th><th>Status</th><th>Action</th></tr></thead><tbody>{tickets.map((ticket)=><tr key={ticket.id}><td><strong>{ticket.subject}</strong><span>{ticket.code} · {ticket.category}</span></td><td><strong>{ticket.user.name}</strong><span>{ticket.user.email ?? ticket.user.phone ?? "—"}</span></td><td>{ticket.priority}</td><td>{ticket._count.messages}</td><td><StatusBadge tone={tone(ticket.status)}>{ticket.status.replaceAll("_"," ")}</StatusBadge></td><td><ButtonLink href={`/admin/messages/support/${ticket.id}`} variant="secondary">Open</ButtonLink></td></tr>)}{tickets.length===0?<tr><td colSpan={6}>No support ticket matches the current filters.</td></tr>:null}</tbody></table></div></SectionCard>
  </>;
}
