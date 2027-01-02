import Link from "next/link";
import {
  Activity,
  Award,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  HeartHandshake,
  Sparkles,
  Target,
} from "lucide-react";
import { MemberStatStrip } from "@/components/dashboard/member-ui";
import {
  FilterableCardGrid,
  type FilterableGridItem,
  type FilterableGridTab,
} from "@/components/healthcare/filterable-card-grid";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { Progress } from "@/components/ui/progress";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";
import { parseProgramDescription } from "@/lib/programs/program-content";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

function formatShortDate(date: Date | null, locale: string) {
  if (!date) return null;
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getEnrollmentStatusVariant(status: string): "success" | "info" | "warning" | "secondary" {
  switch (status) {
    case "ACTIVE":
      return "success";
    case "COMPLETED":
      return "info";
    case "PAUSED":
      return "warning";
    default:
      return "secondary";
  }
}

function getEnrollmentStatusLabel(status: string, locale: string) {
  if (locale !== "bn") {
    return status.charAt(0) + status.slice(1).toLowerCase();
  }
  switch (status) {
    case "ACTIVE":
      return "চলমান";
    case "COMPLETED":
      return "সম্পন্ন";
    case "PAUSED":
      return "বিরতি";
    default:
      return status;
  }
}

export default async function MemberWellnessProgramsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [session, preferences, query] = await Promise.all([
    requireAuthenticatedSession("/dashboard/healthcare/programs"),
    getUiPreferences(),
    searchParams,
  ]);
  const locale = preferences.locale;
  const isBn = locale === "bn";

  const [enrollments, available] = await Promise.all([
    db.wellnessEnrollment.findMany({
      where: { userId: session.user.id, status: { not: "CANCELLED" } },
      include: {
        program: {
          include: {
            coach: { select: { name: true } },
            liveSessions: {
              where: { status: { in: ["LIVE", "SCHEDULED"] } },
              select: { id: true, status: true, roomCode: true },
              orderBy: [{ status: "asc" }, { scheduledAt: "asc" }],
              take: 1,
            },
            _count: { select: { milestones: true, liveSessions: true } },
          },
        },
        currentMilestone: { select: { title: true, titleBn: true } },
        _count: { select: { checkIns: true, healthLogs: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    db.wellnessProgram.findMany({
      where: {
        status: "ACTIVE",
        allowSelfEnrollment: true,
        enrollments: { none: { userId: session.user.id } },
      },
      include: {
        coach: { select: { name: true } },
        _count: { select: { milestones: true } },
      },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      take: 24,
    }),
  ]);

  const enrollmentIds = enrollments.map((item) => item.id);
  const paymentAccounts = enrollmentIds.length
    ? await db.paymentAccount.findMany({
        where: {
          userId: session.user.id,
          domain: "HEALTHCARE",
          referenceType: "WellnessEnrollment",
          referenceId: { in: enrollmentIds },
        },
        select: {
          id: true,
          referenceId: true,
          status: true,
          amountDue: true,
          paidAmount: true,
          refundedAmount: true,
          currency: true,
        },
      })
    : [];
  const paymentByEnrollment = new Map(paymentAccounts.map((account) => [account.referenceId, account]));

  const activeCount = enrollments.filter((e) => e.status === "ACTIVE").length;
  const completedCount = enrollments.filter((e) => e.status === "COMPLETED").length;
  const unpaidCount = enrollments.filter((enrollment) => {
    const isPaidProgram = Number(enrollment.program.price) > 0;
    if (!isPaidProgram) return false;
    const payment = paymentByEnrollment.get(enrollment.id);
    const netPaid = payment ? Math.max(0, Number(payment.paidAmount) - Number(payment.refundedAmount)) : 0;
    const outstanding = Math.max(0, Number(enrollment.program.price) - netPaid);
    return payment?.status !== "PAID" || outstanding > 0;
  }).length;
  const avgProgress = enrollments.length
    ? Math.round(enrollments.reduce((sum, e) => sum + e.progressPercent, 0) / enrollments.length)
    : 0;

  const freeAvailableCount = available.filter((program) => Number(program.price) <= 0).length;
  const paidAvailableCount = available.length - freeAvailableCount;

  const enrolledFilterTabs: FilterableGridTab[] = [
    { id: "all", label: isBn ? "সব" : "All", count: enrollments.length },
    { id: "active", label: isBn ? "চলমান" : "Active", count: activeCount },
    { id: "completed", label: isBn ? "সম্পন্ন" : "Completed", count: completedCount },
    ...(unpaidCount > 0
      ? [{ id: "payment_due", label: isBn ? "পেমেন্ট বাকি" : "Payment due", count: unpaidCount }]
      : []),
  ];

  const enrolledGridItems: FilterableGridItem[] = enrollments.map((enrollment) => {
    const coachName = enrollment.program.coach?.name ?? (isBn ? "Holy Life টিম" : "Holy Life team");
    const programTitle = isBn ? enrollment.program.nameBn || enrollment.program.name : enrollment.program.name;
    const programSummary = isBn
      ? enrollment.program.summaryBn || enrollment.program.summary
      : enrollment.program.summary;
    const coverImageUrl = parseProgramDescription(enrollment.program.description).meta.coverImageUrl;
    const nextLive = enrollment.program.liveSessions[0] ?? null;
    const isPaidProgram = Number(enrollment.program.price) > 0;
    const payment = isPaidProgram ? paymentByEnrollment.get(enrollment.id) : undefined;
    const netPaid = payment ? Math.max(0, Number(payment.paidAmount) - Number(payment.refundedAmount)) : 0;
    const outstanding = isPaidProgram ? Math.max(0, Number(enrollment.program.price) - netPaid) : 0;
    const needsPayment = isPaidProgram && (payment?.status !== "PAID" || outstanding > 0);
    const nextCheckInLabel = formatShortDate(enrollment.nextCheckInAt, locale);
    const milestoneTitle = enrollment.currentMilestone
      ? isBn
        ? enrollment.currentMilestone.titleBn || enrollment.currentMilestone.title
        : enrollment.currentMilestone.title
      : null;

    const accentClass = needsPayment
      ? "bg-amber-500"
      : enrollment.status === "COMPLETED"
        ? "bg-sky-500"
        : "bg-teal-600";

    const tags = [
      enrollment.status === "ACTIVE" ? "active" : "",
      enrollment.status === "COMPLETED" ? "completed" : "",
      needsPayment ? "payment_due" : "",
    ].filter(Boolean);

    return {
      id: enrollment.id,
      searchText: `${programTitle} ${programSummary ?? ""} ${coachName} ${enrollment.goal ?? ""}`,
      tags,
      content: (
        <Card
          className="flex flex-col justify-between overflow-hidden border-border bg-card shadow-2xs transition-all duration-150 hover:border-zinc-400/80 hover:shadow-xs dark:hover:border-zinc-600"
          key={enrollment.id}
        >
          <div className={cn("h-1 w-full", accentClass)} />
          {coverImageUrl ? (
            <div className="relative aspect-[16/8] w-full overflow-hidden bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt={programTitle}
                className="h-full w-full object-cover"
                src={coverImageUrl}
              />
            </div>
          ) : null}
          <div className="space-y-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                  <HeartHandshake className="size-4.5" />
                </span>
                <div className="min-w-0 space-y-0.5">
                  <span className="block truncate text-xs font-medium text-muted-foreground">
                    {coachName}
                  </span>
                  <h3 className="text-base font-semibold tracking-tight text-foreground">
                    {programTitle}
                  </h3>
                </div>
              </div>
              <Badge variant={getEnrollmentStatusVariant(enrollment.status)}>
                {getEnrollmentStatusLabel(enrollment.status, locale)}
              </Badge>
            </div>

            {programSummary ? (
              <p className="text-sm leading-relaxed text-muted-foreground">{programSummary}</p>
            ) : null}

            {needsPayment ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/35 dark:text-amber-200">
                <div className="flex items-center gap-2">
                  <CreditCard className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span className="font-medium">
                    {isBn
                      ? `বকেয়া ফি: ${formatMoney(outstanding, enrollment.program.currency)}`
                      : `Payment due: ${formatMoney(outstanding, enrollment.program.currency)}`}
                  </span>
                </div>
                <Badge variant="warning">{isBn ? "বাকি" : "Unpaid"}</Badge>
              </div>
            ) : null}

            <div className="space-y-2.5 rounded-xl border border-border/70 bg-muted/30 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-muted-foreground">
                  {isBn ? "সামগ্রিক অগ্রগতি" : "Overall progress"}
                </span>
                <span className="font-bold tabular-nums text-foreground">
                  {enrollment.progressPercent}%
                </span>
              </div>
              <Progress value={enrollment.progressPercent} />
              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-card px-2 py-0.5">
                  <CalendarDays className="size-3 text-teal-600 dark:text-teal-400" />
                  {isBn
                    ? `${enrollment.program.durationDays} দিনের প্ল্যান`
                    : `${enrollment.program.durationDays}-day plan`}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-card px-2 py-0.5">
                  <ClipboardList className="size-3 text-teal-600 dark:text-teal-400" />
                  {isBn
                    ? `${enrollment._count.checkIns}টি চেক-ইন`
                    : `${enrollment._count.checkIns} check-ins`}
                </span>
                {nextCheckInLabel ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50/70 px-2 py-0.5 font-medium text-teal-800 dark:border-teal-800/50 dark:bg-teal-950/40 dark:text-teal-200">
                    {isBn ? `পরবর্তী: ${nextCheckInLabel}` : `Next: ${nextCheckInLabel}`}
                  </span>
                ) : null}
              </div>
            </div>

            <div className={cn("grid grid-cols-1 gap-2.5", enrollment.goal || milestoneTitle ? "sm:grid-cols-2" : "")}>
              <div className="space-y-1 rounded-lg border border-border/70 bg-card p-3">
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {isPaidProgram ? (isBn ? "পেমেন্ট অবস্থা" : "Payment status") : isBn ? "প্রোগ্রাম ফি" : "Program fee"}
                </span>
                {isPaidProgram ? (
                  !needsPayment ? (
                    <Badge variant="success">{isBn ? "পরিশোধিত" : "Paid"}</Badge>
                  ) : (
                    <span className="text-xs font-semibold tabular-nums text-foreground">
                      {formatMoney(enrollment.program.price, enrollment.program.currency)}
                    </span>
                  )
                ) : (
                  <Badge variant="secondary">{isBn ? "ফ্রি প্রোগ্রাম" : "Free program"}</Badge>
                )}
              </div>

              {milestoneTitle || enrollment.goal ? (
                <div className="space-y-1 rounded-lg border border-border/70 bg-card p-3">
                  <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <Target className="size-3 text-teal-600 dark:text-teal-400" />
                    <span>{milestoneTitle ? (isBn ? "বর্তমান মাইলস্টোন" : "Current milestone") : isBn ? "লক্ষ্য" : "Goal"}</span>
                  </span>
                  <p className="line-clamp-2 text-xs font-medium text-foreground">
                    {milestoneTitle || enrollment.goal}
                  </p>
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border/70 bg-muted/20 px-5 py-3.5">
            {needsPayment ? (
              <Link
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "h-9 rounded-lg border px-4 text-xs font-semibold shadow-xs hover:opacity-95",
                )}
                href={payment?.id ? `/dashboard/payments?pay=${payment.id}` : "/dashboard/payments"}
                style={TEAL_BUTTON_STYLE}
              >
                {isBn ? "পেমেন্ট সম্পন্ন করুন" : "Complete payment"}
              </Link>
            ) : null}
            <Link
              className={cn(
                buttonVariants({ variant: needsPayment ? "outline" : "default", size: "sm" }),
                "h-9 rounded-lg px-4 text-xs font-semibold",
              )}
              href={`/dashboard/healthcare/programs/${enrollment.id}`}
              style={!needsPayment ? TEAL_BUTTON_STYLE : undefined}
            >
              {isBn ? "অগ্রগতি ও হেলথ ট্র্যাক" : "Open tracking & live"}
            </Link>
            {!needsPayment && nextLive ? (
              <Link
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold !text-white transition",
                  nextLive.status === "LIVE" ? "bg-rose-600 hover:bg-rose-500" : "bg-emerald-700 hover:bg-emerald-600",
                )}
                href={`/programs/live/${nextLive.roomCode}`}
              >
                <Icon name="video" size={14} />
                {nextLive.status === "LIVE" ? (isBn ? "লাইভে জয়েন" : "Join Live") : isBn ? "ক্লাস রুম" : "Class Room"}
              </Link>
            ) : null}
            <Link
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 rounded-lg px-3.5 text-xs")}
              href={`/dashboard/healthcare/programs/${enrollment.id}/transformation-report`}
            >
              {isBn ? "রূপান্তর রিপোর্ট" : "Transformation report"}
            </Link>
          </div>
        </Card>
      ),
    };
  });

  const availableFilterTabs: FilterableGridTab[] = [
    { id: "all", label: isBn ? "সব প্রোগ্রাম" : "All programs", count: available.length },
    { id: "free", label: isBn ? "ফ্রি" : "Free", count: freeAvailableCount },
    { id: "paid", label: isBn ? "পেইড" : "Paid", count: paidAvailableCount },
  ];

  const availableGridItems: FilterableGridItem[] = available.map((program) => {
    const coachName = program.coach?.name ?? (isBn ? "Holy Life টিম" : "Holy Life team");
    const programTitle = isBn ? program.nameBn || program.name : program.name;
    const programSummary = isBn ? program.summaryBn || program.summary : program.summary;
    const isPaid = Number(program.price) > 0;
    const priceLabel = isPaid ? formatMoney(program.price, program.currency) : isBn ? "ফ্রি" : "Free";

    return {
      id: program.id,
      searchText: `${programTitle} ${programSummary ?? ""} ${coachName}`,
      tags: [isPaid ? "paid" : "free"],
      content: (
        <Card
          className="flex flex-col justify-between overflow-hidden border-border bg-card shadow-2xs transition-all duration-150 hover:border-teal-500/60 hover:shadow-xs dark:hover:border-teal-500/50"
          key={program.id}
        >
          <div className="space-y-3.5 p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Icon name="doctor" size={14} />
                <span className="truncate">{coachName}</span>
              </span>
              <Badge variant={isPaid ? "secondary" : "success"}>{priceLabel}</Badge>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                {programTitle}
              </h3>
              {programSummary ? (
                <p className="text-sm leading-relaxed text-muted-foreground">{programSummary}</p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className="rounded-md border border-border bg-muted/40 px-2 py-0.5 font-medium">
                {isBn ? `${program.durationDays} দিন` : `${program.durationDays} days`}
              </span>
              <span className="rounded-md border border-border bg-muted/40 px-2 py-0.5 font-medium">
                {isBn
                  ? `প্রতি ${program.checkInCadenceDays} দিনে চেক-ইন`
                  : `Every ${program.checkInCadenceDays}d check-in`}
              </span>
              {program._count.milestones > 0 ? (
                <span className="rounded-md border border-border bg-muted/40 px-2 py-0.5 font-medium">
                  {isBn
                    ? `${program._count.milestones}টি মাইলস্টোন`
                    : `${program._count.milestones} milestones`}
                </span>
              ) : null}
            </div>

            {/* Included highlights for first-time clarity */}
            <ul className="space-y-1.5 rounded-xl border border-border/60 bg-secondary/25 p-3 text-xs text-muted-foreground">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="size-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                <span>
                  {isBn ? "ধাপে ধাপে মাইলস্টোন ও দৈনিক নির্দেশনা" : "Structured milestones & daily guidance"}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="size-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                <span>
                  {isBn ? "কোচের সাথে নিয়মিত চেক-ইন ও ফিডব্যাক" : "Guided check-ins & coach feedback"}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="size-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                <span>
                  {isBn ? "প্রগ্রেস চার্ট ও রূপান্তর রিপোর্ট" : "Progress charts & transformation report"}
                </span>
              </li>
            </ul>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-border/70 bg-muted/20 px-5 py-3.5">
            <div className="min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                {isBn ? "প্রোগ্রাম ফি" : "Program fee"}
              </span>
              <strong className="text-sm font-bold tabular-nums text-foreground">
                {isPaid
                  ? formatMoney(program.price, program.currency)
                  : isBn
                    ? "সম্পূর্ণ ফ্রি"
                    : "Free program"}
              </strong>
            </div>
            <form action={`/api/dashboard/healthcare/programs/${program.id}/enroll`} method="post">
              <button
                className="inline-flex h-9 items-center justify-center rounded-lg border px-4 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                style={TEAL_BUTTON_STYLE}
                type="submit"
              >
                {isPaid
                  ? isBn
                    ? "যোগ দিন ও পেমেন্ট করুন"
                    : "Join & pay"
                  : isBn
                    ? "যোগ দিন"
                    : "Join program"}
              </button>
            </form>
          </div>
        </Card>
      ),
    };
  });

  return (
    <div className="dashboard-page member-page-stack space-y-6">
      <PageHeader
        actions={
          <Link
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 px-3.5")}
            href="/dashboard/healthcare/records"
          >
            <Icon name="activity" size={15} />
            {isBn ? "হেলথ রেকর্ডস" : "Health records"}
          </Link>
        }
        breadcrumbs={[
          { label: isBn ? "ড্যাশবোর্ড" : "Dashboard", href: "/dashboard" },
          { label: isBn ? "স্বাস্থ্যসেবা" : "Healthcare", href: "/dashboard/healthcare/appointments" },
          { label: isBn ? "সুস্থতা প্রোগ্রাম" : "Wellness programs" },
        ]}
        description={
          isBn
            ? "ডায়েট, ওজন নিয়ন্ত্রণ ও লাইফস্টাইল প্রোগ্রামে যোগ দিন, সাপ্তাহিক চেক-ইন ট্র্যাক করুন এবং আপনার ট্রান্সফরমেশন রিপোর্ট দেখুন।"
            : "Join structured wellness and lifestyle programs, follow weekly check-ins with your coach, and review your transformation report."
        }
        eyebrow={isBn ? "আমার স্বাস্থ্য" : "Guided care"}
        title={isBn ? "সুস্থতা প্রোগ্রাম" : "Wellness programs"}
      />

      {query.error ? (
        <Alert variant="destructive">
          <AlertDescription>{query.error}</AlertDescription>
        </Alert>
      ) : null}
      {query.success ? (
        <Alert variant="success">
          <AlertDescription>{query.success}</AlertDescription>
        </Alert>
      ) : null}

      {/* Simple 3-Step Guide */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {[
          {
            step: "1",
            icon: Sparkles,
            title: isBn ? "একটি প্ল্যান বেছে নিন" : "Choose a plan",
            body: isBn
              ? "আপনার লক্ষ্য অনুযায়ী ফ্রি অথবা পেইড গাইডেড সুস্থতা প্রোগ্রামে এনরোল করুন।"
              : "Enroll in a free or guided wellness, nutrition, or lifestyle plan that fits your goal.",
          },
          {
            step: "2",
            icon: Activity,
            title: isBn ? "চেক-ইন ও অগ্রগতি ট্র্যাক করুন" : "Follow milestones & check-ins",
            body: isBn
              ? "সাপ্তাহিক মাইলস্টোন সম্পন্ন করুন, কোচের ফিডব্যাক পান এবং নিজের ওজন ও ভাইটালস আপডেট করুন।"
              : "Complete milestones, track weekly progress, and receive feedback from your coach.",
          },
          {
            step: "3",
            icon: Award,
            title: isBn ? "ট্রান্সফরমেশন রিপোর্ট দেখুন" : "Review transformation",
            body: isBn
              ? "শুরু থেকে শেষ পর্যন্ত আপনার পরিবর্তন চার্টে দেখুন এবং রিপোর্ট প্রিন্ট বা ডাউনলোড করুন।"
              : "Track your before/after progress charts and download your full transformation report.",
          },
        ].map((item) => {
          const StepIcon = item.icon;
          return (
            <div
              className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3.5 shadow-2xs"
              key={item.step}
            >
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                <StepIcon className="size-4" />
              </span>
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                    {isBn ? `ধাপ ${item.step}` : `Step ${item.step}`}
                  </span>
                  <strong className="truncate text-xs font-semibold text-foreground">
                    {item.title}
                  </strong>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            </div>
          );
        })}
      </div>

      <MemberStatStrip
        ariaLabel={isBn ? "প্রোগ্রাম সারসংক্ষেপ" : "Wellness programs summary"}
        items={[
          {
            label: isBn ? "আমার প্রোগ্রাম" : "Enrolled programs",
            value: String(enrollments.length),
            helper: isBn
              ? `${activeCount}টি চলমান · ${completedCount}টি সম্পন্ন`
              : `${activeCount} active · ${completedCount} completed`,
            icon: "heart",
            tone: "health",
          },
          {
            label: isBn ? "গড় অগ্রগতি" : "Average progress",
            value: `${avgProgress}%`,
            helper: isBn ? "সকল এনরোল করা প্রোগ্রাম জুড়ে" : "Across all enrolled programs",
            icon: "activity",
            tone: "learning",
          },
          {
            label: isBn ? "নতুন যোগদানের সুযোগ" : "Available to join",
            value: String(available.length),
            helper: isBn
              ? `${freeAvailableCount}টি ফ্রি · ${paidAvailableCount}টি পেইড`
              : `${freeAvailableCount} free · ${paidAvailableCount} paid`,
            icon: "clipboard",
            tone: "neutral",
          },
        ]}
      />

      <SectionCard
        description={
          isBn
            ? "আপনার বর্তমান ও সম্পন্ন প্রোগ্রামের মাইলস্টোন, পেমেন্ট ও সাপ্তাহিক অগ্রগতি।"
            : "Manage progress, milestones, and payment status for your enrolled wellness programs."
        }
        title={isBn ? "আমার প্রোগ্রাম" : "My programs"}
      >
        {enrollments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-border bg-card text-teal-700 shadow-xs dark:text-teal-300">
              <HeartHandshake className="size-5" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-foreground">
              {isBn ? "এখনো কোনো প্রোগ্রাম যুক্ত হয়নি" : "No wellness program enrolled yet"}
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
              {isBn
                ? "নিচের উপলব্ধ প্রোগ্রামগুলো থেকে সরাসরি যোগ দিন অথবা কনসালটেশনের মাধ্যমে আপনার কোচের কাছ থেকে নির্ধারিত পরিকল্পনা নিন।"
                : "Join an open program below or book a consultation to receive a personalized wellness plan from your doctor or coach."}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 px-4")}
                href="/appointment"
              >
                {isBn ? "কনসালটেশন বুক করুন" : "Book consultation"}
              </Link>
              <Link
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "h-9 rounded-lg border px-4 text-xs font-semibold",
                )}
                href="/dashboard/healthcare/records"
                style={TEAL_BUTTON_STYLE}
              >
                {isBn ? "হেলথ ট্র্যাকিং খুলুন" : "Open health tracking"}
              </Link>
            </div>
          </div>
        ) : (
          <FilterableCardGrid
            emptyMessage={
              isBn
                ? "এই ফিল্টারে কোনো প্রোগ্রাম পাওয়া যায়নি।"
                : "No enrolled programs match this filter."
            }
            filters={enrolledFilterTabs}
            gridClassName="grid grid-cols-1 gap-4 xl:grid-cols-2"
            items={enrolledGridItems}
          />
        )}
      </SectionCard>

      {available.length > 0 ? (
        <SectionCard
          description={
            isBn
              ? "সেলফ-এনরোলমেন্ট চালু থাকা প্রোগ্রামে এখান থেকে সার্চ ও ফিল্টার করে সরাসরি যোগ দিন।"
              : "Browse, search, and filter structured programs with self-enrollment open now."
          }
          title={isBn ? "যে প্রোগ্রামে যোগ দিতে পারেন" : "Available programs"}
        >
          <FilterableCardGrid
            emptyMessage={
              isBn
                ? "আপনার সার্চ বা ফিল্টারের সাথে কোনো প্রোগ্রাম মেলেনি।"
                : "No available programs match your search or filter."
            }
            filters={availableFilterTabs}
            gridClassName="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
            items={availableGridItems}
            searchable
            searchPlaceholder={isBn ? "প্রোগ্রাম বা কোচ খুঁজুন..." : "Search programs or coach..."}
          />
        </SectionCard>
      ) : null}
    </div>
  );
}
