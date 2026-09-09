import { notFound } from "next/navigation";
import type { WellnessProgramStatus } from "@/generated/prisma/client";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";
import {
  hasBroadWellnessScope,
  wellnessDateInput,
  wellnessProgramAccessWhere,
} from "@/lib/wellness/operations";

export const dynamic = "force-dynamic";

function programTone(status: WellnessProgramStatus): "success" | "warning" | "neutral" {
  if (status === "ACTIVE") return "success";
  if (status === "DRAFT") return "warning";
  return "neutral";
}

function participantTone(status: string): "success" | "warning" | "info" | "neutral" {
  if (status === "ACTIVE") return "success";
  if (status === "PAUSED") return "warning";
  if (status === "COMPLETED") return "info";
  return "neutral";
}

function participantState(status: string, pausedAt: Date | null): string {
  return status === "ACTIVE" && pausedAt ? "PAUSED" : status;
}

export default async function WellnessProgramDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ programId: string }>;
  searchParams: Promise<{ error?: string; success?: string; participantPage?: string }>;
}) {
  const [{ programId }, query, session, preferences] = await Promise.all([
    params,
    searchParams,
    requirePermission("healthcare.wellness.program.view", "/admin/healthcare/programs"),
    getUiPreferences(),
  ]);
  const locale = preferences.locale;
  const canManage = hasPermission(session.user, "healthcare.wellness.program.manage");
  const canManageAll = canManage && hasBroadWellnessScope(session.user, "healthcare.wellness.program.manage");
  const accessWhere = wellnessProgramAccessWhere(session.user);

  const program = await db.wellnessProgram.findFirst({
    where: { AND: [{ id: programId }, accessWhere] },
    include: {
      coach: { select: { id: true, name: true, email: true } },
      milestones: { orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }], take: 100 },
    },
  });
  if (!program) notFound();

  const pageSize = 25;
  const requestedPage = Number.parseInt(query.participantPage ?? "1", 10);
  const participantPage = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const skip = (participantPage - 1) * pageSize;

  const coachesPromise = canManage
    ? canManageAll
      ? db.user.findMany({
          where: {
            status: "ACTIVE",
            isSuperAdmin: false,
            roles: {
              some: {
                role: {
                  permissions: {
                    some: {
                      allowed: true,
                      permission: { key: "healthcare.wellness.program.manage" },
                    },
                  },
                },
              },
            },
          },
          select: { id: true, name: true, email: true },
          orderBy: { name: "asc" },
          take: 100,
        })
      : Promise.resolve([{ id: session.user.id, name: session.user.name, email: session.user.email }])
    : Promise.resolve([]);

  const [
    coaches,
    activeCount,
    pausedCount,
    completedCount,
    participantCount,
    progressAggregate,
    checkInCount,
    participants,
  ] = await Promise.all([
    coachesPromise,
    db.wellnessEnrollment.count({ where: { programId, status: "ACTIVE", pausedAt: null } }),
    db.wellnessEnrollment.count({ where: { programId, status: "ACTIVE", pausedAt: { not: null } } }),
    db.wellnessEnrollment.count({ where: { programId, status: "COMPLETED" } }),
    db.wellnessEnrollment.count({ where: { programId } }),
    db.wellnessEnrollment.aggregate({ where: { programId }, _avg: { progressPercent: true } }),
    db.wellnessCheckIn.count({ where: { enrollment: { is: { programId } } } }),
    db.wellnessEnrollment.findMany({
      where: { programId },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, status: true } },
        currentMilestone: { select: { id: true, title: true, titleBn: true } },
        _count: { select: { checkIns: true } },
      },
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
      skip,
      take: pageSize,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(participantCount / pageSize));
  const averageProgress = Math.round(progressAggregate._avg.progressPercent ?? 0);
  const activeMilestones = program.milestones.filter((item) => item.isActive).length;
  const coachOptions = program.coach && !coaches.some((coach) => coach.id === program.coach?.id)
    ? [program.coach, ...coaches]
    : coaches;

  return (
    <>
      <PageHeader
        actions={<ButtonLink href="/admin/healthcare/programs" variant="quiet">{locale === "bn" ? "সব প্রোগ্রাম" : "All programs"}</ButtonLink>}
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: locale === "bn" ? "সুস্থতা প্রোগ্রাম" : "Wellness programs", href: "/admin/healthcare/programs" },
          { label: locale === "bn" ? program.nameBn || program.name : program.name },
        ]}
        description={locale === "bn" ? "প্রোগ্রাম প্ল্যান, সদস্যের লক্ষ্য, অগ্রগতি এবং চেক-ইন পরিচালনা করুন।" : "Manage the program plan, participant goals, progress, and recurring check-ins."}
        eyebrow="Wellness operations"
        title={locale === "bn" ? program.nameBn || program.name : program.name}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <section className="metric-grid metric-grid-four wellness-program-metrics">
        <article className="rbac-summary-card"><span>{locale === "bn" ? "সক্রিয় সদস্য" : "Active"}</span><strong>{activeCount}</strong></article>
        <article className="rbac-summary-card"><span>{locale === "bn" ? "বিরতিতে" : "Paused"}</span><strong>{pausedCount}</strong></article>
        <article className="rbac-summary-card"><span>{locale === "bn" ? "সম্পন্ন" : "Completed"}</span><strong>{completedCount}</strong></article>
        <article className="rbac-summary-card"><span>{locale === "bn" ? "গড় অগ্রগতি" : "Avg. progress"}</span><strong>{averageProgress}%</strong></article>
      </section>

      <div className="wellness-program-overview-grid wellness-program-overview-single">
        <SectionCard
          title={locale === "bn" ? "প্রোগ্রাম ওভারভিউ" : "Program overview"}
          description={locale === "bn" ? "সদস্যকে কী দেওয়া হচ্ছে, কে পরিচালনা করছেন এবং ফলো-আপ কীভাবে হবে—সবকিছুর এক জায়গার সারাংশ।" : "A single operational view of the program offer, ownership, timing, participation, and follow-up."}
        >
          <div className="wellness-program-overview-body">
            <div className="wellness-program-title-row">
              <div>
                <StatusBadge tone={programTone(program.status)}>{program.status}</StatusBadge>
                <p>{locale === "bn" ? program.summaryBn || program.summary || "কোনো সারাংশ যোগ করা হয়নি।" : program.summary || "No summary has been added yet."}</p>
              </div>
              <div className="wellness-progress-ring" aria-label={`${averageProgress}% average progress`}>
                <strong>{averageProgress}%</strong>
                <span>{locale === "bn" ? "গড়" : "average"}</span>
              </div>
            </div>

            <div className="wellness-fact-grid wellness-program-primary-facts">
              <div><span>{locale === "bn" ? "কোচ" : "Coach"}</span><strong>{program.coach?.name ?? "—"}</strong></div>
              <div><span>{locale === "bn" ? "সময়কাল" : "Duration"}</span><strong>{program.durationDays} {locale === "bn" ? "দিন" : "days"}</strong></div>
              <div><span>{locale === "bn" ? "চেক-ইন" : "Check-in"}</span><strong>{locale === "bn" ? `প্রতি ${program.checkInCadenceDays} দিন` : `Every ${program.checkInCadenceDays} days`}</strong></div>
              <div><span>{locale === "bn" ? "শুরু" : "Starts"}</span><strong>{wellnessDateInput(program.startDate) || "—"}</strong></div>
              <div><span>{locale === "bn" ? "শেষ" : "Ends"}</span><strong>{wellnessDateInput(program.endDate) || "—"}</strong></div>
              <div><span>{locale === "bn" ? "স্ব-নিবন্ধন" : "Self-enrollment"}</span><strong>{program.allowSelfEnrollment ? (locale === "bn" ? "চালু" : "Enabled") : (locale === "bn" ? "বন্ধ" : "Disabled")}</strong></div>
              <div><span>{locale === "bn" ? "প্রোগ্রাম ফি" : "Program fee"}</span><strong>{Number(program.price) > 0 ? formatMoney(program.price, program.currency) : (locale === "bn" ? "ফ্রি" : "Free")}</strong></div>
            </div>

            <div className="wellness-operations-snapshot wellness-operations-inline" aria-label={locale === "bn" ? "অপারেশন সারাংশ" : "Operations snapshot"}>
              <div><span>{locale === "bn" ? "মোট সদস্য" : "Participants"}</span><strong>{participantCount}</strong></div>
              <div><span>{locale === "bn" ? "সক্রিয় মাইলস্টোন" : "Active milestones"}</span><strong>{activeMilestones}</strong></div>
              <div><span>{locale === "bn" ? "চেক-ইন রেকর্ড" : "Check-ins recorded"}</span><strong>{checkInCount}</strong></div>
              <div><span>{locale === "bn" ? "প্রোগ্রাম স্ট্যাটাস" : "Program status"}</span><StatusBadge tone={programTone(program.status)}>{program.status}</StatusBadge></div>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="wellness-plan-grid wellness-plan-stack">
        <SectionCard
          title={locale === "bn" ? "প্রোগ্রাম মাইলস্টোন" : "Program milestones"}
          description={locale === "bn" ? "সদস্যের জন্য ধাপে ধাপে অর্জনযোগ্য ফলাফল নির্ধারণ করুন।" : "Define clear outcomes members can work through step by step."}
        >
          <div className="wellness-milestone-list">
            {program.milestones.map((milestone, index) => (
              <article className={`wellness-milestone-card${milestone.isActive ? "" : " is-inactive"}`} key={milestone.id}>
                <div className="wellness-milestone-index">{String(index + 1).padStart(2, "0")}</div>
                <div className="wellness-milestone-copy">
                  <div className="wellness-milestone-heading">
                    <strong>{locale === "bn" ? milestone.titleBn || milestone.title : milestone.title}</strong>
                    <StatusBadge tone={milestone.isActive ? "success" : "neutral"}>{milestone.isActive ? "ACTIVE" : "INACTIVE"}</StatusBadge>
                  </div>
                  <p>{milestone.description || (locale === "bn" ? "কোনো নির্দেশনা যোগ করা হয়নি।" : "No milestone guidance added.")}</p>
                  <span>{milestone.targetDay == null ? (locale === "bn" ? "নির্দিষ্ট দিন নেই" : "No target day") : (locale === "bn" ? `${milestone.targetDay} দিনের মধ্যে` : `Target by day ${milestone.targetDay}`)}</span>
                </div>
                {canManage ? (
                  <details className="wellness-milestone-editor">
                    <summary>{locale === "bn" ? "সম্পাদনা" : "Edit"}</summary>
                    <form action={`/api/admin/healthcare/programs/${program.id}/milestones/${milestone.id}`} className="panel-form" method="post">
                      <label><span>Title</span><input defaultValue={milestone.title} maxLength={160} name="title" required /></label>
                      <label><span>শিরোনাম (বাংলা)</span><input defaultValue={milestone.titleBn ?? ""} maxLength={160} name="titleBn" /></label>
                      <label><span>{locale === "bn" ? "টার্গেট দিন" : "Target day"}</span><input defaultValue={milestone.targetDay ?? ""} max={3650} min={0} name="targetDay" type="number" /></label>
                      <label><span>{locale === "bn" ? "অর্ডার" : "Order"}</span><input defaultValue={milestone.displayOrder} max={100000} min={0} name="displayOrder" type="number" /></label>
                      <label className="span-2"><span>{locale === "bn" ? "নির্দেশনা" : "Guidance"}</span><textarea defaultValue={milestone.description ?? ""} maxLength={1000} name="description" rows={3} /></label>
                      <label className="form-checkbox span-2"><input defaultChecked={milestone.isActive} name="isActive" type="checkbox" value="true" /><span>{locale === "bn" ? "সক্রিয় মাইলস্টোন" : "Active milestone"}</span></label>
                      <button className="ui-button ui-button-secondary span-2" type="submit">{locale === "bn" ? "মাইলস্টোন সেভ" : "Save milestone"}</button>
                    </form>
                  </details>
                ) : null}
              </article>
            ))}
            {!program.milestones.length ? <div className="wellness-empty-plan">{locale === "bn" ? "এখনো কোনো মাইলস্টোন যোগ করা হয়নি। নিচের ফর্ম থেকে প্রথম ধাপটি যোগ করুন।" : "No milestones yet. Add the first measurable step below."}</div> : null}
          </div>

          {canManage ? (
            <details className="wellness-milestone-add-disclosure" open={!program.milestones.length}>
              <summary>
                <span>{locale === "bn" ? "নতুন মাইলস্টোন" : "Add milestone"}</span>
                <small>{locale === "bn" ? "প্রোগ্রাম প্ল্যানে একটি পরিমাপযোগ্য ধাপ যোগ করুন" : "Add a measurable step to the program plan"}</small>
              </summary>
              <div className="wellness-milestone-add-body">
                <form action={`/api/admin/healthcare/programs/${program.id}/milestones`} className="panel-form wellness-milestone-create-form" method="post">
                  <label className="wellness-milestone-title"><span>Title (English)</span><input maxLength={160} name="title" required /></label>
                  <label className="wellness-milestone-title"><span>শিরোনাম (বাংলা)</span><input maxLength={160} name="titleBn" /></label>
                  <div className="form-grid wellness-milestone-meta">
                    <label><span>{locale === "bn" ? "টার্গেট দিন" : "Target day"}</span><input max={3650} min={0} name="targetDay" type="number" /></label>
                    <label><span>{locale === "bn" ? "অর্ডার" : "Order"}</span><input defaultValue={program.milestones.length} max={100000} min={0} name="displayOrder" type="number" /></label>
                  </div>
                  <label className="wellness-milestone-guidance"><span>{locale === "bn" ? "নির্দেশনা" : "Guidance"}</span><textarea maxLength={1000} name="description" rows={3} /></label>
                  <button className="ui-button ui-button-primary wellness-milestone-submit" type="submit">{locale === "bn" ? "মাইলস্টোন যোগ করুন" : "Add milestone"}</button>
                </form>
              </div>
            </details>
          ) : null}
        </SectionCard>
      </div>

      {canManage ? (
        <SectionCard
          title={locale === "bn" ? "সদস্য অ্যাসাইন" : "Assign member"}
          description={locale === "bn" ? "সক্রিয় সদস্যের email বা phone দিয়ে লক্ষ্য ও target date সহ যুক্ত করুন।" : "Assign an active member by email or phone with a goal and optional target date."}
        >
          <form action={`/api/admin/healthcare/programs/${program.id}/enrollments`} className="panel-form wellness-assign-member-form" method="post">
            <label><span>{locale === "bn" ? "Email অথবা Phone" : "Email or phone"}</span><input maxLength={254} name="identifier" required /></label>
            <label><span>{locale === "bn" ? "লক্ষ্য" : "Goal"}</span><input maxLength={300} name="goal" /></label>
            <label><span>{locale === "bn" ? "টার্গেট তারিখ" : "Target date"}</span><input name="targetDate" type="date" /></label>
            <button className="ui-button ui-button-primary" type="submit">{locale === "bn" ? "অ্যাসাইন করুন" : "Assign member"}</button>
          </form>
        </SectionCard>
      ) : null}

      <SectionCard
        title={locale === "bn" ? "অংশগ্রহণকারী অপারেশন" : "Participant operations"}
        description={locale === "bn" ? "প্রতিটি সদস্য খুলে লক্ষ্য, মাইলস্টোন, status এবং check-in history পরিচালনা করুন।" : "Open a participant to manage goals, milestones, lifecycle state, and check-in history."}
      >
        <div className="data-table-wrap">
          <table className="data-table wellness-participant-table">
            <thead>
              <tr>
                <th>{locale === "bn" ? "সদস্য" : "Member"}</th>
                <th>{locale === "bn" ? "লক্ষ্য" : "Goal"}</th>
                <th>{locale === "bn" ? "মাইলস্টোন" : "Milestone"}</th>
                <th>{locale === "bn" ? "অগ্রগতি" : "Progress"}</th>
                <th>{locale === "bn" ? "পরবর্তী চেক-ইন" : "Next check-in"}</th>
                <th>Status</th>
                <th>{locale === "bn" ? "অ্যাকশন" : "Action"}</th>
              </tr>
            </thead>
            <tbody>
              {participants.map((enrollment) => {
                const state = participantState(enrollment.status, enrollment.pausedAt);
                return (
                  <tr key={enrollment.id}>
                    <td><strong>{enrollment.user.name}</strong><span>{enrollment.user.email ?? enrollment.user.phone ?? "—"}</span></td>
                    <td>{enrollment.goal ?? "—"}</td>
                    <td>{enrollment.currentMilestone ? (locale === "bn" ? enrollment.currentMilestone.titleBn || enrollment.currentMilestone.title : enrollment.currentMilestone.title) : "—"}</td>
                    <td>
                      <div className="wellness-table-progress"><strong>{enrollment.progressPercent}%</strong><span><i style={{ width: `${enrollment.progressPercent}%` }} /></span></div>
                    </td>
                    <td><strong>{wellnessDateInput(enrollment.nextCheckInAt) || "—"}</strong><span>{enrollment._count.checkIns} {locale === "bn" ? "চেক-ইন" : "check-ins"}</span></td>
                    <td><StatusBadge tone={participantTone(state)}>{state}</StatusBadge></td>
                    <td><ButtonLink href={`/admin/healthcare/programs/${program.id}/participants/${enrollment.id}`} variant="secondary">{locale === "bn" ? "খুলুন" : "Open"}</ButtonLink></td>
                  </tr>
                );
              })}
              {!participants.length ? <tr><td colSpan={7}>{locale === "bn" ? "এখনো কোনো সদস্য যুক্ত হয়নি।" : "No participants are assigned yet."}</td></tr> : null}
            </tbody>
          </table>
        </div>
        {totalPages > 1 ? (
          <div className="wellness-pagination">
            <span>{locale === "bn" ? `পৃষ্ঠা ${participantPage} / ${totalPages}` : `Page ${participantPage} of ${totalPages}`}</span>
            <div>
              {participantPage > 1 ? <ButtonLink href={`/admin/healthcare/programs/${program.id}?participantPage=${participantPage - 1}`} variant="quiet">{locale === "bn" ? "আগের" : "Previous"}</ButtonLink> : null}
              {participantPage < totalPages ? <ButtonLink href={`/admin/healthcare/programs/${program.id}?participantPage=${participantPage + 1}`} variant="quiet">{locale === "bn" ? "পরের" : "Next"}</ButtonLink> : null}
            </div>
          </div>
        ) : null}
      </SectionCard>

      {canManage ? (
        <details className="wellness-settings-disclosure">
          <summary>{locale === "bn" ? "প্রোগ্রাম সেটিংস সম্পাদনা" : "Edit program settings"}</summary>
          <div className="wellness-settings-disclosure-body">
            <form action={`/api/admin/healthcare/programs/${program.id}`} className="panel-form wellness-program-settings-form" method="post">
              <div className="form-grid three">
                <label><span>Name (English)</span><input defaultValue={program.name} maxLength={140} name="name" required /></label>
                <label><span>নাম (বাংলা)</span><input defaultValue={program.nameBn ?? ""} maxLength={140} name="nameBn" /></label>
                <label><span>Slug</span><input defaultValue={program.slug} maxLength={100} name="slug" required /></label>
                <label><span>Status</span><select defaultValue={program.status} name="status"><option value="DRAFT">DRAFT</option><option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option><option value="ARCHIVED">ARCHIVED</option></select></label>
                <label><span>{locale === "bn" ? "সময়কাল (দিন)" : "Duration (days)"}</span><input defaultValue={program.durationDays} max={3650} min={1} name="durationDays" type="number" /></label>
                <label><span>{locale === "bn" ? "চেক-ইন ব্যবধান" : "Check-in cadence"}</span><input defaultValue={program.checkInCadenceDays} max={365} min={1} name="checkInCadenceDays" type="number" /></label>
                <label><span>{locale === "bn" ? "প্রোগ্রাম ফি" : "Program fee"}</span><input defaultValue={Number(program.price).toFixed(2)} disabled={participantCount > 0} min="0" name="price" step="0.01" type="number" /></label>
                <label><span>{locale === "bn" ? "মুদ্রা" : "Currency"}</span><input defaultValue={program.currency} disabled={participantCount > 0} maxLength={3} name="currency" pattern="[A-Za-z]{3}" /></label>
                {participantCount > 0 ? <input name="price" type="hidden" value={Number(program.price).toFixed(2)} /> : null}
                {participantCount > 0 ? <input name="currency" type="hidden" value={program.currency} /> : null}
                <label><span>{locale === "bn" ? "শুরুর তারিখ" : "Start date"}</span><input defaultValue={wellnessDateInput(program.startDate)} name="startDate" type="date" /></label>
                <label><span>{locale === "bn" ? "শেষ তারিখ" : "End date"}</span><input defaultValue={wellnessDateInput(program.endDate)} name="endDate" type="date" /></label>
                <label><span>{locale === "bn" ? "অর্ডার" : "Display order"}</span><input defaultValue={program.displayOrder} max={100000} min={0} name="displayOrder" type="number" /></label>
                <label className="span-3"><span>{locale === "bn" ? "কোচ" : "Coach"}</span><select defaultValue={program.coachUserId ?? ""} name="coachUserId"><option value="">—</option>{coachOptions.map((coach) => <option key={coach.id} value={coach.id}>{coach.name}{coach.email ? ` · ${coach.email}` : ""}</option>)}</select></label>
                <label className="span-3"><span>Summary (English)</span><textarea defaultValue={program.summary ?? ""} maxLength={500} name="summary" rows={3} /></label>
                <label className="span-3"><span>সারাংশ (বাংলা)</span><textarea defaultValue={program.summaryBn ?? ""} maxLength={500} name="summaryBn" rows={3} /></label>
                <label className="span-3"><span>Description / member guidance (English)</span><textarea defaultValue={program.description ?? ""} maxLength={5000} name="description" rows={5} /></label>
                <label className="span-3"><span>বিস্তারিত / সদস্য নির্দেশনা (বাংলা)</span><textarea defaultValue={program.descriptionBn ?? ""} maxLength={5000} name="descriptionBn" rows={5} /></label>
              </div>
              <div className="wellness-create-actions">
                <label className="form-checkbox"><input defaultChecked={program.allowSelfEnrollment} name="allowSelfEnrollment" type="checkbox" value="true" /><span>{locale === "bn" ? "সদস্য নিজে যোগ দিতে পারবে" : "Allow member self-enrollment"}</span></label>
                <button className="ui-button ui-button-primary" type="submit">{locale === "bn" ? "পরিবর্তন সেভ" : "Save changes"}</button>
              </div>
            </form>
          </div>
        </details>
      ) : null}
    </>
  );
}
