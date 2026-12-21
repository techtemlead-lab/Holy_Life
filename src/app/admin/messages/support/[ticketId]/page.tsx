import { notFound } from "next/navigation";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminSupportTicketPage({ params, searchParams }: { params: Promise<{ ticketId: string }>; searchParams: Promise<{ error?: string; success?: string }> }) {
  const [{ ticketId }, query, session] = await Promise.all([params, searchParams, requirePermission("system.messaging.campaign.view", "/admin/messages/support")]);
  const ticket = await db.supportTicket.findUnique({ where: { id: ticketId }, include: { user: { select: { name: true, email: true, phone: true } }, messages: { include: { author: { select: { name: true } } }, orderBy: { createdAt: "asc" } } } });
  if (!ticket) notFound();
  const canReply = hasPermission(session.user, "system.messaging.campaign.send") || session.user.isSuperAdmin;
  return <>
    <PageHeader actions={<ButtonLink href="/admin/messages/support" variant="quiet">Back to queue</ButtonLink>} breadcrumbs={[{label:"Admin",href:"/admin"},{label:"Support",href:"/admin/messages/support"},{label:ticket.code}]} description={`${ticket.user.name} · ${ticket.user.email ?? ticket.user.phone ?? "No contact"}`} eyebrow={`${ticket.priority} priority`} title={ticket.subject}/>
    {query.error?<div className="form-alert error">{query.error}</div>:null}{query.success?<div className="form-alert success">{query.success}</div>:null}
    <div className="admin-two-column admin-two-column-wide support-layout"><SectionCard title="Conversation" action={<StatusBadge tone={ticket.status==="RESOLVED"||ticket.status==="CLOSED"?"success":"info"}>{ticket.status.replaceAll("_"," ")}</StatusBadge>}><div className="flex flex-col gap-3">{ticket.messages.map((message)=><article className={`rounded-xl border p-4 text-sm ${message.isStaff?"border-border bg-secondary/50 text-foreground":"border-zinc-300 bg-card text-foreground dark:border-zinc-700"}`} key={message.id}><div className="mb-1.5 flex flex-wrap items-center justify-between gap-2"><strong className="font-semibold">{message.isStaff?message.author.name:ticket.user.name}</strong><span className="text-xs text-muted-foreground">{message.createdAt.toLocaleString("en-BD",{timeZone:"Asia/Dhaka"})}</span></div><p className="whitespace-pre-wrap leading-relaxed text-foreground/90">{message.body}</p></article>)}</div></SectionCard><div className="content-stack">{canReply?<SectionCard title="Staff reply"><form action={`/api/admin/messages/support/${ticket.id}/reply`} className="panel-form" method="post"><label><span>Reply</span><textarea maxLength={4000} name="message" required rows={6}/></label><button className="ui-button ui-button-primary" type="submit">Send reply</button></form></SectionCard>:null}{canReply?<SectionCard title="Ticket status"><form action={`/api/admin/messages/support/${ticket.id}/status`} className="panel-form" method="post"><label><span>Status</span><select defaultValue={ticket.status} name="status"><option value="OPEN">OPEN</option><option value="IN_PROGRESS">IN PROGRESS</option><option value="WAITING_ON_USER">WAITING ON USER</option><option value="RESOLVED">RESOLVED</option><option value="CLOSED">CLOSED</option></select></label><button className="ui-button ui-button-secondary" type="submit">Update status</button></form></SectionCard>:null}</div></div>
  </>;
}
