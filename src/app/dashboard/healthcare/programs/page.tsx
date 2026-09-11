import { ButtonLink, PageHeader, ProgressBar, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function MemberWellnessProgramsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const [session, preferences, query] = await Promise.all([
    requireAuthenticatedSession("/dashboard/healthcare/programs"),
    getUiPreferences(),
    searchParams,
  ]);
  const locale = preferences.locale;
  const [enrollments, available] = await Promise.all([
    db.wellnessEnrollment.findMany({
      where: { userId: session.user.id, status: { not: "CANCELLED" } },
      include: { program: { include: { coach: { select: { name: true } } } } },
      orderBy: { updatedAt: "desc" },
    }),
    db.wellnessProgram.findMany({
      where: {
        status: "ACTIVE",
        allowSelfEnrollment: true,
        enrollments: { none: { userId: session.user.id } },
      },
      include: { coach: { select: { name: true } } },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      take: 12,
    }),
  ]);

  const enrollmentIds = enrollments.map((item) => item.id);
  const paymentAccounts = enrollmentIds.length
    ? await db.paymentAccount.findMany({
        where: {
          userId: session.user.id,
          domain: "HEALTHCARE",
          referenceType: "WellnessEnrollment",
          referenceId: { in: enrollmentIds },
        },
        select: { referenceId: true, status: true, amountDue: true, paidAmount: true, refundedAmount: true, currency: true },
      })
    : [];
  const paymentByEnrollment = new Map(paymentAccounts.map((account) => [account.referenceId, account]));

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: locale === "bn" ? "ড্যাশবোর্ড" : "Dashboard", href: "/dashboard" }, { label: locale === "bn" ? "স্বাস্থ্যসেবা" : "Healthcare" }, { label: locale === "bn" ? "সুস্থতা প্রোগ্রাম" : "Wellness programs" }]}
        description={locale === "bn" ? "আপনার নির্ধারিত সুস্থতা প্রোগ্রাম ও অগ্রগতি দেখুন।" : "See your assigned wellness programs and progress."}
        eyebrow={locale === "bn" ? "আমার স্বাস্থ্য" : "My health"}
        title={locale === "bn" ? "সুস্থতা প্রোগ্রাম" : "Wellness programs"}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <SectionCard title={locale === "bn" ? "আমার প্রোগ্রাম" : "My programs"} description={locale === "bn" ? "আপনার বর্তমান ও সম্পন্ন প্রোগ্রামের অগ্রগতি।" : "Progress for your current and completed programs."}>
        <div className="wellness-card-grid">
          {enrollments.map((enrollment) => (
            <article className="wellness-program-card" key={enrollment.id}>
              <div className="wellness-program-card-heading"><div><span className="page-eyebrow">{enrollment.program.coach?.name ?? (locale === "bn" ? "Holy Life টিম" : "Holy Life team")}</span><h3>{locale === "bn" ? enrollment.program.nameBn || enrollment.program.name : enrollment.program.name}</h3></div><StatusBadge tone={enrollment.status === "ACTIVE" ? "success" : "info"}>{enrollment.status}</StatusBadge></div>
              <p>{locale === "bn" ? enrollment.program.summaryBn || enrollment.program.summary : enrollment.program.summary}</p>
              <ProgressBar label={locale === "bn" ? "অগ্রগতি" : "Progress"} value={enrollment.progressPercent} />
              {Number(enrollment.program.price) > 0 ? (() => {
                const payment = paymentByEnrollment.get(enrollment.id);
                const netPaid = payment ? Math.max(0, Number(payment.paidAmount) - Number(payment.refundedAmount)) : 0;
                const outstanding = Math.max(0, Number(enrollment.program.price) - netPaid);
                return (
                  <div className="notice-box">
                    <strong>{locale === "bn" ? "পেমেন্ট" : "Payment"}</strong>
                    <p>{payment?.status === "PAID" && outstanding <= 0 ? (locale === "bn" ? "পরিশোধিত" : "Paid") : `${locale === "bn" ? "বাকি" : "Outstanding"}: ${formatMoney(outstanding, enrollment.program.currency)}`}</p>
                    {payment?.status !== "PAID" || outstanding > 0 ? <ButtonLink href="/dashboard/payments" variant="secondary">{locale === "bn" ? "পেমেন্ট সম্পন্ন করুন" : "Complete payment"}</ButtonLink> : null}
                  </div>
                );
              })() : <div className="notice-box"><strong>{locale === "bn" ? "ফি" : "Fee"}</strong><p>{locale === "bn" ? "ফ্রি প্রোগ্রাম" : "Free program"}</p></div>}
              {enrollment.goal ? <div className="notice-box"><strong>{locale === "bn" ? "লক্ষ্য" : "Goal"}</strong><p>{enrollment.goal}</p></div> : null}
              <div className="button-row">
                <ButtonLink href={`/dashboard/healthcare/programs/${enrollment.id}`} variant="secondary">{locale === "bn" ? "অগ্রগতি খুলুন" : "Open tracking"}</ButtonLink>
                <ButtonLink href={`/dashboard/healthcare/programs/${enrollment.id}/transformation-report`} variant="quiet">{locale === "bn" ? "রূপান্তর রিপোর্ট" : "Transformation report"}</ButtonLink>
              </div>
            </article>
          ))}
          {enrollments.length === 0 ? <p className="muted-copy">{locale === "bn" ? "এখনো কোনো প্রোগ্রাম আপনার অ্যাকাউন্টে যুক্ত হয়নি।" : "No wellness program is assigned to your account yet."}</p> : null}
        </div>
      </SectionCard>

      {available.length ? (
        <SectionCard title={locale === "bn" ? "যে প্রোগ্রামে যোগ দিতে পারেন" : "Available programs"} description={locale === "bn" ? "Self-enrollment চালু থাকা প্রোগ্রামে এখান থেকে যোগ দিন।" : "Join programs that allow member self-enrollment."}>
          <div className="wellness-card-grid">
            {available.map((program) => (
              <article className="wellness-program-card" key={program.id}>
                <span className="page-eyebrow">{program.coach?.name ?? (locale === "bn" ? "Holy Life টিম" : "Holy Life team")}</span>
                <h3>{locale === "bn" ? program.nameBn || program.name : program.name}</h3>
                <p>{locale === "bn" ? program.summaryBn || program.summary : program.summary}</p>
                <p><strong>{Number(program.price) > 0 ? formatMoney(program.price, program.currency) : (locale === "bn" ? "ফ্রি" : "Free")}</strong></p>
                <form action={`/api/dashboard/healthcare/programs/${program.id}/enroll`} method="post"><button className="ui-button ui-button-primary" type="submit">{Number(program.price) > 0 ? (locale === "bn" ? "যোগ দিন ও পেমেন্ট করুন" : "Join & pay") : (locale === "bn" ? "যোগ দিন" : "Join program")}</button></form>
              </article>
            ))}
          </div>
        </SectionCard>
      ) : null}
    </>
  );
}
