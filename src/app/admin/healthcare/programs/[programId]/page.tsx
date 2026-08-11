import { notFound } from "next/navigation";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function WellnessProgramDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ programId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [{ programId }, query, session, preferences] = await Promise.all([
    params,
    searchParams,
    requirePermission("healthcare.wellness.program.view", "/admin/healthcare/programs"),
    getUiPreferences(),
  ]);
  const locale = preferences.locale;
  const program = await db.wellnessProgram.findUnique({
    where: { id: programId },
    include: {
      coach: { select: { id: true, name: true, email: true } },
      enrollments: {
        include: { user: { select: { id: true, name: true, email: true, phone: true, status: true } } },
        orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
      },
    },
  });
  if (!program) notFound();
  const canManage = hasPermission(session.user, "healthcare.wellness.program.manage");
  const coaches = canManage
    ? await db.user.findMany({
        where: {
          status: "ACTIVE",
          isSuperAdmin: false,
          roles: { some: { role: { permissions: { some: { allowed: true, permission: { key: "healthcare.wellness.program.manage" } } } } } },
        },
        select: { id: true, name: true, email: true },
        orderBy: { name: "asc" },
        take: 100,
      })
    : [];

  return (
    <>
      <PageHeader
        actions={<ButtonLink href="/admin/healthcare/programs" variant="quiet">{locale === "bn" ? "সব প্রোগ্রাম" : "All programs"}</ButtonLink>}
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: locale === "bn" ? "সুস্থতা প্রোগ্রাম" : "Wellness programs", href: "/admin/healthcare/programs" }, { label: locale === "bn" ? program.nameBn || program.name : program.name }]}
        description={locale === "bn" ? "প্রোগ্রামের তথ্য, অংশগ্রহণকারী এবং অগ্রগতি পরিচালনা করুন।" : "Manage program details, participants and progress."}
        eyebrow="Wellness"
        title={locale === "bn" ? program.nameBn || program.name : program.name}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <div className="metric-grid metric-grid-four rbac-summary-grid">
        <article className="rbac-summary-card"><span>Status</span><strong className="user-control-metric-text">{program.status}</strong></article>
        <article className="rbac-summary-card"><span>{locale === "bn" ? "সক্রিয় সদস্য" : "Active members"}</span><strong>{program.enrollments.filter((item) => item.status === "ACTIVE").length}</strong></article>
        <article className="rbac-summary-card"><span>{locale === "bn" ? "সম্পন্ন" : "Completed"}</span><strong>{program.enrollments.filter((item) => item.status === "COMPLETED").length}</strong></article>
        <article className="rbac-summary-card"><span>{locale === "bn" ? "সময়কাল" : "Duration"}</span><strong>{program.durationDays}d</strong></article>
      </div>

      {canManage ? (
        <SectionCard title={locale === "bn" ? "প্রোগ্রাম সেটিংস" : "Program settings"} description={locale === "bn" ? "Public/member visibility ও কোচ এখান থেকে নিয়ন্ত্রণ করুন।" : "Control member visibility, content and coach assignment."}>
          <form action={`/api/admin/healthcare/programs/${program.id}`} className="panel-form" method="post">
            <div className="form-grid three">
              <label><span>Name (English)</span><input defaultValue={program.name} maxLength={140} name="name" required /></label>
              <label><span>নাম (বাংলা)</span><input defaultValue={program.nameBn ?? ""} maxLength={140} name="nameBn" /></label>
              <label><span>Slug</span><input defaultValue={program.slug} maxLength={100} name="slug" required /></label>
              <label><span>Status</span><select defaultValue={program.status} name="status"><option value="DRAFT">DRAFT</option><option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option><option value="ARCHIVED">ARCHIVED</option></select></label>
              <label><span>{locale === "bn" ? "সময়কাল (দিন)" : "Duration (days)"}</span><input defaultValue={program.durationDays} max={3650} min={1} name="durationDays" type="number" /></label>
              <label><span>{locale === "bn" ? "অর্ডার" : "Display order"}</span><input defaultValue={program.displayOrder} max={100000} min={0} name="displayOrder" type="number" /></label>
              <label className="span-2"><span>{locale === "bn" ? "কোচ" : "Coach"}</span><select defaultValue={program.coachUserId ?? ""} name="coachUserId"><option value="">—</option>{coaches.map((coach) => <option key={coach.id} value={coach.id}>{coach.name}{coach.email ? ` · ${coach.email}` : ""}</option>)}</select></label>
              <label className="span-2"><span>Summary (English)</span><textarea defaultValue={program.summary ?? ""} maxLength={500} name="summary" rows={3} /></label>
              <label className="span-2"><span>সারাংশ (বাংলা)</span><textarea defaultValue={program.summaryBn ?? ""} maxLength={500} name="summaryBn" rows={3} /></label>
              <label className="span-2"><span>Description (English)</span><textarea defaultValue={program.description ?? ""} maxLength={5000} name="description" rows={6} /></label>
              <label className="span-2"><span>বিস্তারিত (বাংলা)</span><textarea defaultValue={program.descriptionBn ?? ""} maxLength={5000} name="descriptionBn" rows={6} /></label>
            </div>
            <label className="form-checkbox"><input defaultChecked={program.allowSelfEnrollment} name="allowSelfEnrollment" type="checkbox" value="true" /><span>{locale === "bn" ? "সদস্য নিজে যোগ দিতে পারবে" : "Allow member self-enrollment"}</span></label>
            <button className="ui-button ui-button-primary" type="submit">{locale === "bn" ? "সেভ করুন" : "Save changes"}</button>
          </form>
        </SectionCard>
      ) : null}

      {canManage ? (
        <SectionCard title={locale === "bn" ? "সদস্য অ্যাসাইন" : "Assign member"} description={locale === "bn" ? "সক্রিয় সদস্যের email বা phone দিয়ে এই প্রোগ্রামে যুক্ত করুন।" : "Assign an active member by email or phone."}>
          <form action={`/api/admin/healthcare/programs/${program.id}/enrollments`} className="panel-form" method="post">
            <div className="form-grid">
              <label><span>{locale === "bn" ? "Email অথবা Phone" : "Email or phone"}</span><input maxLength={254} name="identifier" required /></label>
              <label><span>{locale === "bn" ? "লক্ষ্য" : "Goal"}</span><input maxLength={300} name="goal" /></label>
            </div>
            <button className="ui-button ui-button-primary" type="submit">{locale === "bn" ? "অ্যাসাইন করুন" : "Assign member"}</button>
          </form>
        </SectionCard>
      ) : null}

      <SectionCard title={locale === "bn" ? "অংশগ্রহণকারী" : "Participants"} description={locale === "bn" ? "অগ্রগতি ০–১০০% এবং সদস্যের অবস্থা আপডেট করুন।" : "Track progress from 0–100% and participant status."}>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>{locale === "bn" ? "সদস্য" : "Member"}</th><th>{locale === "bn" ? "লক্ষ্য" : "Goal"}</th><th>{locale === "bn" ? "অগ্রগতি" : "Progress"}</th><th>Status</th><th>{locale === "bn" ? "আপডেট" : "Update"}</th></tr></thead>
            <tbody>
              {program.enrollments.map((enrollment) => (
                <tr key={enrollment.id}>
                  <td><strong>{enrollment.user.name}</strong><span>{enrollment.user.email ?? enrollment.user.phone ?? "—"}</span></td>
                  <td>{enrollment.goal ?? "—"}</td>
                  <td><strong>{enrollment.progressPercent}%</strong></td>
                  <td><StatusBadge tone={enrollment.status === "ACTIVE" ? "success" : enrollment.status === "COMPLETED" ? "info" : "neutral"}>{enrollment.status}</StatusBadge></td>
                  <td>
                    {canManage ? (
                      <form action={`/api/admin/healthcare/programs/${program.id}/enrollments/${enrollment.id}`} className="table-inline-form" method="post">
                        <input defaultValue={enrollment.progressPercent} max={100} min={0} name="progressPercent" type="number" />
                        <select defaultValue={enrollment.status} name="status"><option value="ACTIVE">ACTIVE</option><option value="COMPLETED">COMPLETED</option><option value="CANCELLED">CANCELLED</option></select>
                        <button className="ui-button ui-button-secondary" type="submit">{locale === "bn" ? "সেভ" : "Save"}</button>
                      </form>
                    ) : "—"}
                  </td>
                </tr>
              ))}
              {program.enrollments.length === 0 ? <tr><td colSpan={5}>{locale === "bn" ? "এখনো কোনো সদস্য যুক্ত হয়নি।" : "No members are assigned yet."}</td></tr> : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </>
  );
}
