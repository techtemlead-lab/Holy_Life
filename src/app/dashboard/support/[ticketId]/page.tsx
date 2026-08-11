import { notFound } from "next/navigation";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function SupportTicketPage({ params, searchParams }: { params: Promise<{ ticketId: string }>; searchParams: Promise<{ error?: string; success?: string }> }) {
  const [{ ticketId }, query, session, preferences] = await Promise.all([params, searchParams, requireAuthenticatedSession("/dashboard/support"), getUiPreferences()]);
  const locale = preferences.locale;
  const ticket = await db.supportTicket.findFirst({
    where: { id: ticketId, userId: session.user.id },
    include: { messages: { include: { author: { select: { name: true } } }, orderBy: { createdAt: "asc" } } },
  });
  if (!ticket) notFound();
  const closed = ticket.status === "CLOSED";

  return (
    <>
      <PageHeader actions={<ButtonLink href="/dashboard/support" variant="quiet">{locale === "bn" ? "সব টিকিট" : "All tickets"}</ButtonLink>} breadcrumbs={[{ label: locale === "bn" ? "ড্যাশবোর্ড" : "Dashboard", href: "/dashboard" }, { label: locale === "bn" ? "সহায়তা" : "Support", href: "/dashboard/support" }, { label: ticket.code }]} description={`${ticket.category.replaceAll("_", " ")} · ${ticket.priority}`} eyebrow={ticket.code} title={ticket.subject} />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}
      <SectionCard title={locale === "bn" ? "কথোপকথন" : "Conversation"} action={<StatusBadge tone={ticket.status === "RESOLVED" || ticket.status === "CLOSED" ? "success" : "info"}>{ticket.status.replaceAll("_", " ")}</StatusBadge>}>
        <div className="support-thread">
          {ticket.messages.map((message) => <article className={`support-message ${message.isStaff ? "is-staff" : "is-member"}`} key={message.id}><div><strong>{message.isStaff ? (locale === "bn" ? "Holy Life সাপোর্ট" : "Holy Life support") : message.author.name}</strong><span>{message.createdAt.toLocaleString(locale === "bn" ? "bn-BD" : "en-BD", { timeZone: "Asia/Dhaka" })}</span></div><p>{message.body}</p></article>)}
        </div>
      </SectionCard>
      {!closed ? <SectionCard title={locale === "bn" ? "উত্তর দিন" : "Reply"}><form action={`/api/dashboard/support/${ticket.id}/reply`} className="panel-form" method="post"><label><span>{locale === "bn" ? "আপনার বার্তা" : "Your message"}</span><textarea maxLength={4000} name="message" required rows={5} /></label><button className="ui-button ui-button-primary" type="submit">{locale === "bn" ? "উত্তর পাঠান" : "Send reply"}</button></form></SectionCard> : null}
    </>
  );
}
