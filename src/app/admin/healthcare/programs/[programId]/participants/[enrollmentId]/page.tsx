import { notFound } from "next/navigation";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { WhatsAppQuickButton } from "@/components/messaging/whatsapp-quick-button";
import { PatientHealthTracker } from "@/components/programs/patient-health-tracker";
import { WellnessProgressCharts } from "@/components/wellness/progress-charts";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";
import { loadEnrollmentHealthLogs } from "@/lib/programs/health-logs-server";
import { loadWellnessTrackingSeries } from "@/lib/wellness/tracking";
import { wellnessDateInput, wellnessProgramAccessWhere } from "@/lib/wellness/operations";

export const dynamic = "force-dynamic";

function participantTone(status: string): "success" | "warning" | "info" | "neutral" {
  if (status === "ACTIVE") return "success";
  if (status === "PAUSED") return "warning";
  if (status === "COMPLETED") return "info";
  return "neutral";
}

function participantState(status: string, pausedAt: Date | null): string {
  return status === "ACTIVE" && pausedAt ? "PAUSED" : status;
}

function formatCheckInTimestamp(value: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(value);
}

export default async function WellnessParticipantPage({
  params,
  searchParams,
}: {
  params: Promise<{ programId: string; enrollmentId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [{ programId, enrollmentId }, query, session, preferences] = await Promise.all([
    params,
    searchParams,
    requirePermission("healthcare.wellness.program.view", "/admin/healthcare/programs"),
    getUiPreferences(),
  ]);
  const locale = preferences.locale;
  const canManage = hasPermission(session.user, "healthcare.wellness.program.manage");
  const accessWhere = wellnessProgramAccessWhere(session.user);

  const program = await db.wellnessProgram.findFirst({
    where: { AND: [{ id: programId }, accessWhere] },
    select: {
      id: true,
      name: true,
      nameBn: true,
      checkInCadenceDays: true,
      milestones: {
        where: { isActive: true },
        orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
        select: { id: true, title: true, titleBn: true, targetDay: true },
        take: 100,
      },
      liveSessions: {
        where: { status: { not: "CANCELLED" } },
        orderBy: [{ scheduledAt: "desc" }],
        select: { id: true, title: true, scheduledAt: true },
        take: 50,
      },
    },
  });
  if (!program) notFound();

  const enrollment = await db.wellnessEnrollment.findFirst({
    where: { id: enrollmentId, programId },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, status: true } },
      currentMilestone: { select: { id: true, title: true, titleBn: true, targetDay: true } },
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

  const [trackingSeries, enrollmentHealthLogs] = await Promise.all([
    loadWellnessTrackingSeries(enrollment.userId, { from: enrollment.enrolledAt, to: enrollment.completedAt }),
    loadEnrollmentHealthLogs(enrollment.id),
  ]);
  const latestCheckIn = enrollment.checkIns[0] ?? null;
  const lifecycleState = participantState(enrollment.status, enrollment.pausedAt);
  const participantContact = enrollment.user.email ?? enrollment.user.phone ?? "—";
  const programName = locale === "bn" ? program.nameBn || program.name : program.name;
  const hasBeforeImage = enrollment.transformationImages.some((image) => image.kind === "BEFORE");
  const hasAfterImage = enrollment.transformationImages.some((image) => image.kind === "AFTER");
  const transformationImageBase = `/api/admin/healthcare/programs/${program.id}/enrollments/${enrollment.id}/transformation-images`;

  return (
    <>
      <PageHeader
        actions={(
          <div className="button-row">
            <WhatsAppQuickButton
              contextId={enrollment.id}
              contextType="PROGRAM"
              returnTo={`/admin/healthcare/programs/${program.id}/participants/${enrollment.id}`}
            />
            <ButtonLink href={`/admin/healthcare/programs/${program.id}`} variant="quiet">{locale === "bn" ? "প্রোগ্রামে ফিরুন" : "Back to program"}</ButtonLink>
            <ButtonLink href={`/admin/healthcare/programs/${program.id}/participants/${enrollment.id}/transformation-report`} variant="secondary">{locale === "bn" ? "রূপান্তর রিপোর্ট" : "Transformation report"}</ButtonLink>
          </div>
        )}
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: locale === "bn" ? "সুস্থতা প্রোগ্রাম" : "Wellness programs", href: "/admin/healthcare/programs" },
          { label: programName, href: `/admin/healthcare/programs/${program.id}` },
          { label: enrollment.user.name },
        ]}
        description={locale === "bn" ? "ব্যক্তিগত লক্ষ্য, মাইলস্টোন, অগ্রগতি এবং কোচ চেক-ইন পরিচালনা করুন।" : "Manage the participant goal, milestone, lifecycle state, progress, and coach check-ins."}
        eyebrow="Participant workspace"
        title={enrollment.user.name}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <section className="metric-grid metric-grid-four wellness-participant-metrics">
        <article className="rbac-summary-card"><span>{locale === "bn" ? "অগ্রগতি" : "Progress"}</span><strong>{enrollment.progressPercent}%</strong></article>
        <article className="rbac-summary-card"><span>Status</span><strong className="user-control-metric-text">{lifecycleState}</strong></article>
        <article className="rbac-summary-card"><span>{locale === "bn" ? "চেক-ইন" : "Check-ins"}</span><strong>{enrollment._count.checkIns}</strong></article>
        <article className="rbac-summary-card"><span>{locale === "bn" ? "পরবর্তী চেক-ইন" : "Next check-in"}</span><strong className="user-control-metric-text">{wellnessDateInput(enrollment.nextCheckInAt) || "—"}</strong></article>
      </section>

      <div className="wellness-participant-hero">
        <SectionCard title={locale === "bn" ? "সদস্য সারাংশ" : "Participant summary"}>
          <div className="wellness-participant-summary-grid">
            <div><span>{locale === "bn" ? "যোগাযোগ" : "Contact"}</span><strong>{participantContact}</strong></div>
            <div><span>{locale === "bn" ? "লক্ষ্য" : "Goal"}</span><strong>{enrollment.goal ?? "—"}</strong></div>
            <div><span>{locale === "bn" ? "বর্তমান মাইলস্টোন" : "Current milestone"}</span><strong>{enrollment.currentMilestone ? (locale === "bn" ? enrollment.currentMilestone.titleBn || enrollment.currentMilestone.title : enrollment.currentMilestone.title) : "—"}</strong></div>
            <div><span>{locale === "bn" ? "টার্গেট তারিখ" : "Target date"}</span><strong>{wellnessDateInput(enrollment.targetDate) || "—"}</strong></div>
            <div><span>{locale === "bn" ? "শেষ চেক-ইন" : "Last check-in"}</span><strong>{enrollment.lastCheckInAt ? enrollment.lastCheckInAt.toISOString().slice(0, 10) : "—"}</strong></div>
            <div><span>{locale === "bn" ? "চেক-ইন ব্যবধান" : "Cadence"}</span><strong>{locale === "bn" ? `প্রতি ${program.checkInCadenceDays} দিন` : `Every ${program.checkInCadenceDays} days`}</strong></div>
          </div>
        </SectionCard>

        <SectionCard title={locale === "bn" ? "বর্তমান অবস্থা" : "Current state"}>
          <div className="wellness-participant-state-card">
            <StatusBadge tone={participantTone(lifecycleState)}>{lifecycleState}</StatusBadge>
            <div className="wellness-participant-progress-large">
              <strong>{enrollment.progressPercent}%</strong>
              <div><span style={{ width: `${enrollment.progressPercent}%` }} /></div>
            </div>
            <p>{latestCheckIn?.note ?? (locale === "bn" ? "এখনো কোনো চেক-ইন নোট নেই।" : "No check-in note has been recorded yet.")}</p>
          </div>
        </SectionCard>
      </div>

      <PatientHealthTracker
        canEdit={canManage}
        enrollmentId={enrollment.id}
        initialLogs={enrollmentHealthLogs}
        isBn={locale === "bn"}
        liveSessions={program.liveSessions.map((s) => ({
          id: s.id,
          title: s.title,
          scheduledAt: s.scheduledAt.toISOString(),
        }))}
        mode="doctor"
        patientName={enrollment.user.name}
        programId={program.id}
      />

      <SectionCard
        title={locale === "bn" ? "স্বাস্থ্য অগ্রগতি" : "Health progress"}
        description={locale === "bn" ? "ওজন, BMI, রক্তচাপ এবং ব্লাড সুগারের সময়ভিত্তিক অগ্রগতি।" : "Longitudinal weight, BMI, blood-pressure, and blood-glucose tracking from clinical and member-entered vitals."}
      >
        <WellnessProgressCharts series={trackingSeries} />
      </SectionCard>

      <SectionCard
        title={locale === "bn" ? "আগে / পরে ছবি" : "Before / after transformation images"}
        description={locale === "bn" ? "ছবিগুলো private clinical media হিসেবে সংরক্ষিত হয় এবং অনুমতি ছাড়া দেখা যায় না।" : "Images are stored as private wellness media and are served only after member ownership or healthcare permission checks."}
      >
        <div className="wellness-transformation-pair">
          {(["BEFORE", "AFTER"] as const).map((kind) => {
            const hasImage = kind === "BEFORE" ? hasBeforeImage : hasAfterImage;
            const label = kind === "BEFORE" ? (locale === "bn" ? "আগের ছবি" : "Before") : (locale === "bn" ? "পরের ছবি" : "After");
            return (
              <article className="wellness-transformation-editor" key={kind}>
                <h3>{label}</h3>
                {hasImage ? (
                  // Private authenticated route; Next Image optimization must not bypass the viewer session.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt={`${enrollment.user.name} ${kind.toLowerCase()} transformation`} src={`${transformationImageBase}/${kind}`} />
                ) : <div className="wellness-transformation-empty">{locale === "bn" ? "কোনো ছবি নেই" : "No image uploaded"}</div>}
                {canManage ? (
                  <div className="content-stack">
                    <form action={`${transformationImageBase}/${kind}`} className="panel-form" encType="multipart/form-data" method="post">
                      <input accept="image/jpeg,image/png,image/webp" name="image" required type="file" />
                      <button className="ui-button ui-button-secondary" type="submit">{hasImage ? (locale === "bn" ? "ছবি বদলান" : "Replace image") : (locale === "bn" ? "ছবি আপলোড" : "Upload image")}</button>
                    </form>
                    {hasImage ? (
                      <form action={`${transformationImageBase}/${kind}`} method="post">
                        <input name="action" type="hidden" value="remove" />
                        <button className="ui-button ui-button-quiet" type="submit">{locale === "bn" ? "ছবি সরান" : "Remove image"}</button>
                      </form>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      </SectionCard>

      <div className="wellness-participant-workspace">
        <SectionCard
          title={locale === "bn" ? "অংশগ্রহণ পরিকল্পনা" : "Participation plan"}
          description={locale === "bn" ? "লক্ষ্য, মাইলস্টোন, progress এবং lifecycle state আপডেট করুন।" : "Update the goal, milestone, progress, follow-up date, and lifecycle state."}
        >
          {canManage ? (
            <form action={`/api/admin/healthcare/programs/${program.id}/enrollments/${enrollment.id}`} className="panel-form wellness-participant-plan-form" method="post">
              <label className="wellness-participant-plan-goal"><span>{locale === "bn" ? "লক্ষ্য" : "Goal"}</span><input defaultValue={enrollment.goal ?? ""} maxLength={300} name="goal" /></label>
              <label><span>{locale === "bn" ? "অগ্রগতি %" : "Progress %"}</span><input defaultValue={enrollment.progressPercent} max={100} min={0} name="progressPercent" type="number" /></label>
              <label><span>Status</span><select defaultValue={lifecycleState} name="status"><option value="ACTIVE">ACTIVE</option><option value="PAUSED">PAUSED</option><option value="COMPLETED">COMPLETED</option><option value="CANCELLED">CANCELLED</option></select></label>
              <label><span>{locale === "bn" ? "বর্তমান মাইলস্টোন" : "Current milestone"}</span><select defaultValue={enrollment.currentMilestoneId ?? ""} name="currentMilestoneId"><option value="">—</option>{program.milestones.map((milestone) => <option key={milestone.id} value={milestone.id}>{locale === "bn" ? milestone.titleBn || milestone.title : milestone.title}</option>)}</select></label>
              <label><span>{locale === "bn" ? "টার্গেট তারিখ" : "Target date"}</span><input defaultValue={wellnessDateInput(enrollment.targetDate)} name="targetDate" type="date" /></label>
              <label><span>{locale === "bn" ? "পরবর্তী চেক-ইন" : "Next check-in"}</span><input defaultValue={wellnessDateInput(enrollment.nextCheckInAt)} name="nextCheckInAt" type="date" /></label>
              <label className="wellness-participant-plan-notes"><span>{locale === "bn" ? "কোচ নোট" : "Coach notes"}</span><textarea defaultValue={enrollment.notes ?? ""} maxLength={2000} name="notes" rows={4} /></label>
              <button className="ui-button ui-button-primary wellness-participant-plan-submit" type="submit">{locale === "bn" ? "পরিকল্পনা সেভ" : "Save participation plan"}</button>
            </form>
          ) : (
            <div className="wellness-readonly-note">{locale === "bn" ? "আপনার কাছে এই অংশগ্রহণকারীর পরিকল্পনা পরিবর্তনের অনুমতি নেই।" : "You have view access to this participant but cannot change the participation plan."}</div>
          )}
        </SectionCard>

        <SectionCard
          title={locale === "bn" ? "নতুন চেক-ইন" : "Record check-in"}
          description={locale === "bn" ? "অগ্রগতি, adherence, energy এবং coaching note রেকর্ড করুন।" : "Record a progress snapshot, adherence, energy level, and coaching note."}
        >
          {canManage ? (
            <form action={`/api/admin/healthcare/programs/${program.id}/enrollments/${enrollment.id}/check-ins`} className="panel-form wellness-checkin-form" method="post">
              <div className="form-grid">
                <label><span>{locale === "bn" ? "অগ্রগতি %" : "Progress %"}</span><input defaultValue={enrollment.progressPercent} max={100} min={0} name="progressPercent" type="number" required /></label>
                <label><span>{locale === "bn" ? "প্ল্যান অনুসরণ %" : "Adherence %"}</span><input max={100} min={0} name="adherencePercent" type="number" /></label>
                <label><span>{locale === "bn" ? "এনার্জি (১–৫)" : "Energy (1–5)"}</span><input max={5} min={1} name="energyScore" type="number" /></label>
              </div>
              <label className="wellness-checkin-note"><span>{locale === "bn" ? "সাপ্তাহিক অগ্রগতি নোট" : "Weekly progress note"}</span><textarea maxLength={1000} name="note" rows={4} /></label>
              <div className="form-grid two">
                <label><span>{locale === "bn" ? "কোচ ফিডব্যাক" : "Coach feedback"}</span><textarea maxLength={1500} name="coachFeedback" rows={4} /></label>
                <label><span>{locale === "bn" ? "ডাক্তার ফিডব্যাক" : "Doctor feedback"}</span><textarea maxLength={1500} name="doctorFeedback" rows={4} /></label>
              </div>
              <button className="ui-button ui-button-primary" type="submit">{locale === "bn" ? "চেক-ইন রেকর্ড" : "Record check-in"}</button>
            </form>
          ) : (
            <div className="wellness-readonly-note">{locale === "bn" ? "চেক-ইন রেকর্ড করার অনুমতি নেই।" : "You do not have permission to record a check-in."}</div>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title={locale === "bn" ? "চেক-ইন ইতিহাস" : "Check-in history"}
        description={locale === "bn" ? "সাম্প্রতিক ৩০টি coaching check-in audit-friendly timeline হিসেবে রাখা হয়।" : "The latest 30 coaching check-ins are retained as an audit-friendly progress history."}
      >
        <div className="data-table-wrap">
          <table className="data-table wellness-checkin-table">
            <thead>
              <tr><th>{locale === "bn" ? "তারিখ" : "Date"}</th><th>{locale === "bn" ? "অগ্রগতি" : "Progress"}</th><th>{locale === "bn" ? "Adherence" : "Adherence"}</th><th>{locale === "bn" ? "Energy" : "Energy"}</th><th>{locale === "bn" ? "নোট / ফিডব্যাক" : "Note / feedback"}</th><th>{locale === "bn" ? "রেকর্ড করেছেন" : "Recorded by"}</th></tr>
            </thead>
            <tbody>
              {enrollment.checkIns.map((checkIn) => (
                <tr key={checkIn.id}>
                  <td><strong>{formatCheckInTimestamp(checkIn.createdAt, locale)}</strong><span>{locale === "bn" ? "ঢাকা সময়" : "Dhaka time"}</span></td>
                  <td>{checkIn.progressPercent}%</td>
                  <td>{checkIn.adherencePercent == null ? "—" : `${checkIn.adherencePercent}%`}</td>
                  <td>{checkIn.energyScore == null ? "—" : `${checkIn.energyScore}/5`}</td>
                  <td>
                    <div className="content-stack compact">
                      {checkIn.note ? <span><strong>{locale === "bn" ? "অগ্রগতি:" : "Progress:"}</strong> {checkIn.note}</span> : null}
                      {checkIn.coachFeedback ? <span><strong>{locale === "bn" ? "কোচ:" : "Coach:"}</strong> {checkIn.coachFeedback}</span> : null}
                      {checkIn.doctorFeedback ? <span><strong>{locale === "bn" ? "ডাক্তার:" : "Doctor:"}</strong> {checkIn.doctorFeedback}</span> : null}
                      {!checkIn.note && !checkIn.coachFeedback && !checkIn.doctorFeedback ? "—" : null}
                    </div>
                  </td>
                  <td>{checkIn.recordedBy?.name ?? "—"}</td>
                </tr>
              ))}
              {!enrollment.checkIns.length ? <tr><td colSpan={6}>{locale === "bn" ? "এখনো কোনো চেক-ইন রেকর্ড নেই।" : "No check-ins have been recorded yet."}</td></tr> : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </>
  );
}
