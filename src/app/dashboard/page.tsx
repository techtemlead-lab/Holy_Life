import Link from "next/link";
import { DirectPrintPrescriptionButton } from "@/components/clinical/direct-print-prescription-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icon";
import { ButtonLink, EmptyState, ProgressBar, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DashboardAreaChart,
  DashboardBarChart,
  DashboardDonutChart,
  DashboardFlowChart,
} from "@/components/ui/dashboard-charts";
import { cn } from "@/lib/utils";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatDisplayDate, formatDisplayTime } from "@/lib/appointments/time";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { dashboardOverview } from "@/lib/dashboard/queries";
import { dashboardStatusTone, greetingForHour, titleCaseStatus } from "@/lib/dashboard/status";
import { localizedText } from "@/lib/i18n/content";
import { getUiPreferences } from "@/lib/i18n/server";
import { parseProgramDescription } from "@/lib/programs/program-content";

export const dynamic = "force-dynamic";

const dhakaHourFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  hour12: false,
  timeZone: "Asia/Dhaka",
});

function formatDhakaToday(locale: "en" | "bn"): string {
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-BD", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date());
}

function localizedGreeting(hour: number, locale: "en" | "bn"): string {
  if (locale === "bn") {
    if (hour < 12) return "শুভ সকাল";
    if (hour < 17) return "শুভ অপরাহ্ণ";
    return "শুভ সন্ধ্যা";
  }
  return greetingForHour(hour);
}

export default async function DashboardPage() {
  const [session, preferences] = await Promise.all([
    requireAuthenticatedSession("/dashboard"),
    getUiPreferences(),
  ]);
  const { locale } = preferences;
  const isBn = locale === "bn";
  const [summary, subscribedPrograms] = await Promise.all([
    dashboardOverview(session.user.id),
    db.wellnessEnrollment
      .findMany({
        where: { userId: session.user.id, status: { not: "CANCELLED" } },
        include: {
          program: {
            include: {
              coach: { select: { name: true } },
              liveSessions: {
                where: { status: { in: ["LIVE", "SCHEDULED"] } },
                select: { id: true, title: true, status: true, roomCode: true, scheduledAt: true },
                orderBy: [{ status: "asc" }, { scheduledAt: "asc" }],
                take: 3,
              },
              _count: { select: { liveSessions: true } },
            },
          },
          _count: { select: { checkIns: true, healthLogs: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 6,
      })
      .catch(() => []),
  ]);
  const subscribedIds = subscribedPrograms.map((item) => item.id);
  const programPayments = subscribedIds.length
    ? await db.paymentAccount
        .findMany({
          where: {
            userId: session.user.id,
            domain: "HEALTHCARE",
            referenceType: "WellnessEnrollment",
            referenceId: { in: subscribedIds },
          },
          select: {
            id: true,
            referenceId: true,
            status: true,
            paidAmount: true,
            refundedAmount: true,
          },
        })
        .catch(() => [])
    : [];
  const programPaymentMap = new Map(programPayments.map((p) => [p.referenceId, p]));
  const firstName = session.user.name.split(" ")[0] ?? session.user.name;
  const hour = Number(dhakaHourFormatter.format(new Date()).slice(0, 2));
  const firstLesson = summary.activeEnrollment?.course.modules.flatMap((module) => module.lessons)[0];
  const bookedTotal =
    summary.appointmentModeCounts.OFFLINE + summary.appointmentModeCounts.ONLINE;
  const confirmedOrActiveCount =
    (summary.appointmentStatusCounts.CONFIRMED ?? 0) +
    (summary.appointmentStatusCounts.CHECKED_IN ?? 0) +
    (summary.appointmentStatusCounts.IN_CONSULTATION ?? 0);
  const completedVisitsCount = summary.appointmentStatusCounts.COMPLETED ?? 0;
  const weightTrendPoints = summary.vitalHistory
    .filter((item) => item.weightKg !== null)
    .map((item) => ({
      label: formatDisplayDate(item.recordedAt).slice(5, 11),
      value: Number(Number(item.weightKg).toFixed(1)),
    }));

  const kpis: Array<{
    href: string;
    icon: IconName;
    tone: "health" | "learning" | "commerce" | "neutral";
    value: string;
    label: string;
    helper: string;
  }> = [
    {
      href: "/dashboard/healthcare/appointments",
      icon: "appointment",
      tone: "health",
      value: String(summary.upcomingAppointments),
      label: isBn ? "আসন্ন অ্যাপয়েন্টমেন্ট" : "Upcoming appointments",
      helper: summary.nextAppointment
        ? `${formatDisplayDate(summary.nextAppointment.appointmentDate)} · ${formatDisplayTime(summary.nextAppointment.startTime)}`
        : isBn
          ? "নতুন ভিজিট বুক করুন"
          : "Book a visit",
    },
    {
      href: "/dashboard/learning/courses",
      icon: "learning",
      tone: "learning",
      value: String(summary.activeEnrollmentCount),
      label: isBn ? "সক্রিয় কোর্স" : "Active courses",
      helper: summary.activeEnrollment
        ? isBn
          ? `${summary.activeEnrollment.progressPercent}% সম্পন্ন হয়েছে`
          : `${summary.activeEnrollment.progressPercent}% latest progress`
        : isBn
          ? "একাডেমি দেখুন"
          : "Browse the academy",
    },
    {
      href: "/dashboard/shopping/orders",
      icon: "package",
      tone: "commerce",
      value: String(summary.activeOrderCount),
      label: isBn ? "চলমান অর্ডার" : "Active orders",
      helper: summary.recentOrders[0]
        ? titleCaseStatus(summary.recentOrders[0].status)
        : isBn
          ? "ওয়েলনেস শপ ভিজিট করুন"
          : "Visit wellness shop",
    },
    {
      href: "/dashboard/notifications",
      icon: "bell",
      tone: "neutral",
      value: String(summary.unreadNotifications),
      label: isBn ? "অপঠিত নোটিফিকেশন" : "Unread notifications",
      helper: isBn
        ? `${summary.savedCount}টি সংরক্ষিত আইটেম`
        : `${summary.savedCount} saved item${summary.savedCount === 1 ? "" : "s"}`,
    },
  ];

  const quickTiles: Array<{
    href: string;
    icon: IconName;
    label: string;
    tone: "health" | "learning" | "commerce" | "neutral";
  }> = [
    {
      href: "/appointment",
      icon: "appointment",
      label: isBn ? "নতুন অ্যাপয়েন্টমেন্ট" : "New appointment",
      tone: "health",
    },
    {
      href: "/dashboard/healthcare/prescriptions",
      icon: "clipboard",
      label: isBn ? "আমার প্রেসক্রিপশন" : "My prescriptions",
      tone: "health",
    },
    {
      href: "/dashboard/healthcare/records",
      icon: "activity",
      label: isBn ? "হেলথ রেকর্ডস" : "Health records",
      tone: "health",
    },
    {
      href: "/dashboard/healthcare/programs",
      icon: "heart",
      label: isBn ? "আমার প্রোগ্রাম" : "My programs",
      tone: "health",
    },
    {
      href: "/courses",
      icon: "book",
      label: isBn ? "কোর্স দেখুন" : "Browse courses",
      tone: "learning",
    },
    {
      href: "/shop",
      icon: "shop",
      label: isBn ? "শপ খুলুন" : "Open shop",
      tone: "commerce",
    },
    {
      href: "/dashboard/payments",
      icon: "file",
      label: isBn ? "পেমেন্টস" : "Payments",
      tone: "neutral",
    },
  ];

  const kpiToneClasses: Record<"health" | "learning" | "commerce" | "neutral", string> = {
    health: "border-emerald-200/80 hover:border-emerald-400/70 dark:border-emerald-900/60",
    learning: "border-indigo-200/80 hover:border-indigo-400/70 dark:border-indigo-900/60",
    commerce: "border-teal-200/80 hover:border-teal-400/70 dark:border-teal-900/60",
    neutral: "border-border hover:border-foreground/25",
  };

  const kpiIconToneClasses: Record<"health" | "learning" | "commerce" | "neutral", string> = {
    health: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    learning: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
    commerce: "bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300",
    neutral: "bg-secondary text-foreground",
  };

  return (
    <div className="space-y-6">
      <section
        className="grid grid-cols-1 gap-6 rounded-3xl border border-emerald-800/20 bg-gradient-to-br from-[#0e5849] via-[#0c4b3f] to-[#0a3830] p-6 text-white shadow-lg lg:grid-cols-[minmax(0,1.45fr)_minmax(260px,0.75fr)] lg:items-center lg:p-8"
        aria-label={isBn ? "সদস্য স্বাগতম প্যানেল" : "Member welcome overview"}
      >
        <div className="min-w-0 space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-emerald-50">
            <Icon name="calendar" size={14} />
            {formatDhakaToday(locale)}
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-[2.1rem]">
            {`${localizedGreeting(hour, locale)}, ${firstName}`}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-emerald-50/85 sm:text-[15px]">
            {isBn
              ? "স্বাস্থ্যসেবা, অনলাইন কোর্স, শপিং অর্ডার এবং পেমেন্ট সবকিছু এক পরিচ্ছন্ন ড্যাশবোর্ড থেকে পরিচালনা করুন।"
              : "Manage consultations, courses, wellness orders, and payments in one calm, connected workspace."}
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Link
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#0e5849] shadow-xs transition hover:bg-emerald-50"
              href="/appointment"
              style={{ color: "#0e5849" }}
            >
              <Icon name="calendar" size={16} />
              <span>{isBn ? "অ্যাপয়েন্টমেন্ট বুক করুন" : "Book appointment"}</span>
            </Link>
            <Link
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/20"
              href="/dashboard/healthcare/prescriptions"
              style={{ color: "#ffffff" }}
            >
              <Icon name="clipboard" size={16} />
              <span>{isBn ? "প্রেসক্রিপশন" : "Prescriptions"}</span>
            </Link>
            <Link
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/20"
              href="/dashboard/healthcare/records"
              style={{ color: "#ffffff" }}
            >
              <Icon name="activity" size={16} />
              <span>{isBn ? "হেলথ রেকর্ডস" : "Health records"}</span>
            </Link>
            <Link
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/20"
              href="/dashboard/healthcare/programs"
              style={{ color: "#ffffff" }}
            >
              <Icon name="heart" size={16} />
              <span>
                {isBn ? "প্রোগ্রাম" : "Programs"}
                {subscribedPrograms.length > 0 ? ` (${subscribedPrograms.length})` : ""}
              </span>
            </Link>
          </div>
        </div>

        <Link
          className="group flex flex-col gap-3 rounded-2xl border border-white/15 bg-white/10 p-5 text-white backdrop-blur-sm transition hover:bg-white/15"
          href="/dashboard/profile"
          style={{ color: "#ffffff" }}
        >
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-medium text-emerald-50/90">{isBn ? "প্রোফাইল প্রস্তুতি" : "Profile readiness"}</span>
            <strong className="text-xl font-bold tabular-nums text-white">{summary.profileCompletion}%</strong>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/20" aria-hidden="true">
            <span
              className="block h-full rounded-full bg-emerald-300 transition-all"
              style={{ width: `${Math.min(100, Math.max(0, summary.profileCompletion))}%` }}
            />
          </div>
          <small className="text-xs text-emerald-50/80">
            {summary.profileCompletion === 100
              ? isBn
                ? "আপনার প্রোফাইল সম্পূর্ণ প্রস্তুত"
                : "Ready for healthcare & checkout"
              : isBn
                ? "দ্রুত চেকআউটের জন্য তথ্য সম্পন্ন করুন"
                : "Add health & address details"}
          </small>
          <span className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200 transition group-hover:translate-x-0.5">
            <span>{isBn ? "প্রোফাইল সম্পন্ন করুন" : "Complete profile"}</span>
            <Icon name="arrow-right" size={14} />
          </span>
        </Link>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Dashboard summary">
        {kpis.map((item) => (
          <Link
            className={cn(
              "group flex flex-col gap-1.5 rounded-2xl border bg-card p-5 shadow-2xs transition hover:-translate-y-0.5 hover:shadow-md",
              kpiToneClasses[item.tone],
            )}
            href={item.href}
            key={item.href}
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-xl", kpiIconToneClasses[item.tone])}>
                <Icon name={item.icon} size={19} />
              </span>
              <span className="text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden="true">
                <Icon name="arrow-right" size={15} />
              </span>
            </div>
            <strong className="text-3xl font-bold tracking-tight text-foreground tabular-nums">{item.value}</strong>
            <span className="text-sm font-semibold text-foreground">{item.label}</span>
            <span className="text-xs text-muted-foreground">{item.helper}</span>
          </Link>
        ))}
      </section>

      {subscribedPrograms.length > 0 ? (
        <SectionCard
          action={
            <ButtonLink href="/dashboard/healthcare/programs" variant="quiet">
              {isBn ? "সব প্রোগ্রাম দেখুন" : "View all programs"}
            </ButtonLink>
          }
          description={
            isBn
              ? "আপনার সাবস্ক্রাইব করা প্রোগ্রামগুলোর লাইভ গ্রুপ ক্লাস এবং BMI, WHR, রক্তচাপ ও ব্লাড সুগার ট্র্যাকার।"
              : "Jump straight into live group classes and your BMI, WH Ratio, BP & Blood Sugar health tracker."
          }
          title={
            isBn
              ? `আমার সাবস্ক্রাইব করা প্রোগ্রাম (${subscribedPrograms.length})`
              : `My Subscribed Programs (${subscribedPrograms.length})`
          }
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {subscribedPrograms.map((enrollment) => {
              const title = isBn
                ? enrollment.program.nameBn || enrollment.program.name
                : enrollment.program.name;
              const parsed = parseProgramDescription(enrollment.program.description);
              const coverImageUrl = parsed.meta.coverImageUrl;
              const liveNow = enrollment.program.liveSessions.find((s) => s.status === "LIVE");
              const nextSession = liveNow ?? enrollment.program.liveSessions[0] ?? null;
              const isPaidProgram = Number(enrollment.program.price) > 0;
              const payment = isPaidProgram ? programPaymentMap.get(enrollment.id) : undefined;
              const netPaid = payment
                ? Math.max(0, Number(payment.paidAmount) - Number(payment.refundedAmount))
                : 0;
              const needsPayment =
                isPaidProgram && (payment?.status !== "PAID" || netPaid < Number(enrollment.program.price));

              return (
                <div
                  className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xs transition hover:border-emerald-400/70 hover:shadow-md"
                  key={enrollment.id}
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#0e5849] to-[#0a3830]">
                    {coverImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        alt={title}
                        className="h-full w-full object-cover"
                        src={coverImageUrl}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-white/90">
                        <Icon name="video" size={32} />
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                      {liveNow ? (
                        <Badge className="border-0 bg-rose-600 text-[10px] font-bold text-white shadow-sm">
                          LIVE NOW
                        </Badge>
                      ) : (
                        <Badge className="border-0 bg-emerald-950/85 text-[10px] font-bold text-emerald-100 shadow-sm">
                          {enrollment.status}
                        </Badge>
                      )}
                      {needsPayment ? (
                        <Badge className="border-0 bg-amber-500 text-[10px] font-bold text-slate-950 shadow-sm">
                          {isBn ? "পেমেন্ট বাকি" : "Payment Due"}
                        </Badge>
                      ) : (
                        <Badge className="border-0 bg-white/95 text-[10px] font-bold text-emerald-950 shadow-sm">
                          {isPaidProgram ? (isBn ? "সক্রিয়" : "Subscribed") : isBn ? "ফ্রি" : "Free"}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <div className="space-y-0.5">
                      <h3 className="line-clamp-1 text-base font-bold text-foreground">{title}</h3>
                      <p className="text-xs text-muted-foreground">
                        {enrollment.program.coach?.name ?? (isBn ? "Holy Life টিম" : "Holy Life team")} ·{" "}
                        {enrollment._count.healthLogs} {isBn ? "হেলথ লগ" : "health logs"} ·{" "}
                        {enrollment.program._count.liveSessions} {isBn ? "লাইভ ক্লাস" : "live classes"}
                      </p>
                    </div>

                    <ProgressBar
                      label={isBn ? "অগ্রগতি" : "Progress"}
                      value={enrollment.progressPercent}
                    />

                    <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                      {needsPayment ? (
                        <Link
                          className="inline-flex h-9 items-center justify-center rounded-xl bg-amber-500 px-3.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                          href={payment?.id ? `/dashboard/payments?pay=${payment.id}` : "/dashboard/payments"}
                        >
                          {isBn ? "পেমেন্ট করুন" : "Complete Payment"}
                        </Link>
                      ) : null}

                      {!needsPayment && nextSession ? (
                        <Link
                          className={cn(
                            "inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold !text-white transition",
                            liveNow ? "bg-rose-600 hover:bg-rose-500" : "bg-emerald-700 hover:bg-emerald-600",
                          )}
                          href={`/programs/live/${nextSession.roomCode}`}
                        >
                          <Icon name="video" size={14} />
                          <span>{liveNow ? (isBn ? "লাইভে জয়েন" : "Join Live") : isBn ? "ক্লাস রুম" : "Class Room"}</span>
                        </Link>
                      ) : null}

                      <Link
                        className="inline-flex h-9 flex-1 items-center justify-center rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-secondary"
                        href={`/dashboard/healthcare/programs/${enrollment.id}`}
                      >
                        {isBn ? "হেলথ ট্র্যাক ও প্ল্যান" : "Open & Track"}
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>
      ) : null}

      <section aria-label={isBn ? "ব্যক্তিগত স্বাস্থ্য বিশ্লেষণ" : "Personal health & activity analytics"} className="mb-6 space-y-4">
        <DashboardFlowChart
          badge={`${bookedTotal} ${isBn ? "টি ভিজিট" : "visits"}`}
          description={
            isBn
              ? "বুকিং থেকে কনফার্মেশন, ডাক্তার দেখানো, প্রেসক্রিপশন এবং হেলথ রেকর্ডস ট্র্যাকিং।"
              : "Your care journey from booking and confirmation through completed consultations and signed prescriptions."
          }
          steps={[
            {
              id: "booked",
              label: isBn ? "বুক করা" : "Booked",
              value: bookedTotal,
              helper: isBn ? "মোট অ্যাপয়েন্টমেন্ট" : "Total appointments",
              tone: "slate",
              icon: "calendar",
              href: "/dashboard/healthcare/appointments",
              percent: 100,
            },
            {
              id: "confirmed",
              label: isBn ? "কনফার্মড" : "Confirmed",
              value: confirmedOrActiveCount,
              helper: isBn ? "সাক্ষাতের জন্য প্রস্তুত" : "Ready for visit",
              tone: "sky",
              icon: "appointment",
              href: "/dashboard/healthcare/appointments/upcoming",
              percent: Math.round((confirmedOrActiveCount / Math.max(1, bookedTotal)) * 100),
            },
            {
              id: "done",
              label: isBn ? "সম্পন্ন" : "Completed",
              value: completedVisitsCount,
              helper: isBn ? "সম্পন্ন কনসালটেশন" : "Finished consultations",
              tone: "emerald",
              icon: "check",
              href: "/dashboard/healthcare/appointments/history",
              percent: Math.round((completedVisitsCount / Math.max(1, bookedTotal)) * 100),
            },
            {
              id: "rx",
              label: isBn ? "প্রেসক্রিপশন" : "Prescriptions",
              value: summary.signedPrescriptionCount,
              helper: isBn ? "সাইনড ও প্রিন্টযোগ্য" : "Signed & downloadable",
              tone: "violet",
              icon: "clipboard",
              href: "/dashboard/healthcare/prescriptions",
              percent: Math.min(100, Math.round((summary.signedPrescriptionCount / Math.max(1, bookedTotal)) * 100)),
            },
            {
              id: "records",
              label: isBn ? "হেলথ রেকর্ড" : "Vitals logged",
              value: summary.vitalCount,
              helper: isBn ? "স্বাস্থ্য পরিমাপ" : "Recorded measurements",
              tone: "amber",
              icon: "activity",
              href: "/dashboard/healthcare/records",
              percent: Math.min(100, Math.round((summary.vitalCount / Math.max(1, bookedTotal)) * 100)),
            },
          ]}
          title={isBn ? "আমার স্বাস্থ্যসেবা ফ্লো" : "My care journey"}
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <DashboardBarChart
              badge={isBn ? "সারসংক্ষেপ" : "Overview"}
              data={[
                {
                  label: isBn ? "অফলাইন" : "Offline",
                  sublabel: isBn ? "চেম্বার" : "Chamber",
                  values: { count: summary.appointmentModeCounts.OFFLINE },
                },
                {
                  label: isBn ? "অনলাইন" : "Online",
                  sublabel: isBn ? "ভিডিও" : "Video",
                  values: { count: summary.appointmentModeCounts.ONLINE },
                },
                {
                  label: isBn ? "প্রেসক্রিপশন" : "Rx",
                  sublabel: isBn ? "সাইনড" : "Signed",
                  values: { count: summary.signedPrescriptionCount },
                },
                {
                  label: isBn ? "কোর্স" : "Courses",
                  sublabel: isBn ? "সক্রিয়" : "Active",
                  values: { count: summary.activeEnrollmentCount },
                },
                {
                  label: isBn ? "অর্ডার" : "Orders",
                  sublabel: isBn ? "মোট" : "Total",
                  values: { count: summary.totalOrderCount },
                },
              ]}
              description={
                isBn
                  ? "আপনার অ্যাপয়েন্টমেন্ট, প্রেসক্রিপশন, কোর্স ও শপিং কার্যক্রমের তুলনামূলক গ্রাফ।"
                  : "Activity comparison across offline/online consultations, prescriptions, courses, and orders."
              }
              series={[{ key: "count", label: isBn ? "সংখ্যা" : "Total count", fillHex: "#0f766e" }]}
              title={isBn ? "আমার অ্যাক্টিভিটি চার্ট" : "Health & wellness activity"}
            />
          </div>
          <div className="lg:col-span-5">
            {weightTrendPoints.length >= 2 ? (
              <DashboardAreaChart
                badge={isBn ? "ওজন ট্রেন্ড" : "Weight trend"}
                data={weightTrendPoints}
                description={
                  isBn
                    ? "আপনার সাম্প্রতিক রেকর্ড করা ওজনের (kg) পরিবর্তন।"
                    : "Your recent recorded body weight progression."
                }
                strokeHex="#0f766e"
                title={isBn ? "স্বাস্থ্য ট্রেন্ড" : "Body weight trend"}
                unit=" kg"
              />
            ) : (
              <DashboardDonutChart
                centerLabel={isBn ? "ভিজিট" : "Visits"}
                centerValue={String(bookedTotal)}
                description={
                  isBn
                    ? "অফলাইন চেম্বার এবং অনলাইন ভিডিও অ্যাপয়েন্টমেন্টের অনুপাত।"
                    : "Breakdown of your Offline chamber vs Online video consultations."
                }
                segments={[
                  {
                    label: isBn ? "অফলাইন চেম্বার" : "Offline Chamber",
                    value: summary.appointmentModeCounts.OFFLINE,
                    colorHex: "#0f766e",
                    helper: isBn ? "সিরিয়াল ভিজিট" : "Queue serial visits",
                  },
                  {
                    label: isBn ? "অনলাইন ভিডিও" : "Online Video",
                    value: summary.appointmentModeCounts.ONLINE,
                    colorHex: "#0284c7",
                    helper: isBn ? "Zoom / Google Meet" : "Zoom / Google Meet",
                  },
                ]}
                title={isBn ? "কনসালটেশন মোড" : "Consultation mode mix"}
              />
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.85fr)]">
        <div className="min-w-0 space-y-6">
          <SectionCard
            title={isBn ? "আসন্ন স্বাস্থ্যসেবা" : "Upcoming healthcare"}
            description={
              isBn
                ? "আপনার পরবর্তী কনসালটেশন এবং সাম্প্রতিক অ্যাপয়েন্টমেন্টের তালিকা।"
                : "Your next consultations and recent appointment history."
            }
            action={
              <ButtonLink href="/dashboard/healthcare/appointments" variant="quiet">
                {isBn ? "সব অ্যাপয়েন্টমেন্ট" : "All appointments"}
              </ButtonLink>
            }
          >
            {summary.recentAppointments.length ? (
              <div className="divide-y divide-border/70">
                {summary.recentAppointments.map((appointment) => (
                  <Link
                    className="flex items-center gap-3 py-3 first:pt-0 last:pb-0 transition-colors hover:bg-secondary/35 sm:rounded-xl sm:px-2"
                    href={`/dashboard/healthcare/appointments/${appointment.id}`}
                    key={appointment.id}
                  >
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {appointment.doctor.name
                        .split(" ")
                        .slice(1, 3)
                        .map((part) => part[0])
                        .join("") || "DR"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <strong className="block truncate text-sm font-semibold text-foreground">
                        {localizedText(locale, appointment.doctor.name, appointment.doctor.nameBn)}
                      </strong>
                      <span className="block truncate text-xs text-muted-foreground">
                        {appointment.code} · {appointment.serviceType}
                      </span>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
                      <strong className="text-xs font-semibold text-foreground">
                        {formatDisplayDate(appointment.appointmentDate)}
                      </strong>
                      <span className="text-[11px] text-muted-foreground">
                        {formatDisplayTime(appointment.startTime)}
                      </span>
                      <StatusBadge tone={dashboardStatusTone(appointment.status)}>
                        {titleCaseStatus(appointment.status)}
                      </StatusBadge>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                icon="appointment"
                title={isBn ? "এখনো কোনো অ্যাপয়েন্টমেন্ট নেই" : "No appointments yet"}
                description={
                  isBn
                    ? "অভিজ্ঞ চিকিৎসকের পরামর্শ বুক করুন এবং এই ড্যাশবোর্ড থেকে সহজেই ট্র্যাক করুন।"
                    : "Book a verified doctor consultation and manage it from this dashboard."
                }
                action={
                  <ButtonLink href="/appointment">{isBn ? "ডাক্তার দেখুন" : "Browse doctors"}</ButtonLink>
                }
              />
            )}
          </SectionCard>

          <SectionCard
            title={isBn ? "সাইনড প্রেসক্রিপশন ও হেলথ রেকর্ড" : "Signed prescriptions & health records"}
            description={
              isBn
                ? `${summary.signedPrescriptionCount}টি সাইনড প্রেসক্রিপশন এবং সর্বশেষ হেলথ ভাইটালস।`
                : `${summary.signedPrescriptionCount} signed prescription${summary.signedPrescriptionCount === 1 ? "" : "s"} and latest health metrics.`
            }
            action={
              <div className="flex flex-wrap gap-2">
                <ButtonLink href="/dashboard/healthcare/prescriptions" variant="quiet">
                  {isBn ? "সব প্রেসক্রিপশন" : "Prescriptions"}
                </ButtonLink>
                <ButtonLink href="/dashboard/healthcare/records" variant="secondary">
                  {isBn ? "হেলথ রেকর্ড" : "Health records"}
                </ButtonLink>
              </div>
            }
          >
            <div className="space-y-4">
              {summary.latestVital ? (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <Card className="p-3">
                    <span className="block text-[11px] font-medium text-muted-foreground">
                      {isBn ? "ওজন" : "Weight"}
                    </span>
                    <strong className="mt-0.5 block text-sm font-semibold text-foreground tabular-nums">
                      {summary.latestVital.weightKg ? `${Number(summary.latestVital.weightKg).toFixed(1)} kg` : "—"}
                    </strong>
                  </Card>
                  <Card className="p-3">
                    <span className="block text-[11px] font-medium text-muted-foreground">BMI</span>
                    <strong className="mt-0.5 block text-sm font-semibold text-foreground tabular-nums">
                      {summary.latestVital.bmi ? Number(summary.latestVital.bmi).toFixed(1) : "—"}
                    </strong>
                  </Card>
                  <Card className="p-3">
                    <span className="block text-[11px] font-medium text-muted-foreground">
                      {isBn ? "রক্তচাপ" : "Blood pressure"}
                    </span>
                    <strong className="mt-0.5 block text-sm font-semibold text-foreground tabular-nums">
                      {summary.latestVital.systolicMmHg && summary.latestVital.diastolicMmHg
                        ? `${summary.latestVital.systolicMmHg}/${summary.latestVital.diastolicMmHg}`
                        : "—"}
                    </strong>
                  </Card>
                  <Card className="p-3">
                    <span className="block text-[11px] font-medium text-muted-foreground">
                      {isBn ? "ব্লাড গ্লুকোজ" : "Glucose"}
                    </span>
                    <strong className="mt-0.5 block text-sm font-semibold text-foreground tabular-nums">
                      {summary.latestVital.bloodGlucoseMgDl ? `${Number(summary.latestVital.bloodGlucoseMgDl).toFixed(1)} mg/dL` : "—"}
                    </strong>
                  </Card>
                </div>
              ) : null}

              {summary.recentPrescriptions.length ? (
                <div className="grid gap-2.5">
                  {summary.recentPrescriptions.map((rx) => (
                    <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5" key={rx.id}>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-sm font-semibold text-foreground">{rx.code}</strong>
                          <Badge variant="success">SIGNED v{rx.version}</Badge>
                        </div>
                        <span className="block truncate text-xs text-muted-foreground">
                          {localizedText(locale, rx.doctor.name, rx.doctor.nameBn)} · {formatDisplayDate(rx.appointment.appointmentDate)} · {rx._count.items} {isBn ? "টি ওষুধ" : rx._count.items === 1 ? "medicine" : "medicines"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 px-3 text-xs font-semibold")}
                          href={`/dashboard/healthcare/prescriptions/${rx.id}`}
                        >
                          {isBn ? "দেখুন" : "View"}
                        </Link>
                        <DirectPrintPrescriptionButton
                          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 px-3 text-xs font-semibold")}
                          label={isBn ? "প্রিন্ট" : "Print"}
                          prescriptionId={rx.id}
                        />
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {isBn
                    ? "ডাক্তার প্রেসক্রিপশন সাইন করলে এখানে সরাসরি দেখতে ও A4 প্রিন্ট করতে পারবেন।"
                    : "Signed doctor prescriptions and downloadable A4 copies will appear here after consultations."}
                </p>
              )}
            </div>
          </SectionCard>

          <SectionCard
            title={isBn ? "শেখা চালিয়ে যান" : "Continue learning"}
            description={
              isBn ? "আপনার সর্বশেষ সক্রিয় কোর্সটি এখান থেকে চালু করুন।" : "Resume your most recently active course."
            }
            action={
              <ButtonLink href="/dashboard/learning/courses" variant="quiet">
                {isBn ? "আমার কোর্সসমূহ" : "My courses"}
              </ButtonLink>
            }
          >
            {summary.activeEnrollment ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[116px_minmax(0,1fr)] sm:items-center">
                <div
                  className="flex min-h-[116px] items-end rounded-2xl bg-gradient-to-br from-indigo-600 to-indigo-800 p-4 text-2xl font-extrabold tracking-tight text-white"
                  aria-hidden="true"
                >
                  HL
                </div>
                <div className="min-w-0 space-y-2.5">
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    {localizedText(
                      locale,
                      summary.activeEnrollment.course.category.name,
                      summary.activeEnrollment.course.category.nameBn,
                    )}
                  </span>
                  <h3 className="text-base font-bold text-foreground">
                    {localizedText(
                      locale,
                      summary.activeEnrollment.course.title,
                      summary.activeEnrollment.course.titleBn,
                    )}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {summary.activeEnrollment.course.instructor?.name ?? "Holy Life Academy"}
                  </p>
                  <ProgressBar
                    label={isBn ? "কোর্স অগ্রগতি" : "Course completion"}
                    value={summary.activeEnrollment.progressPercent}
                  />
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    {firstLesson ? (
                      <ButtonLink href={`/courses/${summary.activeEnrollment.course.slug}/learn/${firstLesson.id}`}>
                        {isBn ? "পড়া চালিয়ে যান" : "Continue learning"}
                      </ButtonLink>
                    ) : null}
                    <ButtonLink href="/courses" variant="secondary">
                      {isBn ? "সব কোর্স দেখুন" : "Browse courses"}
                    </ButtonLink>
                  </div>
                </div>
              </div>
            ) : (
              <EmptyState
                icon="learning"
                title={isBn ? "কোনো সক্রিয় কোর্স নেই" : "No active course"}
                description={
                  isBn
                    ? "স্বাস্থ্য ও লাইফস্টাইল কোর্সে এনরোল করে লেসন ও সার্টিফিকেট ট্র্যাক করা শুরু করুন।"
                    : "Enroll in a Holy Life course to begin tracking lessons and certificates."
                }
                action={<ButtonLink href="/courses">{isBn ? "কোর্স দেখুন" : "Browse courses"}</ButtonLink>}
              />
            )}
          </SectionCard>

          <SectionCard
            title={isBn ? "সাম্প্রতিক অর্ডার" : "Recent orders"}
            description={
              isBn
                ? "আপনার সর্বশেষ প্রোডাক্ট, পেমেন্ট এবং ডেলিভারি আপডেট।"
                : "Latest product, payment, and delivery activity."
            }
            action={
              <ButtonLink href="/dashboard/shopping/orders" variant="quiet">
                {isBn ? "সব অর্ডার" : "All orders"}
              </ButtonLink>
            }
          >
            {summary.recentOrders.length ? (
              <div className="data-table-wrap simple-table-wrap">
                <Table className="simple-table">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>{isBn ? "অর্ডার" : "Order"}</TableHead>
                      <TableHead>{isBn ? "অবস্থা" : "Status"}</TableHead>
                      <TableHead>{isBn ? "মোট" : "Total"}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {summary.recentOrders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell>
                          <Link
                            className="flex flex-col gap-0.5"
                            href={`/dashboard/shopping/orders/detail?code=${encodeURIComponent(order.code)}`}
                          >
                            <strong className="block text-sm font-semibold text-foreground">
                              {order.items[0]?.productName ?? order.code}
                            </strong>
                            <span className="block text-xs text-muted-foreground">
                              {order.code} · {order._count.items}{" "}
                              {isBn
                                ? "টি আইটেম"
                                : order._count.items === 1
                                  ? "item"
                                  : "items"}
                            </span>
                          </Link>
                        </TableCell>
                        <TableCell>
                          <StatusBadge tone={dashboardStatusTone(order.status)}>
                            {titleCaseStatus(order.status)}
                          </StatusBadge>
                        </TableCell>
                        <TableCell>
                          <strong className="tabular-nums">{formatMoney(order.grandTotal.toString(), order.currency)}</strong>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <EmptyState
                icon="cart"
                title={isBn ? "এখনো কোনো অর্ডার নেই" : "No orders yet"}
                description={
                  isBn
                    ? "Holy Life শপ থেকে অর্ডার করা পণ্যসমূহ এখানে দেখতে পাবেন।"
                    : "Products you order from the Holy Life shop will appear here."
                }
                action={<ButtonLink href="/shop">{isBn ? "শপ খুলুন" : "Open shop"}</ButtonLink>}
              />
            )}
          </SectionCard>
        </div>

        <div className="min-w-0 space-y-6">
          <SectionCard
            title={isBn ? "দ্রুত কাজ" : "Quick actions"}
            description={
              isBn ? "আপনার প্রয়োজনীয় কাজগুলোতে এক ক্লিকেই যান।" : "Move directly to your most common tasks."
            }
          >
            <div className="grid grid-cols-2 gap-2.5">
              {quickTiles.map((tile) => (
                <Link
                  className={cn(
                    "flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-xs",
                    kpiToneClasses[tile.tone],
                  )}
                  href={tile.href}
                  key={tile.href}
                >
                  <span className={cn("inline-flex size-8 items-center justify-center rounded-lg", kpiIconToneClasses[tile.tone])}>
                    <Icon name={tile.icon} size={17} />
                  </span>
                  <span className="text-xs font-semibold text-foreground">{tile.label}</span>
                </Link>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title={isBn ? "নোটিফিকেশন" : "Notifications"}
            description={
              isBn
                ? `${summary.unreadNotifications}টি অপঠিত আপডেট রয়েছে।`
                : `${summary.unreadNotifications} unread update${summary.unreadNotifications === 1 ? "" : "s"}.`
            }
            action={
              <ButtonLink href="/dashboard/notifications" variant="quiet">
                {isBn ? "নোটিফিকেশন কেন্দ্র" : "Notification center"}
              </ButtonLink>
            }
          >
            {summary.notifications.length ? (
              <div className="divide-y divide-border/70">
                {summary.notifications.map((notification) => (
                  <Link
                    className={cn(
                      "flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0 transition-colors hover:bg-secondary/35 sm:rounded-lg sm:px-2",
                      notification.isRead ? "opacity-75" : "",
                    )}
                    href={notification.href ?? "/dashboard/notifications"}
                    key={notification.id}
                  >
                    <span className="min-w-0 space-y-0.5">
                      <strong className="block truncate text-xs font-semibold text-foreground">{notification.title}</strong>
                      {notification.message ? (
                        <small className="line-clamp-2 block text-[11px] text-muted-foreground">{notification.message}</small>
                      ) : null}
                    </span>
                    {!notification.isRead ? (
                      <span
                        className="mt-1 size-2 shrink-0 rounded-full bg-emerald-600"
                        aria-label={isBn ? "অপঠিত" : "Unread"}
                      />
                    ) : null}
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {isBn ? "এখনো কোনো অ্যাকাউন্ট নোটিফিকেশন নেই।" : "No account notifications yet."}
              </p>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
