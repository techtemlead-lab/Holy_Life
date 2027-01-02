import Link from "next/link";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Package,
  ShoppingBag,
  Stethoscope,
  TrendingUp,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DashboardAreaChart, DashboardDonutChart } from "@/components/ui/dashboard-charts";
import { Icon, type IconName } from "@/components/ui/icon";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { dateInputToUtc, formatDisplayDate, todayInDhaka } from "@/lib/appointments/time";
import { appOrigin } from "@/lib/auth/config";
import { adminAppOrigin } from "@/lib/auth/hosts";
import { getCurrentSession, isAdminUser } from "@/lib/auth/session";
import {
  getPlatformEarningsSummary,
  type PlatformEarningsSummary,
} from "@/lib/dashboard/earnings";
import { db } from "@/lib/db";
import { getPublicMessagingProviderSettings } from "@/lib/messaging/provider-vault";
import { listGatewayRecords } from "@/lib/payments/gateway/vault";

export const dynamic = "force-dynamic";

const EMPTY_EARNINGS: PlatformEarningsSummary = {
  netVerifiedRevenue: 0,
  grossCollected: 0,
  totalRefunded: 0,
  totalBilled: 0,
  totalOutstandingReceivable: 0,
  pendingReviewAmount: 0,
  thisMonthNet: 0,
  todayNet: 0,
  healthcareCollected: 0,
  commerceCollected: 0,
  learningCollected: 0,
  monthlyTrend: [],
  topDoctorEarnings: [],
};

function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString("en-BD")}`;
}

function formatCompactBdt(amount: number): string {
  if (amount >= 1000000) return `৳${(amount / 1000000).toFixed(1)}M`;
  if (amount >= 10000) return `৳${Math.round(amount / 1000)}k`;
  return formatBdt(amount);
}

function statusTone(status: string): "success" | "warning" | "neutral" | "danger" {
  switch (status) {
    case "COMPLETED":
    case "CONFIRMED":
    case "DELIVERED":
    case "PAID":
      return "success";
    case "PENDING":
    case "PROCESSING":
    case "SHIPPED":
    case "CHECKED_IN":
      return "warning";
    case "CANCELLED":
    case "REFUNDED":
    case "NO_SHOW":
      return "danger";
    default:
      return "neutral";
  }
}

const MODULE_TONE_STYLES = {
  teal: {
    stripe: "bg-teal-600 dark:bg-teal-500",
    headerBg: "bg-teal-50/50 dark:bg-teal-950/25",
    iconBox:
      "border-teal-200/90 bg-teal-50 text-teal-700 dark:border-teal-800/70 dark:bg-teal-950/70 dark:text-teal-300",
  },
  indigo: {
    stripe: "bg-indigo-600 dark:bg-indigo-500",
    headerBg: "bg-indigo-50/50 dark:bg-indigo-950/25",
    iconBox:
      "border-indigo-200/90 bg-indigo-50 text-indigo-700 dark:border-indigo-800/70 dark:bg-indigo-950/70 dark:text-indigo-300",
  },
  sky: {
    stripe: "bg-sky-600 dark:bg-sky-500",
    headerBg: "bg-sky-50/50 dark:bg-sky-950/25",
    iconBox:
      "border-sky-200/90 bg-sky-50 text-sky-700 dark:border-sky-800/70 dark:bg-sky-950/70 dark:text-sky-300",
  },
  emerald: {
    stripe: "bg-emerald-600 dark:bg-emerald-500",
    headerBg: "bg-emerald-50/50 dark:bg-emerald-950/25",
    iconBox:
      "border-emerald-200/90 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/70 dark:text-emerald-300",
  },
  violet: {
    stripe: "bg-violet-600 dark:bg-violet-500",
    headerBg: "bg-violet-50/50 dark:bg-violet-950/25",
    iconBox:
      "border-violet-200/90 bg-violet-50 text-violet-700 dark:border-violet-800/70 dark:bg-violet-950/70 dark:text-violet-300",
  },
  amber: {
    stripe: "bg-amber-500 dark:bg-amber-400",
    headerBg: "bg-amber-50/55 dark:bg-amber-950/25",
    iconBox:
      "border-amber-200/90 bg-amber-50 text-amber-700 dark:border-amber-800/70 dark:bg-amber-950/70 dark:text-amber-300",
  },
} as const;

type ModuleTone = keyof typeof MODULE_TONE_STYLES;

function OwnerModuleCard({
  title,
  description,
  icon,
  tone,
  action,
  stats,
  links,
}: {
  title: string;
  description: string;
  icon: IconName;
  tone: ModuleTone;
  action: ReactNode;
  stats: Array<{ label: string; value: string | number; highlight?: "amber" | "emerald" }>;
  links: Array<{ label: string; href: string }>;
}) {
  const styles = MODULE_TONE_STYLES[tone];

  return (
    <Card className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-10px_rgb(15_23_42/8%)] transition-all duration-200 hover:-translate-y-0.5 hover:border-border hover:shadow-md">
      <div aria-hidden="true" className={`h-1 w-full ${styles.stripe}`} />

      <div
        className={`flex items-start justify-between gap-3 border-b border-border/65 px-5 py-4 ${styles.headerBg}`}
      >
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={`inline-flex size-10 shrink-0 items-center justify-center rounded-xl border shadow-2xs ${styles.iconBox}`}
          >
            <Icon name={icon} size={18} />
          </span>
          <div className="min-w-0 space-y-0.5">
            <h3 className="font-[family-name:var(--font-display-stack)] text-[16px] font-bold leading-snug tracking-[-0.015em] text-foreground">
              {title}
            </h3>
            <p className="text-[12.5px] leading-snug text-muted-foreground">{description}</p>
          </div>
        </div>
        <div className="shrink-0">{action}</div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="grid grid-cols-2 gap-3">
          {stats.map((stat) => (
            <div
              className={
                stat.highlight === "amber"
                  ? "rounded-xl border border-amber-200/80 bg-amber-50/55 px-3.5 py-3 dark:border-amber-900/50 dark:bg-amber-950/25"
                  : stat.highlight === "emerald"
                    ? "rounded-xl border border-emerald-200/80 bg-emerald-50/55 px-3.5 py-3 dark:border-emerald-900/50 dark:bg-emerald-950/25"
                    : "rounded-xl border border-border/70 bg-secondary/35 px-3.5 py-3"
              }
              key={stat.label}
            >
              <span className="block truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {stat.label}
              </span>
              <strong
                className={
                  stat.highlight === "amber"
                    ? "mt-1.5 block font-[family-name:var(--font-display-stack)] text-[24px] font-bold leading-none tracking-tight tabular-nums text-amber-800 dark:text-amber-300"
                    : stat.highlight === "emerald"
                      ? "mt-1.5 block font-[family-name:var(--font-display-stack)] text-[22px] font-bold leading-none tracking-tight text-emerald-700 dark:text-emerald-300"
                      : "mt-1.5 block font-[family-name:var(--font-display-stack)] text-[24px] font-bold leading-none tracking-tight tabular-nums text-foreground"
                }
              >
                {stat.value}
              </strong>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3.5">
          {links.map((link) => (
            <Link
              className="group/link inline-flex items-center gap-1 rounded-lg border border-border/80 bg-background px-2.5 py-1.5 text-[12.5px] font-semibold text-foreground shadow-2xs transition hover:border-emerald-600/50 hover:bg-emerald-50/75 hover:text-emerald-800 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
              href={link.href}
              key={link.href}
            >
              <span>{link.label}</span>
              <ArrowUpRight className="size-3.5 text-muted-foreground transition-transform group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5 group-hover/link:text-emerald-700 dark:group-hover/link:text-emerald-400" />
            </Link>
          ))}
        </div>
      </div>
    </Card>
  );
}

export default async function SuperAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; returnTo?: string }>;
}) {
  const params = await searchParams;
  const session = await getCurrentSession();

  if (!session) {
    const adminOrigin = adminAppOrigin();
    const primaryOrigin = appOrigin();
    const loginUrl =
      adminOrigin !== primaryOrigin
        ? new URL("/login", adminOrigin)
        : new URL("/admin-login", primaryOrigin);
    loginUrl.searchParams.set("mode", "super-admin");
    if (
      params.returnTo &&
      params.returnTo.startsWith("/super-admin") &&
      !params.returnTo.startsWith("//") &&
      params.returnTo !== "/super-admin"
    ) {
      loginUrl.searchParams.set("returnTo", params.returnTo);
    }
    if (params.error) {
      loginUrl.searchParams.set("error", params.error);
    }
    redirect(loginUrl.toString());
  }

  if (!session.user.isSuperAdmin) {
    redirect(
      isAdminUser(session.user)
        ? "/admin?error=owner-access-required"
        : "/dashboard?error=owner-access-required",
    );
  }

  const today = todayInDhaka();
  const todayUtc = dateInputToUtc(today);

  const [
    activeDoctors,
    totalDoctors,
    activeStaff,
    activeRoles,
    totalUsers,
    activePatients,
    totalAppointments,
    todayAppointments,
    onlineAppointments,
    pendingAppointments,
    publishedCourses,
    totalEnrollments,
    activeProducts,
    lowStockVariants,
    totalOrders,
    openOrders,
    pendingOrders,
    publishedPages,
    recentAppointments,
    recentOrders,
    messagingProviders,
    gateways,
    earnings,
  ] = await Promise.all([
    db.doctorProfile.count({ where: { status: "ACTIVE" } }),
    db.doctorProfile.count(),
    db.user.count({
      where: {
        isSuperAdmin: false,
        status: "ACTIVE",
        roles: { some: { role: { isAdminRole: true } } },
      },
    }),
    db.role.count({ where: { isAdminRole: true, status: "ACTIVE" } }),
    db.user.count(),
    db.patientProfile.count({ where: { status: "ACTIVE" } }),
    db.appointment.count(),
    db.appointment.count({
      where: {
        appointmentDate: todayUtc,
        status: { notIn: ["CANCELLED", "NO_SHOW"] },
      },
    }),
    db.appointment.count({ where: { consultationMode: "ONLINE" } }),
    db.appointment.count({ where: { status: "PENDING" } }),
    db.course.count({ where: { status: "PUBLISHED" } }),
    db.courseEnrollment.count({
      where: { status: { in: ["ACTIVE", "COMPLETED"] } },
    }),
    db.product.count({ where: { status: "ACTIVE" } }),
    db.productVariant.count({
      where: { isActive: true, stockOnHand: { lte: 5 } },
    }),
    db.commerceOrder.count(),
    db.commerceOrder.count({
      where: {
        status: { in: ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED"] },
      },
    }),
    db.commerceOrder.count({ where: { status: "PENDING" } }),
    db.websitePage.count({ where: { status: "PUBLISHED" } }),
    db.appointment.findMany({
      orderBy: [{ createdAt: "desc" }],
      take: 5,
      select: {
        id: true,
        code: true,
        patientName: true,
        appointmentDate: true,
        startTime: true,
        consultationMode: true,
        status: true,
        fee: true,
        doctor: { select: { name: true } },
      },
    }),
    db.commerceOrder.findMany({
      orderBy: [{ createdAt: "desc" }],
      take: 5,
      select: {
        id: true,
        code: true,
        customerName: true,
        grandTotal: true,
        status: true,
        paymentStatus: true,
        createdAt: true,
        _count: { select: { items: true } },
      },
    }),
    getPublicMessagingProviderSettings(),
    listGatewayRecords({ scope: "platform" }).catch(() => []),
    getPlatformEarningsSummary(today).catch(() => EMPTY_EARNINGS),
  ]);

  const activeGateways = gateways.filter((gateway) => gateway.is_active).length;
  const maxDoctorCollected = Math.max(
    1,
    ...earnings.topDoctorEarnings.map((doc) => doc.collected),
  );

  const ownerKpis: Array<{
    label: string;
    value: string;
    helper: string;
    href: string;
    icon: IconName;
    iconClass: string;
  }> = [
    {
      label: "Net Verified Revenue",
      value: formatCompactBdt(earnings.netVerifiedRevenue),
      helper: `This month ${formatBdt(earnings.thisMonthNet)} · Due ${formatBdt(earnings.totalOutstandingReceivable)}`,
      href: "/admin/commerce/orders",
      icon: "reports",
      iconClass:
        "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300",
    },
    {
      label: "Doctors / Staff / Patients",
      value: `${activeDoctors} / ${activeStaff} / ${activePatients}`,
      helper: `${totalUsers} total platform accounts`,
      href: "/admin/healthcare/doctors",
      icon: "doctor",
      iconClass:
        "border-teal-200/80 bg-teal-50 text-teal-700 dark:border-teal-800/60 dark:bg-teal-950/60 dark:text-teal-300",
    },
    {
      label: "All Appointments",
      value: String(totalAppointments),
      helper: `${onlineAppointments} online · ${pendingAppointments} pending`,
      href: "/admin/healthcare/appointments/all",
      icon: "calendar",
      iconClass:
        "border-sky-200/80 bg-sky-50 text-sky-700 dark:border-sky-800/60 dark:bg-sky-950/60 dark:text-sky-300",
    },
    {
      label: "Products & Courses",
      value: `${activeProducts} / ${publishedCourses}`,
      helper: `${totalOrders} store orders · ${totalEnrollments} learners`,
      href: "/admin/commerce/products",
      icon: "shop",
      iconClass:
        "border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300",
    },
  ];

  const healthPills = [
    {
      label: `${pendingAppointments} pending visit${pendingAppointments === 1 ? "" : "s"}`,
      href: "/admin/healthcare/appointments/pending",
      tone: pendingAppointments > 0 ? "amber" : "emerald",
      icon: Clock,
    },
    {
      label: `${pendingOrders} pending order${pendingOrders === 1 ? "" : "s"}`,
      href: "/admin/commerce/orders?status=PENDING",
      tone: pendingOrders > 0 ? "amber" : "emerald",
      icon: ShoppingBag,
    },
    {
      label: `${lowStockVariants} low stock SKU${lowStockVariants === 1 ? "" : "s"}`,
      href: "/admin/commerce/products/inventory",
      tone: lowStockVariants > 0 ? "rose" : "emerald",
      icon: Package,
    },
    {
      label: messagingProviders.email.isConfigured ? "SMTP Email active" : "SMTP not configured",
      href: "/super-admin/settings",
      tone: messagingProviders.email.isConfigured ? "emerald" : "amber",
      icon: messagingProviders.email.isConfigured ? CheckCircle2 : AlertTriangle,
    },
    {
      label:
        activeGateways > 0
          ? `${activeGateways} payment gateway${activeGateways === 1 ? "" : "s"} active`
          : "No active gateway",
      href: "/super-admin/payment-gateways",
      tone: activeGateways > 0 ? "emerald" : "amber",
      icon: activeGateways > 0 ? CheckCircle2 : AlertTriangle,
    },
  ] as const;

  const pillClasses = {
    emerald:
      "border-emerald-200/90 bg-emerald-50/75 text-emerald-800 hover:border-emerald-400 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300",
    amber:
      "border-amber-200/90 bg-amber-50/80 text-amber-800 hover:border-amber-400 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300",
    rose: "border-rose-200/90 bg-rose-50/80 text-rose-800 hover:border-rose-400 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300",
  } as const;

  return (
    <div className="admin-page summary-dashboard owner-summary-dashboard space-y-6 pb-10">
      {/* Executive Command Hero Banner with Today's Live Pulse */}
      <section className="rounded-2xl border border-border/80 bg-gradient-to-br from-card via-card to-emerald-50/55 p-5 shadow-[0_1px_2px_rgb(15_23_42/4%),0_10px_28px_-10px_rgb(15_23_42/8%)] sm:p-6 dark:to-emerald-950/25 [&_.page-header]:mb-0">
        <PageHeader
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ButtonLink href="/admin/healthcare/doctors/create" icon="doctor" variant="secondary">
                Add Doctor
              </ButtonLink>
              <ButtonLink href="/super-admin/administration/roles" icon="permission" variant="secondary">
                Roles &amp; Access
              </ButtonLink>
              <ButtonLink href="/admin/website/customize" icon="globe" variant="secondary">
                Website &amp; Theme
              </ButtonLink>
              <ButtonLink href="/admin/learning/courses/create" icon="learning">
                Publish Course
              </ButtonLink>
            </div>
          }
          breadcrumbs={[{ label: "Super Admin" }, { label: "Dashboard" }]}
          description="Live whole-site command center covering revenue, doctors, staff, patients, online appointments, store orders, courses, and website health."
          title="Super Admin Dashboard"
        />

        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-border/70 pt-4 lg:grid-cols-4">
          <div className="rounded-xl border border-border/70 bg-background/80 px-4 py-3 backdrop-blur-xs">
            <span className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
              <CalendarCheck2 className="size-3.5 text-emerald-700 dark:text-emerald-400" />
              Today
            </span>
            <strong className="mt-1 block text-[15.5px] font-bold text-foreground">
              {formatDisplayDate(today)}
            </strong>
            <small className="text-[12px] text-muted-foreground">Asia/Dhaka timezone</small>
          </div>

          <div className="rounded-xl border border-border/70 bg-background/80 px-4 py-3 backdrop-blur-xs">
            <span className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
              <TrendingUp className="size-3.5 text-emerald-700 dark:text-emerald-400" />
              Today&apos;s Revenue
            </span>
            <strong className="mt-1 block font-[family-name:var(--font-display-stack)] text-[20px] font-bold tabular-nums text-foreground">
              {formatBdt(earnings.todayNet)}
            </strong>
            <small className="text-[12px] text-muted-foreground">
              This month: {formatBdt(earnings.thisMonthNet)}
            </small>
          </div>

          <div className="rounded-xl border border-border/70 bg-background/80 px-4 py-3 backdrop-blur-xs">
            <span className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Stethoscope className="size-3.5 text-sky-700 dark:text-sky-400" />
              Today&apos;s Visits
            </span>
            <strong className="mt-1 block font-[family-name:var(--font-display-stack)] text-[20px] font-bold tabular-nums text-foreground">
              {todayAppointments}
            </strong>
            <small className="text-[12px] text-muted-foreground">
              {pendingAppointments} pending confirmation
            </small>
          </div>

          <div className="rounded-xl border border-border/70 bg-background/80 px-4 py-3 backdrop-blur-xs">
            <span className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
              <ShoppingBag className="size-3.5 text-amber-700 dark:text-amber-400" />
              Store &amp; Learning
            </span>
            <strong className="mt-1 block font-[family-name:var(--font-display-stack)] text-[20px] font-bold tabular-nums text-foreground">
              {openOrders} open
            </strong>
            <small className="text-[12px] text-muted-foreground">
              {totalEnrollments} active learners
            </small>
          </div>
        </div>
      </section>

      {/* Primary Executive KPI Strip */}
      <section aria-label="Core platform counts" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ownerKpis.map((item) => (
          <Link className="group block focus:outline-none" href={item.href} key={item.label}>
            <Card className="flex h-full items-start gap-4 rounded-2xl border-border/80 p-5 shadow-[0_1px_2px_rgb(15_23_42/4%),0_6px_18px_-6px_rgb(15_23_42/6%)] transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-emerald-600/40 group-hover:shadow-md dark:group-hover:border-emerald-500/40">
              <span
                className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${item.iconClass}`}
              >
                <Icon name={item.icon} size={20} />
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="block truncate text-[13px] font-medium text-muted-foreground">
                    {item.label}
                  </span>
                  <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground/50 transition group-hover:text-emerald-700" />
                </div>
                <strong className="block font-[family-name:var(--font-display-stack)] text-[26px] font-bold leading-none tracking-tight text-foreground tabular-nums">
                  {item.value}
                </strong>
                <small className="block truncate text-[12px] text-muted-foreground">
                  {item.helper}
                </small>
              </div>
            </Card>
          </Link>
        ))}
      </section>

      {/* Quick Action & Health Pill Strip */}
      <section
        aria-label="Live operational status"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/80 bg-card px-4 py-3 shadow-2xs sm:px-5"
      >
        <span className="mr-1 text-[12px] font-bold uppercase tracking-wider text-muted-foreground">
          Live status:
        </span>
        {healthPills.map((pill) => {
          const PillIcon = pill.icon;
          return (
            <Link
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] font-semibold transition ${pillClasses[pill.tone]}`}
              href={pill.href}
              key={pill.label}
            >
              <PillIcon className="size-3.5 shrink-0" />
              <span>{pill.label}</span>
            </Link>
          );
        })}
      </section>

      {/* Visual Analytics Row: 6-Month Revenue Trend + Department Breakdown */}
      <section
        aria-label="Revenue analytics"
        className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]"
      >
        <DashboardAreaChart
          badge={`Gross ${formatCompactBdt(earnings.grossCollected)}`}
          data={earnings.monthlyTrend}
          description="Verified net collections across healthcare, e-commerce, and courses (last 6 months)."
          emptyText="Revenue trend will appear as verified payments are recorded."
          strokeHex="#0f766e"
          title="6-month revenue trend"
          unit=" ৳"
        />
        <DashboardDonutChart
          centerLabel="Net total"
          centerValue={formatCompactBdt(earnings.netVerifiedRevenue)}
          description="Share of verified collections across active business lines."
          segments={[
            {
              label: "Healthcare",
              value: earnings.healthcareCollected,
              colorHex: "#0f766e",
              helper: `${totalAppointments} appointments`,
            },
            {
              label: "E-commerce",
              value: earnings.commerceCollected,
              colorHex: "#d97706",
              helper: `${totalOrders} store orders`,
            },
            {
              label: "Courses",
              value: earnings.learningCollected,
              colorHex: "#7c3aed",
              helper: `${totalEnrollments} enrollments`,
            },
          ]}
          title="Revenue by department"
        />
      </section>

      {/* Live Snapshot Row: Latest Appointments + Latest Store Orders */}
      <section
        aria-label="Recent site activity"
        className="grid grid-cols-1 gap-5 xl:grid-cols-2"
      >
        <SectionCard
          action={
            <ButtonLink href="/admin/healthcare/appointments/all" variant="secondary">
              View all
            </ButtonLink>
          }
          description="Most recent chamber and online bookings across all doctors."
          icon="calendar"
          iconTone="cyan"
          title="Latest appointments"
        >
          {recentAppointments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-[13.5px] text-muted-foreground">
              No appointments booked yet.
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {recentAppointments.map((appt) => (
                <Link
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1 transition hover:bg-secondary/35 rounded-lg px-2 -mx-2"
                  href={`/admin/healthcare/appointments/${appt.id}`}
                  key={appt.id}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="truncate text-[14px] font-semibold text-foreground">
                        {appt.patientName}
                      </strong>
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/50 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {appt.consultationMode === "ONLINE" ? (
                          <Video className="size-3 text-sky-600" />
                        ) : (
                          <Building2 className="size-3 text-emerald-700" />
                        )}
                        {appt.consultationMode === "ONLINE" ? "Online" : "Chamber"}
                      </span>
                    </div>
                    <span className="block truncate text-[12.5px] text-muted-foreground">
                      {appt.doctor.name} · {formatDisplayDate(appt.appointmentDate)} · {appt.startTime}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <strong className="text-[13.5px] font-semibold tabular-nums text-foreground">
                      {formatBdt(Number(appt.fee))}
                    </strong>
                    <StatusBadge tone={statusTone(appt.status)}>{appt.status}</StatusBadge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          action={
            <ButtonLink href="/admin/commerce/orders" variant="secondary">
              View all
            </ButtonLink>
          }
          description="Recent customer store purchases and payment statuses."
          icon="shop"
          iconTone="amber"
          title="Latest store orders"
        >
          {recentOrders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-[13.5px] text-muted-foreground">
              No store orders placed yet.
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {recentOrders.map((order) => (
                <Link
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1 transition hover:bg-secondary/35 rounded-lg px-2 -mx-2"
                  href={`/admin/commerce/orders/${order.id}`}
                  key={order.id}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="truncate text-[14px] font-semibold text-foreground">
                        {order.customerName}
                      </strong>
                      <code className="rounded bg-secondary/70 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                        {order.code}
                      </code>
                    </div>
                    <span className="block truncate text-[12.5px] text-muted-foreground">
                      {order._count.items} item{order._count.items === 1 ? "" : "s"} ·{" "}
                      {formatDisplayDate(order.createdAt)} · Payment: {order.paymentStatus}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <strong className="text-[13.5px] font-semibold tabular-nums text-foreground">
                      {formatBdt(Number(order.grandTotal))}
                    </strong>
                    <StatusBadge tone={statusTone(order.status)}>{order.status}</StatusBadge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </SectionCard>
      </section>

      {/* Top Doctors & Site Readiness Row */}
      <section
        aria-label="Top doctors and platform readiness"
        className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"
      >
        <SectionCard
          action={
            <ButtonLink href="/admin/healthcare/doctors" variant="secondary">
              All doctors
            </ButtonLink>
          }
          description="Doctors ranked by verified consultation collections."
          icon="doctor"
          iconTone="teal"
          title="Top doctors overview"
        >
          {earnings.topDoctorEarnings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-[13.5px] text-muted-foreground">
              Doctor earnings and visit rankings will appear once appointments are recorded.
            </div>
          ) : (
            <div className="space-y-3.5">
              {earnings.topDoctorEarnings.slice(0, 5).map((doc) => {
                const widthPercent = Math.max(
                  6,
                  Math.round((doc.collected / maxDoctorCollected) * 100),
                );
                return (
                  <Link
                    className="block space-y-1.5 rounded-xl border border-border/70 bg-background/70 p-3 transition hover:border-emerald-600/40"
                    href={`/admin/healthcare/doctors/${doc.doctorId}`}
                    key={doc.doctorId}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <strong className="block truncate text-[14px] font-semibold text-foreground">
                          {doc.doctorName}
                        </strong>
                        <span className="block truncate text-[12px] text-muted-foreground">
                          {doc.specialization} · {doc.visits} visit{doc.visits === 1 ? "" : "s"}
                        </span>
                      </div>
                      <div className="shrink-0 text-right">
                        <strong className="block text-[14px] font-bold tabular-nums text-foreground">
                          {formatBdt(doc.collected)}
                        </strong>
                        {doc.pending > 0 ? (
                          <span className="block text-[11px] font-medium text-amber-700 dark:text-amber-400">
                            {formatBdt(doc.pending)} due
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-emerald-600 dark:bg-emerald-400"
                        style={{ width: `${widthPercent}%` }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </SectionCard>

        <SectionCard
          description="Public website pages, email OTP delivery, checkout gateways, and courses."
          icon="globe"
          iconTone="emerald"
          title="Site & integrations status"
        >
          <div className="divide-y divide-border/70">
            <Link
              className="flex items-center justify-between gap-3 py-3 first:pt-1 transition hover:opacity-85"
              href="/admin/website/customize"
            >
              <div className="min-w-0">
                <strong className="block text-[14px] font-semibold text-foreground">
                  Public website &amp; theme
                </strong>
                <span className="text-[12.5px] text-muted-foreground">
                  {publishedPages} published pages · texts, images &amp; colors
                </span>
              </div>
              <Badge variant="success">Live</Badge>
            </Link>

            <Link
              className="flex items-center justify-between gap-3 py-3 transition hover:opacity-85"
              href="/super-admin/settings"
            >
              <div className="min-w-0">
                <strong className="block text-[14px] font-semibold text-foreground">
                  Email Provider (SMTP)
                </strong>
                <span className="text-[12.5px] text-muted-foreground">
                  OTP verification, password reset &amp; alerts
                </span>
              </div>
              <Badge variant={messagingProviders.email.isConfigured ? "success" : "warning"}>
                {messagingProviders.email.isConfigured ? "Active" : "Setup"}
              </Badge>
            </Link>

            <Link
              className="flex items-center justify-between gap-3 py-3 transition hover:opacity-85"
              href="/super-admin/payment-gateways"
            >
              <div className="min-w-0">
                <strong className="block text-[14px] font-semibold text-foreground">
                  Payment Gateways
                </strong>
                <span className="text-[12.5px] text-muted-foreground">
                  SSLCommerz, bKash &amp; online checkout
                </span>
              </div>
              <Badge variant={activeGateways > 0 ? "success" : "warning"}>
                {activeGateways > 0 ? `${activeGateways} active` : "Setup"}
              </Badge>
            </Link>

            <Link
              className="flex items-center justify-between gap-3 py-3 last:pb-1 transition hover:opacity-85"
              href="/admin/learning/courses"
            >
              <div className="min-w-0">
                <strong className="block text-[14px] font-semibold text-foreground">
                  Courses &amp; learners
                </strong>
                <span className="text-[12.5px] text-muted-foreground">
                  {publishedCourses} published · {totalEnrollments} active enrollments
                </span>
              </div>
              <Badge variant="secondary">Manage</Badge>
            </Link>
          </div>
        </SectionCard>
      </section>

      {/* 6 Core Modules Grid */}
      <section aria-label="Core modules" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-[family-name:var(--font-display-stack)] text-[20px] font-bold tracking-tight text-foreground">
              Core modules
            </h2>
            <p className="text-[13.5px] text-muted-foreground">
              Quick jump cards for every streamlined owner operation.
            </p>
          </div>
          <Badge className="inline-flex items-center gap-1.5 px-3 py-1 text-[12px] font-semibold" variant="secondary">
            <span aria-hidden="true" className="size-2 rounded-full bg-emerald-500" />
            6 active modules
          </Badge>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          <OwnerModuleCard
            action={
              <ButtonLink href="/admin/healthcare/doctors" variant="secondary">
                Open
              </ButtonLink>
            }
            description="Create, edit, index, and schedule doctors"
            icon="doctor"
            links={[
              { label: "Add doctor", href: "/admin/healthcare/doctors/create" },
              { label: "Schedules", href: "/admin/healthcare/schedules" },
              { label: "Departments", href: "/admin/healthcare/departments" },
            ]}
            stats={[
              { label: "Active doctors", value: activeDoctors },
              { label: "Total profiles", value: totalDoctors },
            ]}
            title="Doctors & schedules"
            tone="teal"
          />

          <OwnerModuleCard
            action={
              <ButtonLink href="/super-admin/administration/roles" variant="secondary">
                Open
              </ButtonLink>
            }
            description="Manage RBAC roles, staff access & patient records"
            icon="users"
            links={[
              { label: "Roles & permissions", href: "/super-admin/administration/roles" },
              { label: "Staff access", href: "/super-admin/administration/roles?tab=staff" },
              { label: "Patient list", href: "/admin/healthcare/patients" },
            ]}
            stats={[
              { label: "Active roles", value: activeRoles },
              { label: "Active staff", value: activeStaff },
            ]}
            title="Roles, staff & patients"
            tone="indigo"
          />

          <OwnerModuleCard
            action={
              <ButtonLink href="/admin/healthcare/appointments/all" variant="secondary">
                Open
              </ButtonLink>
            }
            description="Confirm Zoom, Google Meet, WhatsApp & video visits"
            icon="calendar"
            links={[
              { label: "Pending requests", href: "/admin/healthcare/appointments/pending" },
              { label: "Book visit", href: "/admin/healthcare/appointments/create" },
              { label: "Today's queue", href: "/admin/healthcare/appointments/today" },
            ]}
            stats={[
              { label: "Online visits", value: onlineAppointments },
              {
                label: "Pending",
                value: pendingAppointments,
                highlight: pendingAppointments > 0 ? "amber" : undefined,
              },
            ]}
            title="Online doctor appointments"
            tone="sky"
          />

          <OwnerModuleCard
            action={
              <ButtonLink href="/admin/website/customize" variant="secondary">
                Customize
              </ButtonLink>
            }
            description="Edit home, about & all page texts, images & theme"
            icon="globe"
            links={[
              { label: "Customize texts & images", href: "/admin/website/customize" },
              { label: "Theme, logo & brand", href: "/admin/website/settings" },
            ]}
            stats={[
              { label: "Published pages", value: publishedPages },
              { label: "Site theme", value: "Active", highlight: "emerald" },
            ]}
            title="Website texts, images & theme"
            tone="emerald"
          />

          <OwnerModuleCard
            action={
              <ButtonLink href="/admin/learning/courses" variant="secondary">
                Open
              </ButtonLink>
            }
            description="Create, publish, and manage online courses"
            icon="learning"
            links={[
              { label: "Publish course", href: "/admin/learning/courses/create" },
              { label: "Enrollments", href: "/admin/learning/enrollments" },
              { label: "All courses", href: "/admin/learning/courses" },
            ]}
            stats={[
              { label: "Published", value: publishedCourses },
              { label: "Enrollments", value: totalEnrollments },
            ]}
            title="Publish & manage courses"
            tone="violet"
          />

          <OwnerModuleCard
            action={
              <ButtonLink href="/admin/commerce/products" variant="secondary">
                Open
              </ButtonLink>
            }
            description="Products, inventory, orders, coupons & shipping"
            icon="shop"
            links={[
              { label: "All orders", href: "/admin/commerce/orders" },
              { label: "Returns & refunds", href: "/admin/commerce/orders/returns" },
              { label: "Coupons", href: "/admin/commerce/coupons" },
            ]}
            stats={[
              { label: "Active products", value: activeProducts },
              {
                label: "Open orders",
                value: openOrders,
                highlight: openOrders > 0 ? "amber" : undefined,
              },
            ]}
            title="E-commerce products & orders"
            tone="amber"
          />
        </div>
      </section>
    </div>
  );
}
