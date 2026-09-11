import { notFound } from "next/navigation";
import { ButtonLink, PageHeader, ProgressBar, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { WellnessProgressCharts } from "@/components/wellness/progress-charts";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatDisplayDate } from "@/lib/appointments/time";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";
import { loadWellnessTrackingSeries } from "@/lib/wellness/tracking";

export const dynamic = "force-dynamic";

type SearchQuery = { error?: string; success?: string };

function state(status: string, pausedAt: Date | null): string {
  return status === "ACTIVE" && pausedAt ? "PAUSED" : status;
}

function tone(status: string): "success" | "warning" | "info" | "neutral" {
  if (status === "ACTIVE") return "success";
  if (status === "PAUSED") return "warning";
  if (status === "COMPLETED") return "info";
  return "neutral";
}

export default async function MemberWellnessTrackingPage({
  params,
  searchParams,
}: {
  params: Promise<{ enrollmentId: string }>;
  searchParams: Promise<SearchQuery>;
}) {
  const [{ enrollmentId }, query, session, preferences] = await Promise.all([
    params,
    searchParams,
    requireAuthenticatedSession("/dashboard/healthcare/programs"),
    getUiPreferences(),
  ]);
  const locale = preferences.locale;

  const enrollment = await db.wellnessEnrollment.findFirst({
    where: { id: enrollmentId, userId: session.user.id, status: { not: "CANCELLED" } },
    include: {
      program: { include: { coach: { select: { name: true } } } },
      currentMilestone: { select: { title: true, titleBn: true, targetDay: true } },
      checkIns: {
        include: { recordedBy: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 30,
      },
      transformationImages: { select: { kind: true } },
      _count: { select: { checkIns: true } },
    },
  });
  if (!enrollment) notFound();

  const series = await loadWellnessTrackingSeries(session.user.id, { from: enrollment.enrolledAt, to: enrollment.completedAt });
  const lifecycleState = state(enrollment.status, enrollment.pausedAt);
  const hasBeforeImage = enrollment.transformationImages.some((image) => image.kind === "BEFORE");
  const hasAfterImage = enrollment.transformationImages.some((image) => image.kind === "AFTER");
  const imageBase = `/api/dashboard/healthcare/programs/enrollments/${enrollment.id}/transformation-images`;
  const programName = locale === "bn" ? enrollment.program.nameBn || enrollment.program.name : enrollment.program.name;

  return (
    <>
      <PageHeader
        actions={(
          <div className="button-row">
            <ButtonLink href="/dashboard/healthcare/programs" variant="quiet">{locale === "bn" ? "সব প্রোগ্রাম" : "All programs"}</ButtonLink>
            <ButtonLink href={`/dashboard/healthcare/programs/${enrollment.id}/transformation-report`} variant="secondary">{locale === "bn" ? "রূপান্তর রিপোর্ট" : "Transformation report"}</ButtonLink>
          </div>
        )}
        breadcrumbs={[
          { label: locale === "bn" ? "ড্যাশবোর্ড" : "Dashboard", href: "/dashboard" },
          { label: locale === "bn" ? "সুস্থতা প্রোগ্রাম" : "Wellness programs", href: "/dashboard/healthcare/programs" },
          { label: programName },
        ]}
        description={locale === "bn" ? "ওজন, BMI, রক্তচাপ, সুগার, সাপ্তাহিক নোট এবং before/after অগ্রগতি দেখুন।" : "Track weight, BMI, blood pressure, glucose, weekly progress, feedback, and before/after transformation."}
        eyebrow={locale === "bn" ? "আমার রূপান্তর" : "My transformation"}
        title={programName}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <section className="metric-grid metric-grid-four wellness-participant-metrics">
        <article className="rbac-summary-card"><span>{locale === "bn" ? "অগ্রগতি" : "Progress"}</span><strong>{enrollment.progressPercent}%</strong></article>
        <article className="rbac-summary-card"><span>Status</span><strong className="user-control-metric-text">{lifecycleState}</strong></article>
        <article className="rbac-summary-card"><span>{locale === "bn" ? "চেক-ইন" : "Check-ins"}</span><strong>{enrollment._count.checkIns}</strong></article>
        <article className="rbac-summary-card"><span>{locale === "bn" ? "পরবর্তী চেক-ইন" : "Next check-in"}</span><strong className="user-control-metric-text">{enrollment.nextCheckInAt ? formatDisplayDate(enrollment.nextCheckInAt) : "—"}</strong></article>
      </section>

      <div className="wellness-participant-hero">
        <SectionCard title={locale === "bn" ? "আমার পরিকল্পনা" : "My plan"}>
          <div className="wellness-participant-summary-grid">
            <div><span>{locale === "bn" ? "কোচ" : "Coach"}</span><strong>{enrollment.program.coach?.name ?? (locale === "bn" ? "Holy Life টিম" : "Holy Life team")}</strong></div>
            <div><span>{locale === "bn" ? "লক্ষ্য" : "Goal"}</span><strong>{enrollment.goal ?? "—"}</strong></div>
            <div><span>{locale === "bn" ? "মাইলস্টোন" : "Milestone"}</span><strong>{enrollment.currentMilestone ? (locale === "bn" ? enrollment.currentMilestone.titleBn || enrollment.currentMilestone.title : enrollment.currentMilestone.title) : "—"}</strong></div>
            <div><span>{locale === "bn" ? "টার্গেট" : "Target date"}</span><strong>{enrollment.targetDate ? formatDisplayDate(enrollment.targetDate) : "—"}</strong></div>
          </div>
          <ProgressBar label={locale === "bn" ? "প্রোগ্রাম অগ্রগতি" : "Program progress"} value={enrollment.progressPercent} />
          <div className="button-row"><ButtonLink href="/dashboard/healthcare/records" variant="secondary">{locale === "bn" ? "স্বাস্থ্য আপডেট দিন" : "Add health measurement"}</ButtonLink></div>
        </SectionCard>

        <SectionCard title={locale === "bn" ? "সম্পন্ন হওয়ার অবস্থা" : "Completion status"}>
          <div className="wellness-participant-state-card">
            <StatusBadge tone={tone(lifecycleState)}>{lifecycleState}</StatusBadge>
            <p>{enrollment.completedAt ? `${locale === "bn" ? "সম্পন্ন" : "Completed"}: ${formatDisplayDate(enrollment.completedAt)}` : (locale === "bn" ? "প্রোগ্রামটি চলমান।" : "Program is still in progress.")}</p>
          </div>
        </SectionCard>
      </div>

      <SectionCard title={locale === "bn" ? "স্বাস্থ্য অগ্রগতি চার্ট" : "Health progress charts"} description={locale === "bn" ? "আপনার clinical এবং self-reported measurement একই timeline-এ দেখা যায়।" : "Clinical and member self-reported measurements are shown on the same longitudinal timeline."}>
        <WellnessProgressCharts series={series} />
      </SectionCard>

      <SectionCard title={locale === "bn" ? "Before / After ছবি" : "Before / after images"} description={locale === "bn" ? "ছবিগুলো private এবং শুধুমাত্র আপনার অ্যাকাউন্ট ও অনুমোদিত healthcare staff দেখতে পারে।" : "These images are private and visible only to your account and authorized healthcare staff."}>
        <div className="wellness-transformation-pair">
          {(["BEFORE", "AFTER"] as const).map((kind) => {
            const hasImage = kind === "BEFORE" ? hasBeforeImage : hasAfterImage;
            const label = kind === "BEFORE" ? (locale === "bn" ? "আগে" : "Before") : (locale === "bn" ? "পরে" : "After");
            return (
              <article className="wellness-transformation-editor" key={kind}>
                <h3>{label}</h3>
                {hasImage ? (
                  // Private authenticated route; Next Image optimization must not bypass the viewer session.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt={`${programName} ${kind.toLowerCase()} transformation`} src={`${imageBase}/${kind}`} />
                ) : <div className="wellness-transformation-empty">{locale === "bn" ? "কোনো ছবি নেই" : "No image uploaded"}</div>}
                <form action={`${imageBase}/${kind}`} className="panel-form" encType="multipart/form-data" method="post">
                  <input accept="image/jpeg,image/png,image/webp" name="image" required type="file" />
                  <button className="ui-button ui-button-secondary" type="submit">{hasImage ? (locale === "bn" ? "ছবি বদলান" : "Replace image") : (locale === "bn" ? "ছবি আপলোড" : "Upload image")}</button>
                </form>
                {hasImage ? (
                  <form action={`${imageBase}/${kind}`} method="post">
                    <input name="action" type="hidden" value="remove" />
                    <button className="ui-button ui-button-quiet" type="submit">{locale === "bn" ? "ছবি সরান" : "Remove image"}</button>
                  </form>
                ) : null}
              </article>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard title={locale === "bn" ? "সাপ্তাহিক অগ্রগতি ও ফিডব্যাক" : "Weekly progress & feedback"} description={locale === "bn" ? "কোচ ও ডাক্তারের নোটসহ সাম্প্রতিক check-in history।" : "Recent check-ins with explicit coach and doctor feedback."}>
        <div className="data-table-wrap">
          <table className="data-table wellness-checkin-table">
            <thead><tr><th>{locale === "bn" ? "তারিখ" : "Date"}</th><th>{locale === "bn" ? "অগ্রগতি" : "Progress"}</th><th>{locale === "bn" ? "সাপ্তাহিক নোট" : "Weekly note"}</th><th>{locale === "bn" ? "কোচ" : "Coach"}</th><th>{locale === "bn" ? "ডাক্তার" : "Doctor"}</th></tr></thead>
            <tbody>
              {enrollment.checkIns.map((checkIn) => (
                <tr key={checkIn.id}>
                  <td><strong>{checkIn.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</strong><span>{checkIn.recordedBy?.name ?? "Holy Life team"}</span></td>
                  <td>{checkIn.progressPercent}%</td>
                  <td>{checkIn.note ?? "—"}</td>
                  <td>{checkIn.coachFeedback ?? "—"}</td>
                  <td>{checkIn.doctorFeedback ?? "—"}</td>
                </tr>
              ))}
              {!enrollment.checkIns.length ? <tr><td colSpan={5}>{locale === "bn" ? "এখনো কোনো check-in নেই।" : "No check-ins have been recorded yet."}</td></tr> : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </>
  );
}
