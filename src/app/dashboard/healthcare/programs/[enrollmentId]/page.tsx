import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, Clock, ExternalLink, Radio, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink, PageHeader, ProgressBar, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { PatientHealthTracker } from "@/components/programs/patient-health-tracker";
import { WellnessProgressCharts } from "@/components/wellness/progress-charts";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatDisplayDate } from "@/lib/appointments/time";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";
import { loadEnrollmentHealthLogs } from "@/lib/programs/health-logs-server";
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
}: {
  params: Promise<{ enrollmentId: string }>;
}) {
  const [{ enrollmentId }, session, preferences] = await Promise.all([
    params,
    requireAuthenticatedSession("/dashboard/healthcare/programs"),
    getUiPreferences(),
  ]);
  const locale = preferences.locale;

  const enrollment = await db.wellnessEnrollment.findFirst({
    where: { id: enrollmentId, userId: session.user.id, status: { not: "CANCELLED" } },
    include: {
      program: {
        include: {
          coach: { select: { name: true } },
          liveSessions: {
            where: { status: { not: "CANCELLED" } },
            include: { host: { select: { name: true } } },
            orderBy: [{ status: "asc" }, { scheduledAt: "asc" }],
            take: 30,
          },
        },
      },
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

  const [series, enrollmentHealthLogs] = await Promise.all([
    loadWellnessTrackingSeries(session.user.id, { from: enrollment.enrolledAt, to: enrollment.completedAt }),
    loadEnrollmentHealthLogs(enrollment.id),
  ]);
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
      <section className="metric-grid metric-grid-four wellness-participant-metrics">
        <article className="rbac-summary-card"><span>{locale === "bn" ? "অগ্রগতি" : "Progress"}</span><strong>{enrollment.progressPercent}%</strong></article>
        <article className="rbac-summary-card"><span>Status</span><strong className="user-control-metric-text">{lifecycleState}</strong></article>
        <article className="rbac-summary-card"><span>{locale === "bn" ? "চেক-ইন" : "Check-ins"}</span><strong>{enrollment._count.checkIns}</strong></article>
        <article className="rbac-summary-card"><span>{locale === "bn" ? "পরবর্তী চেক-ইন" : "Next check-in"}</span><strong className="user-control-metric-text">{enrollment.nextCheckInAt ? formatDisplayDate(enrollment.nextCheckInAt) : "—"}</strong></article>
      </section>

      <SectionCard
        description={
          locale === "bn"
            ? "কোচ ও অন্যান্য সদস্যদের সাথে একসাথে গ্রুপ ভিডিও লাইভ ক্লাসে অংশ নিন।"
            : "Join live multi-participant group video classes with your coach and fellow subscribers."
        }
        title={locale === "bn" ? "লাইভ ক্লাস ও গ্রুপ ভিডিও কল" : "Live Classes & Group Calls"}
      >
        {enrollment.program.liveSessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {locale === "bn"
              ? "এখনও কোনো লাইভ ক্লাস শিডিউল করা হয়নি। শিডিউল হলে ইমেইলে জানানো হবে।"
              : "No live classes are scheduled yet. You will be notified by email as soon as one is scheduled."}
          </p>
        ) : (
          <div className="space-y-3">
            {enrollment.program.liveSessions.map((live) => {
              const isLive = live.status === "LIVE";
              const isEnded = live.status === "ENDED";
              return (
                <div
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-background p-4"
                  key={live.id}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm font-bold text-foreground">
                        {locale === "bn" ? live.titleBn || live.title : live.title}
                      </strong>
                      <Badge variant={isLive ? "success" : isEnded ? "secondary" : "info"}>
                        {isLive ? (
                          <>
                            <Radio className="mr-1 size-3 animate-pulse" />
                            LIVE NOW
                          </>
                        ) : (
                          live.status
                        )}
                      </Badge>
                    </div>
                    {live.description ? (
                      <p className="text-xs text-muted-foreground">{live.description}</p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-3.5" />
                        {live.scheduledAt.toLocaleString()}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5" />
                        {live.durationMinutes} min
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!isEnded ? (
                      <Link
                        className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-bold !text-white transition hover:bg-emerald-600"
                        href={`/programs/live/${live.roomCode}`}
                      >
                        <Video className="size-4" />
                        {isLive
                          ? locale === "bn"
                            ? "লাইভে জয়েন করুন"
                            : "Join Group Call Now"
                          : locale === "bn"
                            ? "ক্লাস রুম ওপেন করুন"
                            : "Open Class Room"}
                      </Link>
                    ) : null}
                    {live.recordingUrl ? (
                      <a
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-4 text-xs font-semibold text-foreground hover:bg-secondary"
                        href={live.recordingUrl}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        {locale === "bn" ? "রেকর্ডিং দেখুন" : "Watch Replay"}
                        <ExternalLink className="size-3.5" />
                      </a>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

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

      <PatientHealthTracker
        canEdit={true}
        enrollmentId={enrollment.id}
        initialLogs={enrollmentHealthLogs}
        isBn={locale === "bn"}
        liveSessions={enrollment.program.liveSessions.map((s) => ({
          id: s.id,
          title: s.title,
          scheduledAt: s.scheduledAt.toISOString(),
        }))}
        mode="patient"
        programId={enrollment.programId}
      />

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
