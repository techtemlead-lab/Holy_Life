import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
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

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const [session, preferences, query] = await Promise.all([
    requireAuthenticatedSession("/dashboard/support"),
    getUiPreferences(),
    searchParams,
  ]);
  const locale = preferences.locale;
  const tickets = await db.supportTicket.findMany({
    where: { userId: session.user.id },
    include: { _count: { select: { messages: true } } },
    orderBy: { lastMessageAt: "desc" },
    take: 100,
  });

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: locale === "bn" ? "ড্যাশবোর্ড" : "Dashboard", href: "/dashboard" }, { label: locale === "bn" ? "সহায়তা" : "Support" }]}
        description={locale === "bn" ? "Holy Life টিমের সাথে আপনার প্রশ্ন বা সমস্যা নিয়ে নিরাপদভাবে যোগাযোগ করুন।" : "Contact the Holy Life team about account, appointment, course or order issues."}
        eyebrow={locale === "bn" ? "সদস্য সহায়তা" : "Member support"}
        title={locale === "bn" ? "সহায়তা" : "Support"}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <div className="admin-two-column admin-two-column-wide support-layout">
        <SectionCard title={locale === "bn" ? "আমার টিকিট" : "My tickets"} description={locale === "bn" ? "সর্বশেষ আপডেট অনুযায়ী সাজানো।" : "Sorted by the most recent conversation."}>
          <div className="managed-record-list support-ticket-list">
            {tickets.map((ticket) => (
              <article className="managed-record support-ticket-row" key={ticket.id}>
                <div><strong>{ticket.subject}</strong><span>{ticket.code} · {ticket.category.replaceAll("_", " ")} · {ticket._count.messages} {locale === "bn" ? "বার্তা" : "messages"}</span></div>
                <div className="support-ticket-row-actions"><StatusBadge tone={tone(ticket.status)}>{ticket.status.replaceAll("_", " ")}</StatusBadge><ButtonLink href={`/dashboard/support/${ticket.id}`} variant="secondary">{locale === "bn" ? "খুলুন" : "Open"}</ButtonLink></div>
              </article>
            ))}
            {tickets.length === 0 ? <p className="muted-copy">{locale === "bn" ? "এখনো কোনো সাপোর্ট টিকিট নেই।" : "You have not opened a support ticket yet."}</p> : null}
          </div>
        </SectionCard>

        <SectionCard title={locale === "bn" ? "নতুন টিকিট" : "Open a ticket"} description={locale === "bn" ? "একটি পরিষ্কার বিষয় এবং প্রয়োজনীয় বিস্তারিত লিখুন।" : "Use a clear subject and include the details needed to help you."}>
          <form action="/api/dashboard/support" className="panel-form" method="post">
            <label><span>{locale === "bn" ? "বিষয়" : "Subject"}</span><input maxLength={180} name="subject" required /></label>
            <div className="form-grid">
              <label><span>{locale === "bn" ? "বিভাগ" : "Category"}</span><select defaultValue="GENERAL" name="category"><option value="GENERAL">GENERAL</option><option value="ACCOUNT">ACCOUNT</option><option value="APPOINTMENT">APPOINTMENT</option><option value="ORDER">ORDER</option><option value="COURSE">COURSE</option><option value="PAYMENT">PAYMENT</option></select></label>
              <label><span>{locale === "bn" ? "অগ্রাধিকার" : "Priority"}</span><select defaultValue="NORMAL" name="priority"><option value="LOW">LOW</option><option value="NORMAL">NORMAL</option><option value="HIGH">HIGH</option><option value="URGENT">URGENT</option></select></label>
            </div>
            <label><span>{locale === "bn" ? "বিস্তারিত" : "Message"}</span><textarea maxLength={4000} name="message" required rows={7} /></label>
            <button className="ui-button ui-button-primary" type="submit">{locale === "bn" ? "টিকিট পাঠান" : "Submit ticket"}</button>
          </form>
        </SectionCard>
      </div>
    </>
  );
}
