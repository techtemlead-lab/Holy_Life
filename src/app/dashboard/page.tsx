import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icon";
import { ButtonLink, EmptyState, ProgressBar, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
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
import { dashboardOverview } from "@/lib/dashboard/queries";
import { dashboardStatusTone, greetingForHour, titleCaseStatus } from "@/lib/dashboard/status";
import { localizedText } from "@/lib/i18n/content";
import { getUiPreferences } from "@/lib/i18n/server";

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
  const summary = await dashboardOverview(session.user.id);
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

  return (
    <div className="member-dashboard-home">
      <section className="member-hero-banner" aria-label={isBn ? "সদস্য স্বাগতম প্যানেল" : "Member welcome overview"}>
        <div className="member-hero-copy">
          <span className="member-hero-date">
            <Icon name="calendar" size={14} />
            {formatDhakaToday(locale)}
          </span>
          <h1>{`${localizedGreeting(hour, locale)}, ${firstName}`}</h1>
          <p>
            {isBn
              ? "স্বাস্থ্যসেবা, অনলাইন কোর্স, শপিং অর্ডার এবং পেমেন্ট সবকিছু এক পরিচ্ছন্ন ড্যাশবোর্ড থেকে পরিচালনা করুন।"
              : "Manage consultations, courses, wellness orders, and payments in one calm, connected workspace."}
          </p>
          <div className="member-hero-actions">
            <Link className="member-hero-btn-primary" href="/appointment">
              <Icon name="calendar" size={16} />
              <span>{isBn ? "অ্যাপয়েন্টমেন্ট বুক করুন" : "Book appointment"}</span>
            </Link>
            <Link className="member-hero-btn-secondary" href="/dashboard/healthcare/prescriptions">
              <Icon name="clipboard" size={16} />
              <span>{isBn ? "প্রেসক্রিপশন" : "Prescriptions"}</span>
            </Link>
            <Link className="member-hero-btn-secondary" href="/dashboard/healthcare/records">
              <Icon name="activity" size={16} />
              <span>{isBn ? "হেলথ রেকর্ডস" : "Health records"}</span>
            </Link>
          </div>
        </div>

        <Link className="member-hero-readiness" href="/dashboard/profile">
          <div className="member-hero-readiness-top">
            <span>{isBn ? "প্রোফাইল প্রস্তুতি" : "Profile readiness"}</span>
            <strong>{summary.profileCompletion}%</strong>
          </div>
          <div className="member-hero-progress-track" aria-hidden="true">
            <span style={{ width: `${Math.min(100, Math.max(0, summary.profileCompletion))}%` }} />
          </div>
          <small>
            {summary.profileCompletion === 100
              ? isBn
                ? "আপনার প্রোফাইল সম্পূর্ণ প্রস্তুত"
                : "Ready for healthcare & checkout"
              : isBn
                ? "দ্রুত চেকআউটের জন্য তথ্য সম্পন্ন করুন"
                : "Add health & address details"}
          </small>
          <span className="member-hero-readiness-link">
            <span>{isBn ? "প্রোফাইল সম্পন্ন করুন" : "Complete profile"}</span>
            <Icon name="arrow-right" size={15} />
          </span>
        </Link>
      </section>

      <section className="member-kpi-grid" aria-label="Dashboard summary">
        {kpis.map((item) => (
          <Link className={`member-kpi-card member-kpi-tone-${item.tone}`} href={item.href} key={item.href}>
            <div className="member-kpi-top">
              <span className="member-kpi-icon">
                <Icon name={item.icon} size={20} />
              </span>
              <span className="member-kpi-arrow" aria-hidden="true">
                <Icon name="arrow-right" size={15} />
              </span>
            </div>
            <strong className="member-kpi-value">{item.value}</strong>
            <span className="member-kpi-label">{item.label}</span>
            <span className="member-kpi-helper">{item.helper}</span>
          </Link>
        ))}
      </section>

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
              percent: summary.vitalCount > 0 ? 100 : 15,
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

      <div className="content-grid content-grid-main unified-dashboard-grid member-workspace-grid">
        <div className="content-stack">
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
              <div className="compact-list">
                {summary.recentAppointments.map((appointment) => (
                  <Link
                    className="compact-list-item unified-list-link"
                    href={`/dashboard/healthcare/appointments/${appointment.id}`}
                    key={appointment.id}
                  >
                    <div className="list-avatar list-avatar-health">
                      {appointment.doctor.name
                        .split(" ")
                        .slice(1, 3)
                        .map((part) => part[0])
                        .join("") || "DR"}
                    </div>
                    <div className="compact-list-copy">
                      <strong>{localizedText(locale, appointment.doctor.name, appointment.doctor.nameBn)}</strong>
                      <span>
                        {appointment.code} · {appointment.serviceType}
                      </span>
                    </div>
                    <div className="compact-list-meta">
                      <strong>{formatDisplayDate(appointment.appointmentDate)}</strong>
                      <span>{formatDisplayTime(appointment.startTime)}</span>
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
                          {localizedText(locale, rx.doctor.name, rx.doctor.nameBn)} · {formatDisplayDate(rx.appointment.appointmentDate)} · {rx._count.items} {isBn ? "টি ওষুধ" : "medicine(s)"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                          href={`/dashboard/healthcare/prescriptions/${rx.id}`}
                        >
                          {isBn ? "দেখুন" : "View"}
                        </Link>
                        <Link
                          className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
                          href={`/dashboard/healthcare/prescriptions/${rx.id}/print`}
                        >
                          {isBn ? "প্রিন্ট" : "Print"}
                        </Link>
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
              <div className="course-progress-card">
                <div className="course-progress-art" aria-hidden="true">
                  HL
                </div>
                <div className="course-progress-copy">
                  <span className="content-kicker">
                    {localizedText(
                      locale,
                      summary.activeEnrollment.course.category.name,
                      summary.activeEnrollment.course.category.nameBn,
                    )}
                  </span>
                  <h3>
                    {localizedText(
                      locale,
                      summary.activeEnrollment.course.title,
                      summary.activeEnrollment.course.titleBn,
                    )}
                  </h3>
                  <p>{summary.activeEnrollment.course.instructor?.name ?? "Holy Life Academy"}</p>
                  <ProgressBar
                    label={isBn ? "কোর্স অগ্রগতি" : "Course completion"}
                    value={summary.activeEnrollment.progressPercent}
                  />
                  <div className="unified-inline-actions">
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
              <div className="simple-table-wrap">
                <table className="simple-table">
                  <thead>
                    <tr>
                      <th>{isBn ? "অর্ডার" : "Order"}</th>
                      <th>{isBn ? "অবস্থা" : "Status"}</th>
                      <th>{isBn ? "মোট" : "Total"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.recentOrders.map((order) => (
                      <tr key={order.id}>
                        <td>
                          <Link href={`/dashboard/shopping/orders/detail?code=${encodeURIComponent(order.code)}`}>
                            <strong>{order.items[0]?.productName ?? order.code}</strong>
                            <span>
                              {order.code} · {order._count.items} {isBn ? "টি আইটেম" : "item(s)"}
                            </span>
                          </Link>
                        </td>
                        <td>
                          <StatusBadge tone={dashboardStatusTone(order.status)}>
                            {titleCaseStatus(order.status)}
                          </StatusBadge>
                        </td>
                        <td>
                          <strong>{formatMoney(order.grandTotal.toString(), order.currency)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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

        <div className="content-stack">
          <SectionCard
            title={isBn ? "দ্রুত কাজ" : "Quick actions"}
            description={
              isBn ? "আপনার প্রয়োজনীয় কাজগুলোতে এক ক্লিকেই যান।" : "Move directly to your most common tasks."
            }
          >
            <div className="member-quick-tiles">
              {quickTiles.map((tile) => (
                <Link className={`member-quick-tile member-quick-tone-${tile.tone}`} href={tile.href} key={tile.href}>
                  <span className="member-quick-tile-icon">
                    <Icon name={tile.icon} size={18} />
                  </span>
                  <span className="member-quick-tile-label">{tile.label}</span>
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
              <div className="unified-overview-notifications">
                {summary.notifications.map((notification) => (
                  <Link
                    className={notification.isRead ? "is-read" : "is-unread"}
                    href={notification.href ?? "/dashboard/notifications"}
                    key={notification.id}
                  >
                    <span>
                      <strong>{notification.title}</strong>
                      {notification.message ? <small>{notification.message}</small> : null}
                    </span>
                    {!notification.isRead ? (
                      <span className="unified-unread-dot" aria-label={isBn ? "অপঠিত" : "Unread"} />
                    ) : null}
                  </Link>
                ))}
              </div>
            ) : (
              <p className="muted-copy member-empty-note">
                {isBn ? "এখনো কোনো অ্যাকাউন্ট নোটিফিকেশন নেই।" : "No account notifications yet."}
              </p>
            )}
          </SectionCard>

          <SectionCard
            title={isBn ? "প্রোফাইল প্রস্তুতি" : "Profile readiness"}
            description={
              isBn
                ? "একবার প্রোফাইল সম্পন্ন করলে প্রতিটি বিভাগে দ্রুত কাজ করা যায়।"
                : "Complete your identity once and reuse it across every department."
            }
          >
            <div className="unified-profile-progress">
              <ProgressBar label={isBn ? "প্রোফাইল সম্পন্ন" : "Profile completion"} value={summary.profileCompletion} />
              <p>
                {summary.profileCompletion === 100
                  ? isBn
                    ? "আপনার প্রোফাইল স্বাস্থ্যসেবা এবং চেকআউটের জন্য সম্পূর্ণ প্রস্তুত।"
                    : "Your profile is ready for healthcare and checkout workflows."
                  : isBn
                    ? "স্বাস্থ্য তথ্য, জরুরি যোগাযোগ ও ঠিকানা যোগ করলে ভবিষ্যতে কাজ আরও দ্রুত হবে।"
                    : "Add health details, emergency contact, and an address for faster future actions."}
              </p>
              <div className="unified-inline-actions">
                <ButtonLink href="/dashboard/profile" variant="secondary">
                  {isBn ? "প্রোফাইল আপডেট" : "Update profile"}
                </ButtonLink>
                <ButtonLink href="/dashboard/profile/addresses" variant="quiet">
                  {isBn ? "ঠিকানা বই" : "Address book"}
                </ButtonLink>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
