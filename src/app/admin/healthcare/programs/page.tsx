import type { Prisma, WellnessProgramStatus } from "@/generated/prisma/client";
import {
  ButtonLink,
  ManagementModeTabs,
  MetricCard,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { WellnessProgramFilters } from "@/components/wellness/wellness-program-filters";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

const STATUSES = ["DRAFT", "ACTIVE", "INACTIVE", "ARCHIVED"] as const;

function statusTone(status: WellnessProgramStatus): "success" | "warning" | "neutral" {
  if (status === "ACTIVE") return "success";
  if (status === "DRAFT") return "warning";
  return "neutral";
}

export default async function WellnessProgramsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; coachId?: string; enrollment?: string; error?: string; success?: string; view?: string }>;
}) {
  const [session, preferences, params] = await Promise.all([
    requirePermission("healthcare.wellness.program.view", "/admin/healthcare/programs"),
    getUiPreferences(),
    searchParams,
  ]);

  const locale = preferences.locale;
  const canManage = hasPermission(session.user, "healthcare.wellness.program.manage");
  const mode = canManage && (params.view === "add" || Boolean(params.error)) ? "add" : "data";
  const q = (params.q ?? "").trim().slice(0, 120);
  const status = STATUSES.includes(params.status as (typeof STATUSES)[number]) ? (params.status as WellnessProgramStatus) : undefined; const coachId=params.coachId??""; const enrollment=["WITH","WITHOUT"].includes(params.enrollment??"")?params.enrollment??"":"";

  const where: Prisma.WellnessProgramWhereInput = {
    ...(status ? { status } : {}),
    ...(q ? { OR: [
      { name: { contains: q, mode: "insensitive" } },
      { nameBn: { contains: q, mode: "insensitive" } },
      { slug: { contains: q, mode: "insensitive" } },
      { coach: { name: { contains: q, mode: "insensitive" } } },
    ] } : {}),
  };

  const [rawPrograms, total, active, enrolled, coaches] = await Promise.all([
    mode === "data" ? db.wellnessProgram.findMany({ where, include: { coach: { select: { id: true, name: true } }, _count: { select: { enrollments: true } } }, orderBy: [{ displayOrder: "asc" }, { updatedAt: "desc" }], take: 100 }) : Promise.resolve([]),
    db.wellnessProgram.count(),
    db.wellnessProgram.count({ where: { status: "ACTIVE" } }),
    db.wellnessEnrollment.count({ where: { status: "ACTIVE" } }),
    mode === "add" ? db.user.findMany({ where: { status: "ACTIVE", isSuperAdmin: false, roles: { some: { role: { permissions: { some: { allowed: true, permission: { key: "healthcare.wellness.program.manage" } } } } } } }, select: { id: true, name: true, email: true }, orderBy: { name: "asc" }, take: 100 }) : Promise.resolve([]),
  ]); const coachMap = new Map<string, { id: string; name: string }>(); for (const item of rawPrograms) if (item.coach) coachMap.set(item.coach.id, item.coach); const coachOptions = Array.from(coachMap.values()).sort((a, b) => a.name.localeCompare(b.name)); const programs=rawPrograms.filter(item=>(!coachId||item.coach?.id===coachId)&&(!enrollment||(enrollment==="WITH"?item._count.enrollments>0:item._count.enrollments===0)));

  return (
    <>
      <PageHeader breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: locale === "bn" ? "স্বাস্থ্যসেবা" : "Healthcare" }, { label: locale === "bn" ? "সুস্থতা প্রোগ্রাম" : "Wellness programs" }]} eyebrow={locale === "bn" ? "স্বাস্থ্যসেবা" : "Healthcare"} title={locale === "bn" ? "সুস্থতা প্রোগ্রাম" : "Wellness programs"} />

      {canManage ? <ManagementModeTabs addLabel={locale === "bn" ? "প্রোগ্রাম যোগ করুন" : "Add program"} baseHref="/admin/healthcare/programs" dataLabel={locale === "bn" ? "প্রোগ্রাম" : "Programs"} mode={mode} /> : null}
      {params.error ? <div className="form-alert error">{params.error}</div> : null}
      {params.success ? <div className="form-alert success">{params.success}</div> : null}

      <div className="wellness-directory-layout">
        {mode === "data" ? (
          <>
          <section className="metric-grid metric-grid-four">
            <MetricCard helper={locale === "bn" ? "সব রেকর্ড" : "All records"} icon="heart" label={locale === "bn" ? "প্রোগ্রাম" : "Programs"} tone="health" value={String(total)} />
            <MetricCard helper={locale === "bn" ? "সদস্যদের জন্য চালু" : "Available to members"} icon="activity" label={locale === "bn" ? "সক্রিয়" : "Active"} tone="success" value={String(active)} />
            <MetricCard helper={locale === "bn" ? "বর্তমান অংশগ্রহণ" : "Current participation"} icon="users" label={locale === "bn" ? "অংশগ্রহণকারী" : "Enrollments"} tone="learning" value={String(enrolled)} />
            <MetricCard helper={locale === "bn" ? "বর্তমান ফিল্টার" : "Current filter"} icon="search" label={locale === "bn" ? "দেখানো হচ্ছে" : "Listed"} value={String(programs.length)} />
          </section>
          <section className="filter-panel healthcare-filter-panel wellness-filter-panel"><WellnessProgramFilters coaches={coachOptions} initialCoachId={coachId} initialEnrollment={enrollment} initialQuery={q} initialStatus={status ?? ""} locale={locale} /></section>
          <SectionCard title={locale === "bn" ? "প্রোগ্রাম ডেটা" : "Program data"}>
            <div className="data-table-wrap"><table className="data-table"><thead><tr><th>{locale === "bn" ? "প্রোগ্রাম" : "Program"}</th><th>{locale === "bn" ? "কোচ" : "Coach"}</th><th>{locale === "bn" ? "সময়কাল" : "Duration"}</th><th>{locale === "bn" ? "সদস্য" : "Members"}</th><th>{locale === "bn" ? "স্ট্যাটাস" : "Status"}</th><th>{locale === "bn" ? "অ্যাকশন" : "Action"}</th></tr></thead><tbody>
              {programs.map((program) => <tr key={program.id}><td><strong>{locale === "bn" ? program.nameBn || program.name : program.name}</strong><span>{program.slug}</span></td><td>{program.coach?.name ?? "—"}</td><td>{program.durationDays} {locale === "bn" ? "দিন" : "days"}</td><td>{program._count.enrollments}</td><td><StatusBadge tone={statusTone(program.status)}>{program.status}</StatusBadge></td><td><ButtonLink href={`/admin/healthcare/programs/${program.id}`} variant="secondary">{locale === "bn" ? "ম্যানেজ" : "Manage"}</ButtonLink></td></tr>)}
              {!programs.length ? <tr><td colSpan={6}>{locale === "bn" ? "কোনো প্রোগ্রাম পাওয়া যায়নি।" : "No program matches the current filters."}</td></tr> : null}
            </tbody></table></div>
          </SectionCard>
        </>
      ) : (
        <SectionCard title={locale === "bn" ? "নতুন প্রোগ্রাম" : "Add program"}>
          <form action="/api/admin/healthcare/programs" className="panel-form wellness-create-form" method="post">
            <div className="form-grid wellness-create-grid">
              <label><span>Name (English)</span><input maxLength={140} name="name" required /></label><label><span>নাম (বাংলা)</span><input maxLength={140} name="nameBn" /></label><label><span>Slug</span><input maxLength={100} name="slug" placeholder="healthy-weight" /></label><label><span>{locale === "bn" ? "সময়কাল (দিন)" : "Duration (days)"}</span><input defaultValue={30} max={3650} min={1} name="durationDays" type="number" /></label>
              <label className="wellness-create-coach"><span>{locale === "bn" ? "কোচ" : "Coach"}</span><select defaultValue="" name="coachUserId"><option value="">{locale === "bn" ? "পরে নির্বাচন করুন" : "Assign later"}</option>{coaches.map((coach) => <option key={coach.id} value={coach.id}>{coach.name}{coach.email ? ` · ${coach.email}` : ""}</option>)}</select></label>
              <label className="wellness-create-summary"><span>Summary (English)</span><textarea maxLength={500} name="summary" rows={3} /></label><label className="wellness-create-summary"><span>সারাংশ (বাংলা)</span><textarea maxLength={500} name="summaryBn" rows={3} /></label>
            </div>
            <div className="wellness-create-actions"><label className="form-checkbox"><input name="allowSelfEnrollment" type="checkbox" value="true" /><span>{locale === "bn" ? "সদস্য নিজে থেকে যোগ দিতে পারবে" : "Allow member self-enrollment"}</span></label><button className="ui-button ui-button-primary" type="submit">{locale === "bn" ? "প্রোগ্রাম তৈরি" : "Add program"}</button></div>
          </form>
        </SectionCard>
        )}
      </div>
    </>
  );
}
