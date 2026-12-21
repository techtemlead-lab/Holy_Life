import { ButtonLink, ManagementModeTabs, ManagementSearch, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { Icon } from "@/components/ui/icon";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { getWebsiteBranding } from "@/lib/cms/queries";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";
import { isPlaceholderOrAgencyEmail, isPlaceholderOrAgencyPhone } from "@/lib/launch/status";
import { buildWhatsAppClickToChatUrl, normalizeWhatsAppPhone } from "@/lib/messaging/whatsapp";

export const dynamic = "force-dynamic";

function tone(status: string): "success" | "warning" | "info" | "neutral" {
  if (status === "RESOLVED" || status === "CLOSED") return "success";
  if (status === "WAITING_ON_USER") return "warning";
  if (status === "IN_PROGRESS") return "info";
  return "neutral";
}

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string; q?: string; view?: string; status?: string; category?: string; priority?: string }> }) {
  const [session, preferences, query, branding] = await Promise.all([
    requireAuthenticatedSession("/dashboard/support"),
    getUiPreferences(),
    searchParams,
    getWebsiteBranding(),
  ]);
  const locale = preferences.locale;
  const isBn = locale === "bn";
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = query.status ?? "";
  const category = query.category ?? "";
  const priority = query.priority ?? "";
  const rawTickets = mode === "data" ? await db.supportTicket.findMany({ where: { userId: session.user.id, ...(q ? { OR: [{ code: { contains: q, mode: "insensitive" } }, { subject: { contains: q, mode: "insensitive" } }] } : {}) }, include: { _count: { select: { messages: true } } }, orderBy: { lastMessageAt: "desc" }, take: 100 }) : [];
  const tickets = rawTickets.filter((ticket) => (!status || ticket.status === status) && (!category || ticket.category === category) && (!priority || ticket.priority === priority));

  const whatsappCandidate = branding.whatsappNumber?.trim()
    ? branding.whatsappNumber
    : !isPlaceholderOrAgencyPhone(branding.supportPhone)
      ? branding.supportPhone
      : "";
  const whatsappHref =
    whatsappCandidate && normalizeWhatsAppPhone(whatsappCandidate)
      ? buildWhatsAppClickToChatUrl(
          whatsappCandidate,
          isBn
            ? `হ্যালো ${branding.name} সাপোর্ট, আমার অ্যাকাউন্ট (${session.user.name}) সম্পর্কে সহায়তা প্রয়োজন।`
            : `Hello ${branding.name} Support, I need assistance with my account (${session.user.name}).`,
        ).toString()
      : null;
  const showPhone = !isPlaceholderOrAgencyPhone(branding.supportPhone);
  const showEmail = !isPlaceholderOrAgencyEmail(branding.supportEmail);

  return (
    <div className="dashboard-page management-mode-stack member-page-stack">
      <PageHeader
        breadcrumbs={[
          { label: isBn ? "ড্যাশবোর্ড" : "Dashboard", href: "/dashboard" },
          { label: isBn ? "সহায়তা" : "Support" },
        ]}
        eyebrow={isBn ? "সদস্য সহায়তা" : "Member support"}
        title={isBn ? "সহায়তা" : "Support"}
      />

      {/* Direct Support & WhatsApp CTA */}
      <section className="flex flex-col gap-4 rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50 via-card to-teal-50/40 p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-emerald-900 dark:from-emerald-950/35 dark:via-card dark:to-background">
        <div className="flex items-start gap-3.5">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
            <Icon name="message" size={20} />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-foreground">
              {isBn ? "সরাসরি WhatsApp ও সাপোর্ট সহায়তা" : "Direct WhatsApp & patient support"}
            </h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {isBn
                ? `সাপোর্ট সময়: ${branding.hours}`
                : `Support hours: ${branding.hours}`}
              {showPhone ? ` · ${branding.supportPhone}` : ""}
              {showEmail ? ` · ${branding.supportEmail}` : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {whatsappHref ? (
            <a
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold !text-white shadow-xs transition hover:bg-emerald-700"
              href={whatsappHref}
              rel="noopener noreferrer"
              target="_blank"
            >
              <Icon name="message" size={16} />
              {isBn ? "WhatsApp-এ চ্যাট করুন" : "Chat on WhatsApp"}
            </a>
          ) : (
            <ButtonLink href="/contact" icon="message" variant="secondary">
              {isBn ? "যোগাযোগ করুন" : "Contact details"}
            </ButtonLink>
          )}
        </div>
      </section>

      <ManagementModeTabs addLabel={isBn ? "টিকিট যোগ করুন" : "Add ticket"} baseHref="/dashboard/support" dataLabel={isBn ? "টিকিট" : "Tickets"} mode={mode} />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}
      {mode === "data" ? (
        <SectionCard title={isBn ? "আমার টিকিট" : "Ticket data"}>
          <ManagementSearch action="/dashboard/support" filterCount={3} hasActiveFilters={Boolean(status || category || priority)} placeholder={isBn ? "কোড বা বিষয় খুঁজুন" : "Search code or subject"} query={q} resultLabel={`${tickets.length} shown`}>
            <select aria-label="Filter tickets by status" className="management-filter-control" defaultValue={status} name="status"><option value="">All statuses</option><option value="OPEN">Open</option><option value="IN_PROGRESS">In progress</option><option value="WAITING_ON_USER">Waiting</option><option value="RESOLVED">Resolved</option><option value="CLOSED">Closed</option></select>
            <select aria-label="Filter tickets by category" className="management-filter-control" defaultValue={category} name="category"><option value="">All categories</option><option value="GENERAL">General</option><option value="ACCOUNT">Account</option><option value="APPOINTMENT">Appointment</option><option value="ORDER">Order</option><option value="COURSE">Course</option><option value="PAYMENT">Payment</option></select>
            <select aria-label="Filter tickets by priority" className="management-filter-control" defaultValue={priority} name="priority"><option value="">All priorities</option><option value="LOW">Low</option><option value="NORMAL">Normal</option><option value="HIGH">High</option><option value="URGENT">Urgent</option></select>
          </ManagementSearch>
          <div className="managed-record-list support-ticket-list">
            {tickets.map((ticket) => (
              <article className="managed-record support-ticket-row" key={ticket.id}>
                <div>
                  <strong>{ticket.subject}</strong>
                  <span>{ticket.code} · {ticket.category.replaceAll("_", " ")} · {ticket._count.messages} {isBn ? "বার্তা" : "messages"}</span>
                </div>
                <div className="support-ticket-row-actions">
                  <StatusBadge tone={tone(ticket.status)}>{ticket.status.replaceAll("_", " ")}</StatusBadge>
                  <ButtonLink href={`/dashboard/support/${ticket.id}`} variant="secondary">{isBn ? "খুলুন" : "Open"}</ButtonLink>
                </div>
              </article>
            ))}
            {!tickets.length ? <p className="muted-copy">{isBn ? "কোনো টিকিট পাওয়া যায়নি।" : "No ticket matches this search."}</p> : null}
          </div>
        </SectionCard>
      ) : (
        <SectionCard title={isBn ? "নতুন টিকিট" : "Open a ticket"}>
          <form action="/api/dashboard/support" className="panel-form" method="post">
            <label><span>{isBn ? "বিষয়" : "Subject"}</span><input maxLength={180} name="subject" required /></label>
            <div className="form-grid">
              <label><span>{isBn ? "বিভাগ" : "Category"}</span><select defaultValue="GENERAL" name="category"><option value="GENERAL">GENERAL</option><option value="ACCOUNT">ACCOUNT</option><option value="APPOINTMENT">APPOINTMENT</option><option value="ORDER">ORDER</option><option value="COURSE">COURSE</option><option value="PAYMENT">PAYMENT</option></select></label>
              <label><span>{isBn ? "অগ্রাধিকার" : "Priority"}</span><select defaultValue="NORMAL" name="priority"><option value="LOW">LOW</option><option value="NORMAL">NORMAL</option><option value="HIGH">HIGH</option><option value="URGENT">URGENT</option></select></label>
            </div>
            <label><span>{isBn ? "বিস্তারিত" : "Message"}</span><textarea maxLength={4000} name="message" required rows={7} /></label>
            <button className="ui-button ui-button-primary" type="submit">{isBn ? "টিকিট পাঠান" : "Submit ticket"}</button>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
