import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthAlert, AuthShell } from "@/components/auth/auth-shell";
import { DemoLoginPanel } from "@/components/auth/demo-login-panel";
import { PasswordInput } from "@/components/auth/password-input";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icon";
import { ButtonLink, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import {
  DashboardAreaChart,
  DashboardBarChart,
  DashboardDonutChart,
  DashboardFlowChart,
} from "@/components/ui/dashboard-charts";
import {
  addDaysToDateInput,
  dateInputToUtc,
  todayInDhaka,
  utcDateToInput,
} from "@/lib/appointments/time";
import { getDemoLoginCredentials } from "@/lib/auth/demo-credentials";
import { getCurrentSession, isAdminUser } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import {
  auditBadgeVariant,
  formatAuditTimeDhaka,
} from "@/lib/dashboard/activity-audit-utils";
import { getPlatformEarningsSummary } from "@/lib/dashboard/earnings";
import { db } from "@/lib/db";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";
import { hiddenNavigationHrefs } from "@/lib/navigation/runtime";
import { operationsSnapshot } from "@/lib/operations/queries";
import { cn } from "@/lib/utils";

export default async function SuperAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; returnTo?: string }>;
}) {
  const params = await searchParams;
  const { locale } = await getUiPreferences();
  const session = await getCurrentSession();

  if (!session) {
    const returnTo =
      params.returnTo?.startsWith("/super-admin") && !params.returnTo.startsWith("//")
        ? params.returnTo
        : "/super-admin";
    const demoAccounts = getDemoLoginCredentials("super-admin");

    return (
      <AuthShell
        eyebrow={uiText(locale, "auth.ownerOnly")}
        title={uiText(locale, "auth.superAdminSignIn")}
        description={uiText(locale, "auth.ownerSignInDescription")}
        footer={
          <p>
            {uiText(locale, "auth.adminSignIn")}{" "}
            <Link href="/admin-login">{uiText(locale, "auth.openAdmin")}</Link> ·{" "}
            {uiText(locale, "auth.memberAccount")}{" "}
            <Link href="/login">{uiText(locale, "auth.memberSignIn")}</Link>
          </p>
        }
      >
        {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
        <form action="/api/super-admin/login" className="auth-form" method="post">
          <input name="returnTo" type="hidden" value={returnTo} />
          <label className="auth-field">
            <span>{uiText(locale, "auth.superAdminEmail")}</span>
            <input
              autoComplete="username"
              maxLength={254}
              name="email"
              placeholder={uiText(locale, "auth.superAdminEmail")}
              required
              type="email"
            />
          </label>
          <PasswordInput
            autoComplete="current-password"
            label={uiText(locale, "auth.superAdminPassword")}
            name="password"
            placeholder={uiText(locale, "auth.ownerPasswordPlaceholder")}
          />
          <p className="auth-field-help">{uiText(locale, "auth.ownerCredentialHelp")}</p>
          <button className="public-primary-button auth-submit" type="submit">
            {uiText(locale, "auth.openSuperAdmin")}
          </button>
        </form>
        {demoAccounts.length > 0 ? <DemoLoginPanel accounts={demoAccounts} locale={locale} surface="super-admin" /> : null}
      </AuthShell>
    );
  }

  if (!session.user.isSuperAdmin) {
    redirect(
      isAdminUser(session.user)
        ? "/admin?error=owner-access-required"
        : "/dashboard?error=owner-access-required",
    );
  }

  const today = todayInDhaka();
  const windowDates = Array.from({ length: 7 }, (_, i) => addDaysToDateInput(today, i - 2));
  const windowStartUtc = dateInputToUtc(windowDates[0]);
  const windowEndUtc = dateInputToUtc(windowDates[windowDates.length - 1]);

  const [
    activeUsers,
    activeAdmins,
    suspendedAdmins,
    adminRoleCount,
    activeDoctors,
    activePatients,
    pendingAppointments,
    totalAppointments,
    signedPrescriptions,
    draftPrescriptions,
    activeProducts,
    openOrders,
    openRefunds,
    publishedCourses,
    activeEnrollments,
    certificates,
    publishedPages,
    publishedArticles,
    reviewArticles,
    draftAndScheduledArticles,
    openSupportTickets,
    pendingPayments,
    verifiedRevenueAgg,
    auditCount,
    recentAudit,
    publicHidden,
    dashboardHidden,
    adminHidden,
    operations,
    platformEarnings,
    windowAppointments,
  ] = await Promise.all([
    db.user.count({ where: { status: "ACTIVE" } }),
    db.user.count({
      where: {
        isSuperAdmin: false,
        status: "ACTIVE",
        roles: { some: { role: { isAdminRole: true } } },
      },
    }),
    db.user.count({
      where: {
        isSuperAdmin: false,
        status: "SUSPENDED",
        roles: { some: { role: { isAdminRole: true } } },
      },
    }),
    db.role.count({ where: { isAdminRole: true, status: "ACTIVE" } }),
    db.doctorProfile.count({ where: { status: "ACTIVE" } }),
    db.patientProfile.count({ where: { status: "ACTIVE" } }),
    db.appointment.count({ where: { status: "PENDING" } }),
    db.appointment.count(),
    db.prescription.count({ where: { status: "SIGNED" } }),
    db.prescription.count({ where: { status: "DRAFT" } }),
    db.product.count({ where: { status: "ACTIVE" } }),
    db.commerceOrder.count({
      where: {
        status: { in: ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED"] },
      },
    }),
    db.refundRequest.count({
      where: { status: { in: ["REQUESTED", "APPROVED"] } },
    }),
    db.course.count({ where: { status: "PUBLISHED" } }),
    db.courseEnrollment.count({ where: { status: "ACTIVE" } }),
    db.courseCertificate.count(),
    db.websitePage.count({ where: { status: "PUBLISHED" } }),
    db.blogPost.count({ where: { status: "PUBLISHED" } }),
    db.blogPost.count({ where: { status: "REVIEW" } }),
    db.blogPost.count({ where: { status: { in: ["DRAFT", "SCHEDULED"] } } }),
    db.supportTicket.count({
      where: {
        status: { in: ["OPEN", "IN_PROGRESS", "WAITING_ON_USER"] },
      },
    }),
    db.paymentTransaction.count({ where: { status: "PENDING" } }),
    db.paymentAccount.aggregate({
      _sum: { paidAmount: true, refundedAmount: true },
    }),
    db.auditLog.count(),
    db.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        action: true,
        targetType: true,
        department: true,
        createdAt: true,
        actor: { select: { name: true } },
      },
    }),
    hiddenNavigationHrefs("PUBLIC_SITE"),
    hiddenNavigationHrefs("USER_DASHBOARD"),
    hiddenNavigationHrefs("ADMIN_PANEL"),
    operationsSnapshot(),
    getPlatformEarningsSummary(today),
    db.appointment.findMany({
      where: { appointmentDate: { gte: windowStartUtc, lte: windowEndUtc } },
      select: { appointmentDate: true, consultationMode: true, status: true },
    }),
  ]);

  const healthcareRevenue = platformEarnings.healthcareCollected;
  const commerceRevenue = platformEarnings.commerceCollected;
  const learningRevenue = platformEarnings.learningCollected;

  const ownerAppointmentBarData = windowDates.map((dateStr) => {
    const rows = windowAppointments.filter(
      (item) => utcDateToInput(item.appointmentDate) === dateStr && item.status !== "CANCELLED",
    );
    const weekday = new Date(`${dateStr}T00:00:00Z`).toLocaleDateString("en-US", {
      weekday: "short",
      timeZone: "UTC",
    });
    return {
      label: dateStr === today ? "Today" : weekday,
      sublabel: dateStr.slice(8),
      values: {
        offline: rows.filter((r) => r.consultationMode === "OFFLINE").length,
        online: rows.filter((r) => r.consultationMode === "ONLINE").length,
      },
    };
  });

  const hiddenNavigationCount =
    publicHidden.size + dashboardHidden.size + adminHidden.size;
  const continuityEvidence =
    Number(Boolean(operations.latestBackup)) +
    Number(Boolean(operations.latestRestoreTest));
  const netVerifiedRevenue = Math.max(
    0,
    Number(verifiedRevenueAgg._sum.paidAmount ?? 0) - Number(verifiedRevenueAgg._sum.refundedAmount ?? 0),
  );

  const ownerKpis: Array<{
    label: string;
    value: string;
    helper: string;
    href: string;
    icon: IconName;
  }> = [
    {
      label: "All accounts & RBAC roles",
      value: `${activeUsers} / ${adminRoleCount}`,
      helper: `${activeAdmins} active staff · full ALL scope`,
      href: "/super-admin/administration/roles",
      icon: "shield",
    },
    {
      label: "Clinical volume",
      value: String(totalAppointments),
      helper: `${activeDoctors} doctors · ${activePatients} patients · ${signedPrescriptions} signed Rx`,
      href: "/admin/healthcare/appointments",
      icon: "doctor",
    },
    {
      label: "Net verified revenue",
      value: formatMoney(netVerifiedRevenue, "BDT"),
      helper: `${pendingPayments} payment review${pendingPayments === 1 ? "" : "s"} pending`,
      href: "/admin/finance/transactions",
      icon: "activity",
    },
    {
      label: "Audit & backup posture",
      value: String(auditCount),
      helper: `Continuity evidence ${continuityEvidence}/2 · ${openSupportTickets} open support`,
      href: "/super-admin/audit",
      icon: "file",
    },
  ];

  return (
    <div className="admin-page summary-dashboard owner-summary-dashboard space-y-5">
      <PageHeader
        breadcrumbs={[{ label: "Super Admin" }, { label: "System overview" }]}
        description="Live owner command center across all Holy Life data, RBAC roles, healthcare, commerce, learning, and controls."
        title="System overview"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/super-admin/administration/roles" icon="shield" variant="secondary">
              RBAC roles
            </ButtonLink>
            <ButtonLink href="/super-admin/administration/users" icon="users" variant="secondary">
              All users
            </ButtonLink>
            <ButtonLink href="/super-admin/administration/admins/create" icon="users">
              Create admin
            </ButtonLink>
          </div>
        }
      />

      <section aria-label="Owner platform telemetry" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {ownerKpis.map((item) => (
          <Link className="group block focus:outline-none" href={item.href} key={item.label}>
            <Card className="flex h-full items-center gap-3.5 p-4 transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-zinc-400 group-hover:shadow-sm dark:group-hover:border-zinc-600">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary text-foreground">
                <Icon name={item.icon} size={18} />
              </span>
              <div className="min-w-0 space-y-0.5">
                <span className="block truncate text-xs font-medium text-muted-foreground">{item.label}</span>
                <strong className="block text-xl font-bold tracking-tight text-foreground tabular-nums">
                  {item.value}
                </strong>
                <small className="block truncate text-[11px] text-muted-foreground">{item.helper}</small>
              </div>
            </Card>
          </Link>
        ))}
      </section>

      <section aria-label="Owner platform analytics" className="space-y-4">
        <DashboardFlowChart
          badge="Platform-wide"
          description="Live cross-department execution flow across identity, clinical care, commerce/learning, finance, and audit governance."
          steps={[
            {
              id: "users",
              label: "Identities",
              value: activeUsers,
              helper: `${adminRoleCount} RBAC roles`,
              tone: "slate",
              icon: "users",
              href: "/super-admin/administration/users",
              percent: 100,
            },
            {
              id: "clinical",
              label: "Appointments",
              value: totalAppointments,
              helper: `${pendingAppointments} pending · ${signedPrescriptions} Rx`,
              tone: "emerald",
              icon: "doctor",
              href: "/admin/healthcare/appointments",
              percent: Math.min(100, Math.round((totalAppointments / Math.max(1, activeUsers)) * 100)),
            },
            {
              id: "commerce-learning",
              label: "Orders & Courses",
              value: openOrders + activeEnrollments,
              helper: `${activeProducts} products · ${publishedCourses} courses`,
              tone: "sky",
              icon: "package",
              href: "/super-admin/departments/commerce",
              percent: Math.min(100, Math.round(((openOrders + activeEnrollments) / Math.max(1, activeUsers)) * 100)),
            },
            {
              id: "revenue",
              label: "Verified Revenue",
              value: formatMoney(netVerifiedRevenue, "BDT"),
              helper: `${pendingPayments} pending reviews`,
              tone: "amber",
              icon: "activity",
              href: "/admin/finance/transactions",
              percent: netVerifiedRevenue > 0 ? 85 : 15,
            },
            {
              id: "audit",
              label: "Audit Events",
              value: auditCount,
              helper: `Continuity ${continuityEvidence}/2`,
              tone: "violet",
              icon: "shield",
              href: "/super-admin/audit",
              percent: 100,
            },
          ]}
          title="Platform operations flow"
        />

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="xl:col-span-7">
            <DashboardBarChart
              badge="7-day platform volume"
              data={ownerAppointmentBarData}
              description="Platform-wide Offline chamber vs Online video consultations across all doctors."
              series={[
                { key: "offline", label: "Offline Chamber", fillHex: "#0f766e" },
                { key: "online", label: "Online Video", fillHex: "#0284c7" },
              ]}
              title="Healthcare consultation volume"
            />
          </div>
          <div className="xl:col-span-5">
            <DashboardDonutChart
              centerLabel="BDT Net"
              centerValue={Math.round(netVerifiedRevenue).toLocaleString("en-BD")}
              description="Verified net revenue split across Healthcare, Commerce, and Learning."
              segments={[
                {
                  label: "Healthcare",
                  value: healthcareRevenue,
                  colorHex: "#0f766e",
                  helper: `${totalAppointments} appointments`,
                },
                {
                  label: "Commerce",
                  value: commerceRevenue,
                  colorHex: "#d97706",
                  helper: `${openOrders} open orders`,
                },
                {
                  label: "Learning",
                  value: learningRevenue,
                  colorHex: "#7c3aed",
                  helper: `${activeEnrollments} active enrollments`,
                },
              ]}
              title="Verified revenue by department"
            />
          </div>
        </div>

        <Card className="border-border bg-card p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                Owner earnings &amp; revenue command
              </h3>
              <p className="text-xs text-muted-foreground">
                Real-time verified collections, monthly/daily earnings, receivables, and doctor-wise revenue leaderboard.
              </p>
            </div>
            <Link className={cn(buttonVariants({ variant: "outline", size: "sm" }))} href="/admin/analytics">
              Full analytics report
            </Link>
          </div>

          <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
              <span className="block text-xs font-medium text-muted-foreground">Net verified earnings</span>
              <strong className="mt-1 block text-xl font-bold tracking-tight tabular-nums text-foreground">
                {formatMoney(platformEarnings.netVerifiedRevenue, "BDT")}
              </strong>
              <small className="mt-0.5 block text-[11px] text-muted-foreground">
                Gross {formatMoney(platformEarnings.grossCollected, "BDT")} · Refunded {formatMoney(platformEarnings.totalRefunded, "BDT")}
              </small>
            </div>
            <div className="rounded-xl border border-border bg-secondary/40 p-3.5">
              <span className="block text-xs font-medium text-muted-foreground">This month&apos;s earnings</span>
              <strong className="mt-1 block text-xl font-bold tracking-tight tabular-nums text-foreground">
                {formatMoney(platformEarnings.thisMonthNet, "BDT")}
              </strong>
              <small className="mt-0.5 block text-[11px] text-muted-foreground">Verified net this month</small>
            </div>
            <div className="rounded-xl border border-border bg-secondary/40 p-3.5">
              <span className="block text-xs font-medium text-muted-foreground">Today&apos;s earnings</span>
              <strong className="mt-1 block text-xl font-bold tracking-tight tabular-nums text-foreground">
                {formatMoney(platformEarnings.todayNet, "BDT")}
              </strong>
              <small className="mt-0.5 block text-[11px] text-muted-foreground">Verified today (Asia/Dhaka)</small>
            </div>
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/20">
              <span className="block text-xs font-medium text-muted-foreground">Receivable / pending</span>
              <strong className="mt-1 block text-xl font-bold tracking-tight tabular-nums text-foreground">
                {formatMoney(platformEarnings.totalOutstandingReceivable, "BDT")}
              </strong>
              <small className="mt-0.5 block text-[11px] text-muted-foreground">
                {formatMoney(platformEarnings.pendingReviewAmount, "BDT")} awaiting verification
              </small>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="xl:col-span-6">
              <DashboardAreaChart
                badge="6-month trend"
                data={platformEarnings.monthlyTrend}
                description="Verified monthly net revenue collected across all departments."
                strokeHex="#0f766e"
                title="Monthly net revenue trend"
                unit=" BDT"
              />
            </div>
            <div className="xl:col-span-6">
              <Card className="flex h-full flex-col justify-between border-border bg-card p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold tracking-tight text-foreground">Doctor-wise earnings</h4>
                    <p className="text-xs text-muted-foreground">Earned vs scheduled consultation fees per doctor.</p>
                  </div>
                  <Badge variant="secondary">{platformEarnings.topDoctorEarnings.length} doctors</Badge>
                </div>

                {platformEarnings.topDoctorEarnings.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          <th className="py-2 pr-2">Doctor</th>
                          <th className="px-2 py-2 text-right">Visits</th>
                          <th className="px-2 py-2 text-right">Scheduled</th>
                          <th className="py-2 pl-2 text-right">Earned</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {platformEarnings.topDoctorEarnings.map((doc) => (
                          <tr key={doc.doctorId}>
                            <td className="py-2 pr-2">
                              <strong className="block font-medium text-foreground">{doc.doctorName}</strong>
                              <span className="block truncate text-[11px] text-muted-foreground">{doc.specialization}</span>
                            </td>
                            <td className="px-2 py-2 text-right tabular-nums text-muted-foreground">{doc.visits}</td>
                            <td className="px-2 py-2 text-right tabular-nums text-muted-foreground">
                              {formatMoney(doc.billed, "BDT")}
                            </td>
                            <td className="py-2 pl-2 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                              {formatMoney(doc.collected, "BDT")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No doctor appointment earnings recorded yet.</p>
                )}
              </Card>
            </div>
          </div>
        </Card>
      </section>

      <section aria-label="Department command cards" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-foreground">Department command</h2>
            <p className="text-xs text-muted-foreground">
              Cross-functional module health, active inventory, and quick administrative entry points.
            </p>
          </div>
          <Badge variant="secondary">7 operational areas</Badge>
        </div>

        <div className="dashboard-summary-grid owner-system-summary-grid">
          <SectionCard
            className="dashboard-summary-card dashboard-summary-access"
            description="Users, staff accounts & RBAC"
            icon="shield"
            iconTone="slate"
            title="Accounts & access"
            action={
              <ButtonLink href="/super-admin/administration/admins" variant="secondary">
                Open
              </ButtonLink>
            }
          >
            <div className="dashboard-module-stats">
              <div>
                <span>Active users</span>
                <strong>{activeUsers}</strong>
              </div>
              <div>
                <span>Active admins</span>
                <strong>{activeAdmins}</strong>
              </div>
              <div>
                <span>Admin roles</span>
                <strong>{adminRoleCount}</strong>
              </div>
            </div>
            <div className="dashboard-card-footer">
              <div className="dashboard-footer-links">
                <Link className="dashboard-footer-link" href="/super-admin/administration/roles">
                  Manage RBAC roles <span aria-hidden="true">→</span>
                </Link>
                <Link className="dashboard-footer-link" href="/super-admin/administration/users">
                  Users directory <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            className="dashboard-summary-card dashboard-summary-health"
            description="Doctors, patients & clinical queue"
            icon="heart"
            iconTone="teal"
            title="Healthcare"
            action={
              <ButtonLink href="/super-admin/departments/healthcare" variant="secondary">
                Open
              </ButtonLink>
            }
          >
            <div className="dashboard-module-stats">
              <div>
                <span>Active doctors</span>
                <strong>{activeDoctors}</strong>
              </div>
              <div>
                <span>Active patients</span>
                <strong>{activePatients}</strong>
              </div>
              <div>
                <span>Pending appointments</span>
                <strong>{pendingAppointments}</strong>
              </div>
            </div>
            <div className="dashboard-card-footer">
              <div className="dashboard-footer-meta">
                <span>{totalAppointments} total appts</span>
                <span aria-hidden="true">·</span>
                <span>{signedPrescriptions} signed · {draftPrescriptions} draft Rx</span>
              </div>
              <div className="dashboard-footer-links">
                <Link className="dashboard-footer-link" href="/admin/healthcare/schedules">
                  Schedules <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            className="dashboard-summary-card dashboard-summary-commerce"
            description="Catalog inventory, orders & refunds"
            icon="shop"
            iconTone="amber"
            title="E-commerce"
            action={
              <ButtonLink href="/super-admin/departments/commerce" variant="secondary">
                Open
              </ButtonLink>
            }
          >
            <div className="dashboard-module-stats">
              <div>
                <span>Active products</span>
                <strong>{activeProducts}</strong>
              </div>
              <div>
                <span>Open orders</span>
                <strong>{openOrders}</strong>
              </div>
              <div>
                <span>Open refunds</span>
                <strong>{openRefunds}</strong>
              </div>
            </div>
            <div className="dashboard-card-footer">
              <div className="dashboard-footer-links">
                <Link className="dashboard-footer-link" href="/admin/commerce/orders">
                  Orders <span aria-hidden="true">→</span>
                </Link>
                <Link className="dashboard-footer-link" href="/admin/commerce/products">
                  Products <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            className="dashboard-summary-card dashboard-summary-learning"
            description="Courses, cohorts & certificates"
            icon="learning"
            iconTone="violet"
            title="Course & learning"
            action={
              <ButtonLink href="/super-admin/departments/learning" variant="secondary">
                Open
              </ButtonLink>
            }
          >
            <div className="dashboard-module-stats">
              <div>
                <span>Published courses</span>
                <strong>{publishedCourses}</strong>
              </div>
              <div>
                <span>Active enrollments</span>
                <strong>{activeEnrollments}</strong>
              </div>
              <div>
                <span>Certificates</span>
                <strong>{certificates}</strong>
              </div>
            </div>
            <div className="dashboard-card-footer">
              <div className="dashboard-footer-links">
                <Link className="dashboard-footer-link" href="/admin/learning/courses">
                  Courses <span aria-hidden="true">→</span>
                </Link>
                <Link className="dashboard-footer-link" href="/admin/learning/enrollments">
                  Enrollments <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            className="dashboard-summary-card dashboard-summary-blog"
            description="Editorial publishing pipeline"
            icon="file"
            iconTone="sky"
            title="Blog"
            action={
              <ButtonLink href="/super-admin/departments/blog" variant="secondary">
                Open
              </ButtonLink>
            }
          >
            <div className="dashboard-module-stats">
              <div>
                <span>Published articles</span>
                <strong>{publishedArticles}</strong>
              </div>
              <div>
                <span>In review</span>
                <strong>{reviewArticles}</strong>
              </div>
              <div>
                <span>Draft / scheduled</span>
                <strong>{draftAndScheduledArticles}</strong>
              </div>
            </div>
            <div className="dashboard-card-footer">
              <div className="dashboard-footer-links">
                <Link className="dashboard-footer-link" href="/admin/blog">
                  Blog studio <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            className="dashboard-summary-card dashboard-summary-website"
            description="Public pages & site navigation"
            icon="globe"
            iconTone="cyan"
            title="Website & content"
            action={
              <ButtonLink href="/admin/website" variant="secondary">
                Open CMS
              </ButtonLink>
            }
          >
            <div className="dashboard-module-stats">
              <div>
                <span>Published pages</span>
                <strong>{publishedPages}</strong>
              </div>
              <div>
                <span>Hidden navigation</span>
                <strong>{hiddenNavigationCount}</strong>
              </div>
            </div>
            <div className="dashboard-card-footer">
              <div className="dashboard-footer-links">
                <Link className="dashboard-footer-link" href="/super-admin/control/navigation">
                  Navigation control <span aria-hidden="true">→</span>
                </Link>
                <Link className="dashboard-footer-link" href="/">
                  Public site <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            className="dashboard-summary-card dashboard-summary-operations"
            description="Support queues, payment reviews & DR telemetry"
            icon="activity"
            iconTone="emerald"
            title="Operations & assurance"
            action={
              <ButtonLink href="/admin" variant="secondary">
                Open
              </ButtonLink>
            }
          >
            <div className="dashboard-operations-row">
              <div className="dashboard-module-stats dashboard-operations-stats">
                <div>
                  <span>Open support</span>
                  <strong>
                    <span
                      aria-hidden="true"
                      className={`size-2 rounded-full ${openSupportTickets > 0 ? "bg-amber-500" : "bg-emerald-500"}`}
                    />
                    {openSupportTickets}
                  </strong>
                </div>
                <div>
                  <span>Payment reviews</span>
                  <strong>
                    <span
                      aria-hidden="true"
                      className={`size-2 rounded-full ${pendingPayments > 0 ? "bg-amber-500" : "bg-emerald-500"}`}
                    />
                    {pendingPayments}
                  </strong>
                </div>
                <div>
                  <span>Continuity evidence</span>
                  <strong>
                    <span
                      aria-hidden="true"
                      className={`size-2 rounded-full ${continuityEvidence === 2 ? "bg-emerald-500" : "bg-amber-500"}`}
                    />
                    {continuityEvidence}/2
                  </strong>
                </div>
              </div>
              <div className="dashboard-operations-status">
                <Badge
                  variant={
                    openSupportTickets === 0 && pendingPayments === 0 && continuityEvidence === 2
                      ? "success"
                      : "warning"
                  }
                >
                  {openSupportTickets === 0 && pendingPayments === 0 && continuityEvidence === 2
                    ? "All clear"
                    : "Attention needed"}
                </Badge>
              </div>
            </div>
            <div className="dashboard-card-footer">
              <div className="dashboard-footer-links">
                <Link className="dashboard-footer-link" href="/admin/support">
                  Support inbox <span aria-hidden="true">→</span>
                </Link>
                <Link className="dashboard-footer-link" href="/super-admin/backup">
                  Backup &amp; DR <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </SectionCard>
        </div>
      </section>

      <SectionCard
        className="dashboard-recent-card owner-recent-audit-card"
        title="Recent audit activity"
        description={`${auditCount} recorded event${auditCount === 1 ? "" : "s"}`}
        action={
          <ButtonLink href="/super-admin/audit" variant="quiet">
            Open audit
          </ButtonLink>
        }
      >
        <div className="dashboard-activity-list dashboard-activity-grid">
          {recentAudit.map((event) => (
            <article className="dashboard-activity-row" key={event.id}>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={auditBadgeVariant(event.action)}>
                    {event.action.replaceAll("_", " ")}
                  </Badge>
                  {event.department ? <Badge variant="outline">{event.department}</Badge> : null}
                </div>
                <strong className="block truncate text-sm font-semibold text-foreground">
                  {event.actor?.name ?? "System"} · {event.targetType}
                </strong>
              </div>
              <time className="shrink-0 rounded-md border border-border bg-secondary/50 px-2 py-1 text-[11px] font-medium tabular-nums text-muted-foreground">
                {formatAuditTimeDhaka(event.createdAt)}
              </time>
            </article>
          ))}
        </div>
      </SectionCard>

      {suspendedAdmins > 0 ? (
        <div className="dashboard-inline-notice">
          <strong>{suspendedAdmins} suspended admin account{suspendedAdmins === 1 ? "" : "s"}</strong>
          <ButtonLink href="/super-admin/administration/admins" variant="quiet">
            Review
          </ButtonLink>
        </div>
      ) : null}
    </div>
  );
}
