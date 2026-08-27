import { ButtonLink, ManagementModeTabs, ManagementSearch, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

function tone(status: string): "success" | "warning" | "info" | "neutral" {
  if (status === "RESOLVED" || status === "CLOSED") return "success";
  if (status === "WAITING_ON_USER") return "warning";
  if (status === "IN_PROGRESS") return "info";
  return "neutral";
}

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string; q?: string; view?: string }> }) {
  const [session, preferences, query] = await Promise.all([requireAuthenticatedSession("/dashboard/support"), getUiPreferences(), searchParams]);
  const locale = preferences.locale;
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const tickets = mode === "data" ? await db.supportTicket.findMany({ where: { userId: session.user.id, ...(q ? { OR: [{ code: { contains: q, mode: "insensitive" } }, { subject: { contains: q, mode: "insensitive" } }] } : {}) }, include: { _count: { select: { messages: true } } }, orderBy: { lastMessageAt: "desc" }, take: 100 }) : [];

  return <div className="dashboard-page management-mode-stack">
    <PageHeader breadcrumbs={[{ label: locale === "bn" ? "ড্যাশবোর্ড" : "Dashboard", href: "/dashboard" }, { label: locale === "bn" ? "সহায়তা" : "Support" }]} eyebrow={locale === "bn" ? "সদস্য সহায়তা" : "Member support"} title={locale === "bn" ? "সহায়তা" : "Support"} />
    <ManagementModeTabs addLabel={locale === "bn" ? "টিকিট যোগ করুন" : "Add ticket"} baseHref="/dashboard/support" dataLabel={locale === "bn" ? "টিকিট" : "Tickets"} mode={mode} />
    {query.error ? <div className="form-alert error">{query.error}</div> : null}{query.success ? <div className="form-alert success">{query.success}</div> : null}
    {mode === "data" ? <SectionCard title={locale === "bn" ? "আমার টিকিট" : "Ticket data"}><ManagementSearch action="/dashboard/support" placeholder={locale === "bn" ? "কোড বা বিষয় খুঁজুন" : "Search code or subject"} query={q} resultLabel={`${tickets.length} shown`} /><div className="managed-record-list support-ticket-list">{tickets.map((ticket) => <article className="managed-record support-ticket-row" key={ticket.id}><div><strong>{ticket.subject}</strong><span>{ticket.code} · {ticket.category.replaceAll("_", " ")} · {ticket._count.messages} {locale === "bn" ? "বার্তা" : "messages"}</span></div><div className="support-ticket-row-actions"><StatusBadge tone={tone(ticket.status)}>{ticket.status.replaceAll("_", " ")}</StatusBadge><ButtonLink href={`/dashboard/support/${ticket.id}`} variant="secondary">{locale === "bn" ? "খুলুন" : "Open"}</ButtonLink></div></article>)}{!tickets.length ? <p className="muted-copy">{locale === "bn" ? "কোনো টিকিট পাওয়া যায়নি।" : "No ticket matches this search."}</p> : null}</div></SectionCard> : <SectionCard title={locale === "bn" ? "নতুন টিকিট" : "Open a ticket"}><form action="/api/dashboard/support" className="panel-form" method="post"><label><span>{locale === "bn" ? "বিষয়" : "Subject"}</span><input maxLength={180} name="subject" required /></label><div className="form-grid"><label><span>{locale === "bn" ? "বিভাগ" : "Category"}</span><select defaultValue="GENERAL" name="category"><option value="GENERAL">GENERAL</option><option value="ACCOUNT">ACCOUNT</option><option value="APPOINTMENT">APPOINTMENT</option><option value="ORDER">ORDER</option><option value="COURSE">COURSE</option><option value="PAYMENT">PAYMENT</option></select></label><label><span>{locale === "bn" ? "অগ্রাধিকার" : "Priority"}</span><select defaultValue="NORMAL" name="priority"><option value="LOW">LOW</option><option value="NORMAL">NORMAL</option><option value="HIGH">HIGH</option><option value="URGENT">URGENT</option></select></label></div><label><span>{locale === "bn" ? "বিস্তারিত" : "Message"}</span><textarea maxLength={4000} name="message" required rows={7} /></label><button className="ui-button ui-button-primary" type="submit">{locale === "bn" ? "টিকিট পাঠান" : "Submit ticket"}</button></form></SectionCard>}
  </div>;
}
