import type { Prisma, WellnessProgramStatus } from "@/generated/prisma/client";
import {
  ButtonLink,
  ManagementModeTabs,
  MetricCard,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { WellnessProgramFilters } from "@/components/wellness/wellness-program-filters";
import { requirePermission } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";
import {
  hasBroadWellnessScope,
  wellnessProgramAccessWhere,
} from "@/lib/wellness/operations";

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
  searchParams: Promise<{
    q?: string;
    status?: string;
    coachId?: string;
    enrollment?: string;
    error?: string;
    success?: string;
    view?: string;
  }>;
}) {
  const [session, preferences, params] = await Promise.all([
    requirePermission("healthcare.wellness.program.view", "/admin/healthcare/programs"),
    getUiPreferences(),
    searchParams,
  ]);

  const locale = preferences.locale;
  const canManage = hasPermission(session.user, "healthcare.wellness.program.manage");
  const canManageAll = canManage && hasBroadWellnessScope(session.user, "healthcare.wellness.program.manage");
  const mode = canManage && (params.view === "add" || Boolean(params.error)) ? "add" : "data";
  const q = (params.q ?? "").trim().slice(0, 120);
  const status = STATUSES.includes(params.status as (typeof STATUSES)[number])
    ? (params.status as WellnessProgramStatus)
    : undefined;
  const coachId = (params.coachId ?? "").trim().slice(0, 64);
  const enrollment = ["WITH", "WITHOUT"].includes(params.enrollment ?? "") ? params.enrollment ?? "" : "";
  const accessWhere = wellnessProgramAccessWhere(session.user);

  const filteredWhere: Prisma.WellnessProgramWhereInput = {
    AND: [
      accessWhere,
      status ? { status } : {},
      coachId ? { coachUserId: coachId } : {},
      enrollment === "WITH"
        ? { enrollments: { some: {} } }
        : enrollment === "WITHOUT"
          ? { enrollments: { none: {} } }
          : {},
      q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { nameBn: { contains: q, mode: "insensitive" } },
              { slug: { contains: q, mode: "insensitive" } },
              { coach: { name: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {},
    ],
  };

  const coachSourcePromise = mode === "data"
    ? db.wellnessProgram.findMany({
        where: accessWhere,
        select: { coach: { select: { id: true, name: true } } },
        orderBy: { updatedAt: "desc" },
        take: 200,
      })
    : Promise.resolve([]);

  const createCoachPromise = mode === "add" && canManage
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

  const [programs, total, active, activeEnrollments, pausedEnrollments, coachSource, coaches] = await Promise.all([
    mode === "data"
      ? db.wellnessProgram.findMany({
          where: filteredWhere,
          include: {
            coach: { select: { id: true, name: true } },
            _count: { select: { enrollments: true, milestones: true } },
          },
          orderBy: [{ displayOrder: "asc" }, { updatedAt: "desc" }],
          take: 100,
        })
      : Promise.resolve([]),
    db.wellnessProgram.count({ where: accessWhere }),
    db.wellnessProgram.count({ where: { AND: [accessWhere, { status: "ACTIVE" }] } }),
    db.wellnessEnrollment.count({ where: { status: "ACTIVE", pausedAt: null, program: { is: accessWhere } } }),
    db.wellnessEnrollment.count({ where: { status: "ACTIVE", pausedAt: { not: null }, program: { is: accessWhere } } }),
    coachSourcePromise,
    createCoachPromise,
  ]);

  const coachMap = new Map<string, { id: string; name: string }>();
  for (const item of coachSource) {
    if (item.coach) coachMap.set(item.coach.id, item.coach);
  }
  const coachOptions = Array.from(coachMap.values()).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: locale === "bn" ? "স্বাস্থ্যসেবা" : "Healthcare" },
          { label: locale === "bn" ? "সুস্থতা প্রোগ্রাম" : "Wellness programs" },
        ]}
        eyebrow={locale === "bn" ? "স্বাস্থ্যসেবা" : "Healthcare"}
        title={locale === "bn" ? "সুস্থতা প্রোগ্রাম" : "Wellness programs"}
        description={locale === "bn"
          ? "প্রোগ্রাম, কোচ, অংশগ্রহণকারী, মাইলস্টোন এবং নিয়মিত চেক-ইন এক জায়গা থেকে পরিচালনা করুন।"
          : "Manage programs, coaches, participants, milestones, and recurring check-ins from one workspace."}
      />

      {canManage ? (
        <ManagementModeTabs
          addLabel={locale === "bn" ? "প্রোগ্রাম যোগ করুন" : "Add program"}
          baseHref="/admin/healthcare/programs"
          dataLabel={locale === "bn" ? "প্রোগ্রাম" : "Programs"}
          mode={mode}
        />
      ) : null}
      {params.error ? <div className="form-alert error">{params.error}</div> : null}
      {params.success ? <div className="form-alert success">{params.success}</div> : null}

      <div className="wellness-directory-layout">
        {mode === "data" ? (
          <>
            <section className="metric-grid metric-grid-four wellness-directory-metrics">
              <MetricCard helper={locale === "bn" ? "অ্যাক্সেসযোগ্য" : "Accessible"} icon="heart" label={locale === "bn" ? "প্রোগ্রাম" : "Programs"} tone="health" value={String(total)} />
              <MetricCard helper={locale === "bn" ? "সদস্যদের জন্য চালু" : "Available to members"} icon="activity" label={locale === "bn" ? "সক্রিয়" : "Active"} tone="success" value={String(active)} />
              <MetricCard helper={locale === "bn" ? "বর্তমান অংশগ্রহণ" : "Current participation"} icon="users" label={locale === "bn" ? "সক্রিয় সদস্য" : "Active members"} tone="learning" value={String(activeEnrollments)} />
              <MetricCard helper={locale === "bn" ? "ফলো-আপ অপেক্ষমাণ" : "Follow-up state"} icon="activity" label={locale === "bn" ? "বিরতিতে" : "Paused"} tone="warning" value={String(pausedEnrollments)} />
            </section>

            <section className="filter-panel healthcare-filter-panel wellness-filter-panel">
              <WellnessProgramFilters
                coaches={coachOptions}
                initialCoachId={coachId}
                initialEnrollment={enrollment}
                initialQuery={q}
                initialStatus={status ?? ""}
                locale={locale}
              />
            </section>

            <SectionCard
              title={locale === "bn" ? "প্রোগ্রাম ডিরেক্টরি" : "Program directory"}
              description={locale === "bn" ? "প্রোগ্রাম খুলে প্ল্যান, সদস্য, অগ্রগতি এবং চেক-ইন পরিচালনা করুন।" : "Open a program to manage its plan, participants, progress, and check-ins."}
            >
              <div className="data-table-wrap">
                <Table className="data-table wellness-program-table">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>{locale === "bn" ? "প্রোগ্রাম" : "Program"}</TableHead>
                      <TableHead>{locale === "bn" ? "কোচ" : "Coach"}</TableHead>
                      <TableHead>{locale === "bn" ? "প্ল্যান" : "Plan"}</TableHead>
                      <TableHead>{locale === "bn" ? "সদস্য" : "Members"}</TableHead>
                      <TableHead>{locale === "bn" ? "স্ট্যাটাস" : "Status"}</TableHead>
                      <TableHead>{locale === "bn" ? "অ্যাকশন" : "Action"}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {programs.map((program) => (
                      <TableRow key={program.id}>
                        <TableCell>
                          <strong>{locale === "bn" ? program.nameBn || program.name : program.name}</strong>
                          <span>{program.slug}</span>
                        </TableCell>
                        <TableCell>{program.coach?.name ?? "—"}</TableCell>
                        <TableCell>
                          <strong>{program.durationDays} {locale === "bn" ? "দিন" : "days"}</strong>
                          <span>{Number(program.price) > 0 ? formatMoney(program.price, program.currency) : (locale === "bn" ? "ফ্রি" : "Free")}</span>
                          <span>{program._count.milestones} {locale === "bn" ? "মাইলস্টোন" : "milestones"}</span>
                        </TableCell>
                        <TableCell>{program._count.enrollments}</TableCell>
                        <TableCell><StatusBadge tone={statusTone(program.status)}>{program.status}</StatusBadge></TableCell>
                        <TableCell>
                          <ButtonLink href={`/admin/healthcare/programs/${program.id}`} variant="secondary">
                            {locale === "bn" ? "খুলুন" : "Open"}
                          </ButtonLink>
                        </TableCell>
                      </TableRow>
                    ))}
                    {!programs.length ? (
                      <TableRow className="hover:bg-transparent"><TableCell colSpan={6}>{locale === "bn" ? "কোনো প্রোগ্রাম পাওয়া যায়নি।" : "No program matches the current filters."}</TableCell></TableRow>
                    ) : null}
                  </TableBody>
                </Table>
              </div>
            </SectionCard>
          </>
        ) : (
          <SectionCard
            title={locale === "bn" ? "নতুন প্রোগ্রাম" : "Add program"}
            description={locale === "bn" ? "প্রোগ্রামের পরিচিতি, সময়সীমা, কোচ এবং সদস্য নির্দেশনা নির্ধারণ করুন।" : "Set the program identity, timeline, coach, and member-facing guidance."}
          >
            <form action="/api/admin/healthcare/programs" className="panel-form wellness-create-form" method="post">
              <div className="form-grid wellness-create-grid">
                <label><span>Name (English)</span><input maxLength={140} name="name" required /></label>
                <label><span>নাম (বাংলা)</span><input maxLength={140} name="nameBn" /></label>
                <label><span>Slug</span><input maxLength={100} name="slug" placeholder="healthy-weight" /></label>
                <label><span>{locale === "bn" ? "সময়কাল (দিন)" : "Duration (days)"}</span><input defaultValue={30} max={3650} min={1} name="durationDays" type="number" /></label>
                <label><span>{locale === "bn" ? "শুরুর তারিখ" : "Start date"}</span><input name="startDate" type="date" /></label>
                <label><span>{locale === "bn" ? "শেষ তারিখ" : "End date"}</span><input name="endDate" type="date" /></label>
                <label><span>{locale === "bn" ? "চেক-ইন ব্যবধান (দিন)" : "Check-in cadence (days)"}</span><input defaultValue={7} max={365} min={1} name="checkInCadenceDays" type="number" /></label>
                <label><span>{locale === "bn" ? "প্রোগ্রাম ফি" : "Program fee"}</span><input defaultValue="0.00" min="0" name="price" step="0.01" type="number" /></label>
                <label><span>{locale === "bn" ? "মুদ্রা" : "Currency"}</span><input defaultValue="BDT" maxLength={3} name="currency" pattern="[A-Za-z]{3}" /></label>
                <label className="wellness-create-coach"><span>{locale === "bn" ? "কোচ" : "Coach"}</span><select defaultValue="" name="coachUserId"><option value="">{locale === "bn" ? "পরে নির্বাচন করুন" : "Assign later"}</option>{coaches.map((coach) => <option key={coach.id} value={coach.id}>{coach.name}{coach.email ? ` · ${coach.email}` : ""}</option>)}</select></label>
                <label className="wellness-create-summary"><span>Summary (English)</span><textarea maxLength={500} name="summary" rows={3} /></label>
                <label className="wellness-create-summary"><span>সারাংশ (বাংলা)</span><textarea maxLength={500} name="summaryBn" rows={3} /></label>
                <label className="wellness-create-description"><span>Description / member guidance (English)</span><textarea maxLength={5000} name="description" rows={5} /></label>
                <label className="wellness-create-description"><span>বিস্তারিত / সদস্য নির্দেশনা (বাংলা)</span><textarea maxLength={5000} name="descriptionBn" rows={5} /></label>
              </div>
              <div className="wellness-create-actions">
                <label className="form-checkbox"><input name="allowSelfEnrollment" type="checkbox" value="true" /><span>{locale === "bn" ? "সদস্য নিজে থেকে যোগ দিতে পারবে" : "Allow member self-enrollment"}</span></label>
                <button className="ui-button ui-button-primary" type="submit">{locale === "bn" ? "প্রোগ্রাম তৈরি" : "Add program"}</button>
              </div>
            </form>
          </SectionCard>
        )}
      </div>
    </>
  );
}
