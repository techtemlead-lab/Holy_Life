import Link from "next/link";
import type { Prisma, WellnessProgramStatus } from "@/generated/prisma/client";
import { ButtonLink, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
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
  searchParams: Promise<{ q?: string; status?: string; error?: string; success?: string }>;
}) {
  const [session, preferences, params] = await Promise.all([
    requirePermission("healthcare.wellness.program.view", "/admin/healthcare/programs"),
    getUiPreferences(),
    searchParams,
  ]);
  const locale = preferences.locale;
  const q = (params.q ?? "").trim().slice(0, 120);
  const status = STATUSES.includes(params.status as (typeof STATUSES)[number])
    ? (params.status as WellnessProgramStatus)
    : undefined;
  const where: Prisma.WellnessProgramWhereInput = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { nameBn: { contains: q, mode: "insensitive" } },
            { slug: { contains: q, mode: "insensitive" } },
            { coach: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [programs, total, active, enrolled, coaches] = await Promise.all([
    db.wellnessProgram.findMany({
      where,
      include: { coach: { select: { id: true, name: true } }, _count: { select: { enrollments: true } } },
      orderBy: [{ displayOrder: "asc" }, { updatedAt: "desc" }],
      take: 100,
    }),
    db.wellnessProgram.count(),
    db.wellnessProgram.count({ where: { status: "ACTIVE" } }),
    db.wellnessEnrollment.count({ where: { status: "ACTIVE" } }),
    db.user.findMany({
      where: {
        status: "ACTIVE",
        isSuperAdmin: false,
        roles: {
          some: {
            role: {
              permissions: {
                some: { allowed: true, permission: { key: "healthcare.wellness.program.manage" } },
              },
            },
          },
        },
      },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
      take: 100,
    }),
  ]);
  const canManage = hasPermission(session.user, "healthcare.wellness.program.manage");

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: locale === "bn" ? "স্বাস্থ্যসেবা" : "Healthcare" }, { label: locale === "bn" ? "সুস্থতা প্রোগ্রাম" : "Wellness programs" }]}
        description={locale === "bn" ? "কোচ-নির্দেশিত প্রোগ্রাম, সদস্য অ্যাসাইনমেন্ট ও অগ্রগতি এক জায়গা থেকে পরিচালনা করুন।" : "Manage coach-led programs, member assignments and progress from one workspace."}
        eyebrow={locale === "bn" ? "স্বাস্থ্যসেবা" : "Healthcare"}
        title={locale === "bn" ? "সুস্থতা প্রোগ্রাম" : "Wellness programs"}
      />
      {params.error ? <div className="form-alert error">{params.error}</div> : null}
      {params.success ? <div className="form-alert success">{params.success}</div> : null}

      <section className="metric-grid metric-grid-four">
        <MetricCard helper={locale === "bn" ? "সব রেকর্ড" : "All records"} icon="heart" label={locale === "bn" ? "প্রোগ্রাম" : "Programs"} tone="health" value={String(total)} />
        <MetricCard helper={locale === "bn" ? "সদস্যদের জন্য চালু" : "Available to members"} icon="activity" label={locale === "bn" ? "সক্রিয়" : "Active"} tone="success" value={String(active)} />
        <MetricCard helper={locale === "bn" ? "বর্তমান অংশগ্রহণ" : "Current participation"} icon="users" label={locale === "bn" ? "অংশগ্রহণকারী" : "Enrollments"} tone="learning" value={String(enrolled)} />
        <MetricCard helper={locale === "bn" ? "বর্তমান ফিল্টার" : "Current filter"} icon="search" label={locale === "bn" ? "দেখানো হচ্ছে" : "Listed"} value={String(programs.length)} />
      </section>

      <section className="filter-panel">
        <form className="filter-inline-form" method="get">
          <div className="filter-search-field"><span>⌕</span><input defaultValue={q} name="q" placeholder={locale === "bn" ? "নাম, স্লাগ বা কোচ" : "Name, slug or coach"} /></div>
          <select defaultValue={status ?? ""} name="status">
            <option value="">{locale === "bn" ? "সব স্ট্যাটাস" : "All statuses"}</option>
            {STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <button className="ui-button ui-button-secondary" type="submit">{locale === "bn" ? "ফিল্টার" : "Filter"}</button>
          <Link className="ui-button ui-button-quiet" href="/admin/healthcare/programs">{locale === "bn" ? "রিসেট" : "Reset"}</Link>
        </form>
      </section>

      <div className={canManage ? "admin-two-column admin-two-column-wide" : undefined}>
        <SectionCard title={locale === "bn" ? "প্রোগ্রাম তালিকা" : "Program directory"} description={locale === "bn" ? "প্রতিটি প্রোগ্রাম খুলে সদস্য, কোচ ও অগ্রগতি পরিচালনা করুন।" : "Open a program to manage participants, coach and progress."}>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead><tr><th>{locale === "bn" ? "প্রোগ্রাম" : "Program"}</th><th>{locale === "bn" ? "কোচ" : "Coach"}</th><th>{locale === "bn" ? "সময়কাল" : "Duration"}</th><th>{locale === "bn" ? "সদস্য" : "Members"}</th><th>{locale === "bn" ? "স্ট্যাটাস" : "Status"}</th><th>{locale === "bn" ? "অ্যাকশন" : "Action"}</th></tr></thead>
              <tbody>
                {programs.map((program) => (
                  <tr key={program.id}>
                    <td><strong>{locale === "bn" ? program.nameBn || program.name : program.name}</strong><span>{program.slug}</span></td>
                    <td>{program.coach?.name ?? "—"}</td>
                    <td>{program.durationDays} {locale === "bn" ? "দিন" : "days"}</td>
                    <td>{program._count.enrollments}</td>
                    <td><StatusBadge tone={statusTone(program.status)}>{program.status}</StatusBadge></td>
                    <td><ButtonLink href={`/admin/healthcare/programs/${program.id}`} variant="secondary">{locale === "bn" ? "ম্যানেজ" : "Manage"}</ButtonLink></td>
                  </tr>
                ))}
                {programs.length === 0 ? <tr><td colSpan={6}>{locale === "bn" ? "কোনো প্রোগ্রাম পাওয়া যায়নি।" : "No program matches the current filters."}</td></tr> : null}
              </tbody>
            </table>
          </div>
        </SectionCard>

        {canManage ? (
          <SectionCard title={locale === "bn" ? "নতুন প্রোগ্রাম" : "Create program"} description={locale === "bn" ? "প্রথমে Draft হিসেবে তৈরি করে পরে Active করুন।" : "Create as a draft first, then activate when content is ready."}>
            <form action="/api/admin/healthcare/programs" className="panel-form" method="post">
              <div className="form-grid">
                <label><span>Name (English)</span><input maxLength={140} name="name" required /></label>
                <label><span>নাম (বাংলা)</span><input maxLength={140} name="nameBn" /></label>
                <label><span>Slug</span><input maxLength={100} name="slug" placeholder="healthy-weight" /></label>
                <label><span>{locale === "bn" ? "সময়কাল (দিন)" : "Duration (days)"}</span><input defaultValue={30} max={3650} min={1} name="durationDays" type="number" /></label>
                <label className="span-2"><span>{locale === "bn" ? "কোচ" : "Coach"}</span><select defaultValue="" name="coachUserId"><option value="">{locale === "bn" ? "পরে নির্বাচন করুন" : "Assign later"}</option>{coaches.map((coach) => <option key={coach.id} value={coach.id}>{coach.name}{coach.email ? ` · ${coach.email}` : ""}</option>)}</select></label>
                <label className="span-2"><span>Summary (English)</span><textarea maxLength={500} name="summary" rows={3} /></label>
                <label className="span-2"><span>সারাংশ (বাংলা)</span><textarea maxLength={500} name="summaryBn" rows={3} /></label>
              </div>
              <label className="form-checkbox"><input name="allowSelfEnrollment" type="checkbox" value="true" /><span>{locale === "bn" ? "সদস্য নিজে থেকে যোগ দিতে পারবে" : "Allow member self-enrollment"}</span></label>
              <button className="ui-button ui-button-primary" type="submit">{locale === "bn" ? "প্রোগ্রাম তৈরি" : "Create program"}</button>
            </form>
          </SectionCard>
        ) : null}
      </div>
    </>
  );
}
