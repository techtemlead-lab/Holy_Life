import Link from "next/link";
import {
  Award,
  BarChart3,
  BookOpen,
  ClipboardList,
  CreditCard,
  FolderKanban,
  GraduationCap,
  HelpCircle,
  Layers,
  MessageSquareText,
  PlaySquare,
  Users,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { localizedText } from "@/lib/i18n/content";
import { getLocale } from "@/lib/i18n/server";
import { availablePaymentGatewayProviders, paymentGatewayConfig } from "@/lib/payments/gateway/config";
import { listActiveRuntimeGateways } from "@/lib/payments/gateway/runtime";

export const dynamic = "force-dynamic";

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

function courseStatusLabel(status: string, isBn: boolean): string {
  if (!isBn) {
    if (status === "DRAFT") return "Draft";
    if (status === "PUBLISHED") return "Published";
    if (status === "UNPUBLISHED") return "Unpublished";
    if (status === "ARCHIVED") return "Archived";
    return status;
  }
  if (status === "DRAFT") return "খসড়া";
  if (status === "PUBLISHED") return "প্রকাশিত";
  if (status === "UNPUBLISHED") return "অপ্রকাশিত";
  if (status === "ARCHIVED") return "আর্কাইভড";
  return status;
}

export default async function LearningControlCenter() {
  const session = await requirePermission("learning.courses.course.view", "/admin/learning");
  const canViewFinance = hasPermission(session.user, "system.finance.payment.view");
  const locale = await getLocale();
  const isBn = locale === "bn";
  const providers = availablePaymentGatewayProviders();

  const [
    courseCounts,
    enrollments,
    assignments,
    quizzes,
    certificates,
    pendingReviews,
    recentCourses,
    paymentAccounts,
    runtimeGateways,
  ] = await Promise.all([
    db.course.groupBy({ by: ["status"], _count: { _all: true } }),
    db.courseEnrollment.findMany({ select: { userId: true, status: true, progressPercent: true } }),
    db.courseAssignment.count({ where: { status: { not: "ARCHIVED" } } }),
    db.quiz.count({ where: { status: "PUBLISHED" } }),
    db.courseCertificate.count({ where: { status: "ISSUED" } }),
    db.courseReview.count({ where: { status: "PENDING" } }),
    db.course.findMany({
      where: { status: { not: "ARCHIVED" } },
      orderBy: { updatedAt: "desc" },
      take: 10,
      include: {
        category: { select: { name: true, nameBn: true } },
        instructor: { select: { name: true, nameBn: true } },
        _count: { select: { enrollments: true, modules: true, quizzes: true, assignments: true } },
      },
    }),
    canViewFinance
      ? db.paymentAccount.findMany({
          where: { domain: "LEARNING" },
          select: { status: true, amountDue: true, paidAmount: true, refundedAmount: true },
        })
      : Promise.resolve([]),
    listActiveRuntimeGateways(),
  ]);

  const courseStatus = new Map(courseCounts.map((item) => [item.status, item._count._all]));
  const activeEnrollments = enrollments.filter((item) => item.status === "ACTIVE").length;
  const completedEnrollments = enrollments.filter((item) => item.status === "COMPLETED").length;
  const uniqueStudents = new Set(enrollments.map((item) => item.userId)).size;
  const averageProgress = enrollments.length
    ? Math.round(enrollments.reduce((sum, item) => sum + item.progressPercent, 0) / enrollments.length)
    : 0;

  const finance = paymentAccounts.reduce(
    (summary, account) => {
      const due = Number(account.amountDue);
      const paid = Number(account.paidAmount);
      const refunded = Number(account.refundedAmount);
      summary.due += due;
      summary.paid += paid;
      summary.refunded += refunded;
      summary.outstanding += Math.max(0, due - Math.max(0, paid - refunded));
      if (account.status === "PENDING_VERIFICATION") summary.pending += 1;
      return summary;
    },
    { due: 0, paid: 0, refunded: 0, outstanding: 0, pending: 0 },
  );

  const onlineLabels = runtimeGateways.length
    ? runtimeGateways.map((gw) => gw.name)
    : providers.map((item) => (item === "BKASH" ? "bKash" : "SSLCOMMERZ"));

  const opsLinks = [
    { href: "/admin/learning/courses", label: isBn ? "কোর্সসমূহ" : "Courses", desc: isBn ? "ক্যাটালগ ও মূল্য" : "Catalog & pricing", icon: BookOpen },
    { href: "/admin/learning/courses/create", label: isBn ? "কোর্স তৈরি করুন" : "Create course", desc: isBn ? "নতুন কোর্স ও থাম্বনেইল" : "New course & thumbnail", icon: GraduationCap },
    { href: "/admin/learning/courses/content", label: isBn ? "মডিউল ও ভিডিও" : "Modules & videos", desc: isBn ? "ইউটিউব বা লোকাল আপলোড" : "YouTube or local upload", icon: Video },
    { href: "/admin/learning/courses/lessons", label: isBn ? "পাঠসমূহ" : "Lessons", desc: isBn ? "ক্রম, ধরন ও প্রিভিউ" : "Order, type & preview", icon: PlaySquare },
    { href: "/admin/learning/courses/categories", label: isBn ? "ক্যাটাগরি" : "Categories", desc: isBn ? "কোর্স শ্রেণিবিভাগ" : "Course taxonomy", icon: FolderKanban },
    { href: "/admin/learning/courses/instructors", label: isBn ? "প্রশিক্ষক" : "Instructors", desc: isBn ? "ডাক্তার ও শিক্ষক" : "Doctors & teachers", icon: Users },
    { href: "/admin/learning/enrollments", label: isBn ? "এনরোলমেন্ট" : "Enrollments", desc: isBn ? "শিক্ষার্থী ও এক্সেস" : "Learners & access", icon: Layers },
    { href: "/admin/learning/assignments", label: isBn ? "অ্যাসাইনমেন্ট" : "Assignments", desc: isBn ? "কাজ ও মূল্যায়ন" : "Tasks & grading", icon: ClipboardList },
    { href: "/admin/learning/assessments", label: isBn ? "কুইজসমূহ" : "Quizzes", desc: isBn ? "MCQ ও পাস স্কোর" : "MCQs & passing score", icon: HelpCircle },
    { href: "/admin/learning/certificates", label: isBn ? "সার্টিফিকেট" : "Certificates", desc: isBn ? "প্রদত্ত সনদপত্র" : "Issued credentials", icon: Award },
    { href: "/admin/learning/reviews", label: isBn ? "রিভিউ" : "Reviews", desc: isBn ? "শিক্ষার্থীদের রেটিং" : "Student ratings", icon: MessageSquareText },
    { href: "/admin/learning/reports", label: isBn ? "রিপোর্টস" : "Reports", desc: isBn ? "পারফরম্যান্স ও আয়" : "Performance & revenue", icon: BarChart3 },
    ...(canViewFinance
      ? [{ href: "/admin/learning/payments/online", label: isBn ? "পেমেন্টস" : "Payments", desc: isBn ? "অনলাইন গেটওয়ে লেজার" : "Online gateway ledger", icon: CreditCard }]
      : []),
  ];

  return (
    <div className="admin-page space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
          { label: isBn ? "কোর্স ব্যবস্থাপনা" : "Course management" },
        ]}
        eyebrow={isBn ? "লার্নিং বিভাগ" : "Learning department"}
        title={isBn ? "কোর্স কন্ট্রোল সেন্টার" : "Course control center"}
        description={
          isBn
            ? "কোর্স তৈরি করুন, ইউটিউব বা লোকাল ভিডিওসহ মডিউল সাজান এবং শিক্ষার্থী, কুইজ, অ্যাসাইনমেন্ট, সার্টিফিকেট ও পেমেন্ট পরিচালনা করুন।"
            : "Create courses, organize modules with YouTube or local uploaded videos, manage students, quizzes, assignments, certificates, and payments."
        }
        actions={
          <Link
            className="inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
            href="/admin/learning/courses/create"
            style={TEAL_BUTTON_STYLE}
          >
            <GraduationCap className="size-4" />
            <span>{isBn ? "কোর্স তৈরি করুন" : "Create course"}</span>
          </Link>
        }
      />

      <div className="metric-grid metric-grid-four">
        <MetricCard
          icon="learning"
          label={isBn ? "প্রকাশিত কোর্স" : "Published courses"}
          value={String(courseStatus.get("PUBLISHED") ?? 0)}
          helper={
            isBn
              ? `${courseStatus.get("DRAFT") ?? 0} খসড়া · ${courseStatus.get("UNPUBLISHED") ?? 0} অপ্রকাশিত`
              : `${courseStatus.get("DRAFT") ?? 0} draft · ${courseStatus.get("UNPUBLISHED") ?? 0} unpublished`
          }
          tone="learning"
        />
        <MetricCard
          icon="users"
          label={isBn ? "সক্রিয় শিক্ষার্থী" : "Active learners"}
          value={String(activeEnrollments)}
          helper={isBn ? `${uniqueStudents} জন মোট শিক্ষার্থী` : `${uniqueStudents} unique students`}
          tone="neutral"
        />
        <MetricCard
          icon="clipboard"
          label={isBn ? "গড় অগ্রগতি" : "Average progress"}
          value={`${averageProgress}%`}
          helper={isBn ? `${completedEnrollments} টি সম্পন্ন এনরোলমেন্ট` : `${completedEnrollments} completed enrollments`}
          tone="success"
        />
        <MetricCard
          icon="file"
          label={isBn ? "অপেক্ষমাণ রিভিউ" : "Pending reviews"}
          value={String(pendingReviews)}
          helper={isBn ? `${certificates} টি সার্টিফিকেট প্রদান` : `${certificates} certificates issued`}
          tone={pendingReviews ? "warning" : "neutral"}
        />
      </div>

      {canViewFinance ? (
        <SectionCard
          title={isBn ? "কোর্স আয় ও পেমেন্ট নিয়ন্ত্রণ" : "Course revenue & payment control"}
          description={
            isBn
              ? "আপনার সক্রিয় অনলাইন পেমেন্ট গেটওয়ে দ্বারা পরিচালিত অডিটেড কোর্স আয়।"
              : "Audited learning-only finance metrics powered by your active online payment gateways."
          }
          action={
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground hover:bg-secondary"
              href="/admin/learning/payments/online"
            >
              <CreditCard className="size-3.5 text-teal-600" />
              <span>{isBn ? "কোর্স পেমেন্ট খুলুন" : "Open course payments"}</span>
            </Link>
          }
        >
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-secondary/30 p-3.5">
              <span className="block text-[11px] font-medium text-muted-foreground">
                {isBn ? "মোট প্রাপ্য" : "Course amount due"}
              </span>
              <strong className="mt-1 block text-lg font-bold tabular-nums text-foreground">
                {formatMoney(finance.due, "BDT")}
              </strong>
            </div>
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <span className="block text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                {isBn ? "যাচাইকৃত মোট পরিশোধ" : "Verified gross paid"}
              </span>
              <strong className="mt-1 block text-lg font-bold tabular-nums text-emerald-900 dark:text-emerald-100">
                {formatMoney(finance.paid, "BDT")}
              </strong>
            </div>
            <div className="rounded-xl border border-border bg-secondary/30 p-3.5">
              <span className="block text-[11px] font-medium text-muted-foreground">
                {isBn ? "রিফান্ড" : "Refunded"}
              </span>
              <strong className="mt-1 block text-lg font-bold tabular-nums text-foreground">
                {formatMoney(finance.refunded, "BDT")}
              </strong>
            </div>
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/30">
              <span className="block text-[11px] font-medium text-amber-800 dark:text-amber-300">
                {isBn ? "বকেয়া" : "Outstanding"}
              </span>
              <strong className="mt-1 block text-lg font-bold tabular-nums text-amber-900 dark:text-amber-100">
                {formatMoney(finance.outstanding, "BDT")}
              </strong>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span>
              {isBn ? "গেটওয়ে মোড:" : "Gateway mode:"}{" "}
              <strong className="text-foreground">{paymentGatewayConfig.mode}</strong>
            </span>
            <span>
              {isBn ? "সক্রিয় প্রোভাইডার:" : "Active providers:"}{" "}
              <strong className="text-foreground">
                {onlineLabels.length ? onlineLabels.join(" + ") : isBn ? "কনফিগার করা নেই" : "None configured"}
              </strong>
            </span>
            {finance.pending > 0 ? (
              <Badge variant="warning">
                {isBn ? `${finance.pending} টি পর্যালোচনার অপেক্ষায়` : `${finance.pending} pending review`}
              </Badge>
            ) : null}
          </div>
        </SectionCard>
      ) : null}

      <SectionCard
        title={isBn ? "বিভাগীয় কার্যক্রম" : "Department operations"}
        description={
          isBn
            ? "সরাসরি কোর্স তৈরি, মডিউল ও ভিডিও স্টুডিও, শিক্ষার্থী, কুইজ, সার্টিফিকেট বা রিপোর্টে যান।"
            : "Jump straight into course creation, module & video studio, learners, assessments, certificates, or reports."
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {opsLinks.map((item) => {
            const IconComp = item.icon;
            return (
              <Link
                className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3.5 transition-all hover:border-teal-500/60 hover:bg-secondary/35 hover:shadow-xs"
                href={item.href}
                key={item.href}
              >
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 transition-colors group-hover:bg-teal-600 group-hover:text-white dark:bg-teal-950/60 dark:text-teal-300">
                  <IconComp className="size-4" />
                </span>
                <div className="min-w-0">
                  <strong className="block truncate text-sm font-semibold text-foreground">
                    {item.label}
                  </strong>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {item.desc}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard
        title={isBn ? "সম্প্রতি আপডেট করা কোর্সসমূহ" : "Recently updated courses"}
        description={
          isBn
            ? `${recentCourses.length} টি বর্তমান কোর্স`
            : `${recentCourses.length} current course record${recentCourses.length === 1 ? "" : "s"}`
        }
        action={
          <Link
            className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-300"
            href="/admin/learning/courses"
          >
            {isBn ? "সব কোর্স দেখুন →" : "Manage all courses →"}
          </Link>
        }
      >
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-secondary/45 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">{isBn ? "কোর্স" : "Course"}</th>
                <th className="px-4 py-3">{isBn ? "মূল্য" : "Price"}</th>
                <th className="px-4 py-3">{isBn ? "কারিকুলাম" : "Curriculum"}</th>
                <th className="px-4 py-3">{isBn ? "শিক্ষার্থী" : "Students"}</th>
                <th className="px-4 py-3">{isBn ? "স্ট্যাটাস" : "Status"}</th>
                <th className="px-4 py-3 text-right">{isBn ? "পদক্ষেপ" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 bg-card">
              {recentCourses.map((course) => {
                const title = localizedText(locale, course.title, course.titleBn);
                const categoryName = localizedText(locale, course.category.name, course.category.nameBn);
                const instructorName = course.instructor
                  ? localizedText(locale, course.instructor.name, course.instructor.nameBn)
                  : "";
                return (
                  <tr className="transition-colors hover:bg-secondary/25" key={course.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-secondary">
                          {course.thumbnailUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              alt={title}
                              className="h-full w-full object-cover"
                              src={course.thumbnailUrl}
                            />
                          ) : (
                            <BookOpen className="size-4 text-muted-foreground" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <strong className="block truncate text-sm font-semibold text-foreground">
                            {title}
                          </strong>
                          <span className="block truncate text-xs text-muted-foreground">
                            {categoryName}
                            {instructorName ? ` · ${instructorName}` : ""}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold tabular-nums text-foreground">
                      {Number(course.price) > 0
                        ? formatMoney(course.price, course.currency)
                        : isBn
                          ? "ফ্রি"
                          : "Free"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                      {isBn
                        ? `${course._count.modules} মডিউল · ${course._count.quizzes} কুইজ · ${course._count.assignments} অ্যাসাইনমেন্ট`
                        : `${course._count.modules} modules · ${course._count.quizzes} quizzes · ${course._count.assignments} assignments`}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums text-foreground">
                      {course._count.enrollments}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        tone={
                          course.status === "PUBLISHED"
                            ? "success"
                            : course.status === "DRAFT"
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {courseStatusLabel(course.status, isBn)}
                      </StatusBadge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-secondary"
                          href={`/admin/learning/courses/content?courseId=${course.id}`}
                        >
                          {isBn ? "মডিউল ও ভিডিও" : "Modules & videos"}
                        </Link>
                        <Link
                          className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200"
                          href={`/admin/learning/courses/${course.id}`}
                        >
                          {isBn ? "কন্ট্রোল" : "Control"}
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!recentCourses.length ? (
                <tr>
                  <td className="px-4 py-8 text-center text-xs text-muted-foreground" colSpan={6}>
                    {isBn ? "কোনো কোর্স রেকর্ড নেই।" : "No current course records."}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title={isBn ? "মূল্যায়ন ও সম্পন্নতা" : "Assessment & completion health"}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card className="p-4">
            <span className="block text-xs text-muted-foreground">
              {isBn ? "অ্যাসাইনমেন্ট" : "Assignments"}
            </span>
            <strong className="mt-1 block text-2xl font-bold tabular-nums text-foreground">
              {assignments}
            </strong>
          </Card>
          <Card className="p-4">
            <span className="block text-xs text-muted-foreground">
              {isBn ? "প্রকাশিত কুইজ" : "Published quizzes"}
            </span>
            <strong className="mt-1 block text-2xl font-bold tabular-nums text-foreground">
              {quizzes}
            </strong>
          </Card>
          <Card className="p-4">
            <span className="block text-xs text-muted-foreground">
              {isBn ? "সার্টিফিকেট" : "Certificates"}
            </span>
            <strong className="mt-1 block text-2xl font-bold tabular-nums text-foreground">
              {certificates}
            </strong>
          </Card>
          <Card className="p-4">
            <span className="block text-xs text-muted-foreground">
              {isBn ? "সম্পন্ন এনরোলমেন্ট" : "Completed enrollments"}
            </span>
            <strong className="mt-1 block text-2xl font-bold tabular-nums text-foreground">
              {completedEnrollments}
            </strong>
          </Card>
        </div>
      </SectionCard>
    </div>
  );
}
