import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  ImagePlus,
  PlaySquare,
  RotateCcw,
  Save,
  Settings2,
  Users,
  Video,
  Wallet,
} from "lucide-react";
import { ThumbnailPreviewEnhancer } from "@/components/learning/course-media-inputs";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { courseLevelLabel, localizedText } from "@/lib/i18n/content";
import { getLocale } from "@/lib/i18n/server";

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

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const session = await requirePermission("learning.courses.course.edit", "/admin/learning/courses");
  const canViewFinance = hasPermission(session.user, "system.finance.payment.view");
  const locale = await getLocale();
  const isBn = locale === "bn";
  const { courseId } = await params;
  const query = await searchParams;

  const [course, categories, instructors] = await Promise.all([
    db.course.findUnique({
      where: { id: courseId },
      include: {
        category: true,
        instructor: true,
        modules: { select: { id: true, _count: { select: { lessons: true } } } },
        _count: { select: { enrollments: true, reviews: true } },
      },
    }),
    db.courseCategory.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    }),
    db.instructorProfile.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ]);
  if (!course) notFound();

  const lessonCount = course.modules.reduce((sum, module) => sum + module._count.lessons, 0);
  const displayTitle = localizedText(locale, course.title, course.titleBn);
  const displayShortDescription = localizedText(locale, course.shortDescription, course.shortDescriptionBn);
  const displayCategory = localizedText(locale, course.category.name, course.category.nameBn);
  const displayInstructor = course.instructor
    ? localizedText(locale, course.instructor.name, course.instructor.nameBn)
    : isBn
      ? "হলি লাইফ একাডেমি"
      : "Holy Life Academy";

  const enrollmentIds = canViewFinance
    ? await db.courseEnrollment.findMany({ where: { courseId: course.id }, select: { id: true } })
    : [];
  const financeAccounts =
    canViewFinance && enrollmentIds.length
      ? await db.paymentAccount.findMany({
          where: {
            domain: "LEARNING",
            referenceType: "CourseEnrollment",
            referenceId: { in: enrollmentIds.map((item) => item.id) },
          },
          select: { amountDue: true, paidAmount: true, refundedAmount: true, status: true },
        })
      : [];
  const financeSummary = financeAccounts.reduce(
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

  return (
    <div className="admin-page space-y-5">
      <PageHeader
        breadcrumbs={[
          { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
          { label: isBn ? "কোর্সসমূহ" : "Courses", href: "/admin/learning/courses" },
          { label: displayTitle },
        ]}
        eyebrow={isBn ? "কোর্স স্টুডিও" : "Course studio"}
        title={displayTitle}
        description={
          isBn
            ? `${displayCategory} · ${course._count.enrollments} শিক্ষার্থী · ${course.modules.length} মডিউল · ${lessonCount} পাঠ`
            : `${displayCategory} · ${course._count.enrollments} learners · ${course.modules.length} module(s) · ${lessonCount} lesson(s)`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
              href="/admin/learning/courses"
            >
              <ArrowLeft className="size-3.5" />
              <span>{isBn ? "সব কোর্স" : "All courses"}</span>
            </Link>
            {course.status === "PUBLISHED" ? (
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
                href={`/courses/${course.slug}`}
                target="_blank"
              >
                <ExternalLink className="size-3.5" />
                <span>{isBn ? "পাবলিক পেজ দেখুন" : "View public page"}</span>
              </Link>
            ) : null}
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
              href={`/admin/learning/courses/content?courseId=${course.id}`}
              style={TEAL_BUTTON_STYLE}
            >
              <Video className="size-3.5" />
              <span>{isBn ? "মডিউল ও ভিডিও" : "Modules & videos"}</span>
            </Link>
          </div>
        }
      />

      {/* Workspace Sub-Navigation Strip */}
      <nav
        aria-label={isBn ? "কোর্স ওয়ার্কস্পেস নেভিগেশন" : "Course workspace navigation"}
        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-card p-1.5 shadow-2xs"
      >
        <span
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
          style={TEAL_BUTTON_STYLE}
        >
          <Settings2 className="size-3.5" />
          <span>{isBn ? "কোর্স সেটিংস" : "Course settings"}</span>
        </span>
        <Link
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          href={`/admin/learning/courses/content?courseId=${course.id}`}
        >
          <Video className="size-3.5" />
          <span>{isBn ? "কনটেন্ট ম্যানেজ করুন" : "Manage content"}</span>
        </Link>
        <Link
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          href={`/admin/learning/courses/lessons?courseId=${course.id}`}
        >
          <PlaySquare className="size-3.5" />
          <span>{isBn ? "পাঠসমূহ ম্যানেজ করুন" : "Manage lessons"}</span>
        </Link>
        <Link
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          href={`/admin/learning/assignments?courseId=${course.id}`}
        >
          <ClipboardList className="size-3.5" />
          <span>{isBn ? "অ্যাসাইনমেন্ট" : "Assignments"}</span>
        </Link>
        <Link
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          href={`/admin/learning/enrollments?courseId=${course.id}`}
        >
          <Users className="size-3.5" />
          <span>{isBn ? "শিক্ষার্থীরা" : "Students"}</span>
        </Link>
      </nav>

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {/* Overview Snapshot + Inline Publishing Control */}
      <Card className="overflow-hidden border-border bg-card shadow-2xs">
        <div className="grid grid-cols-1 gap-4 p-5 xl:grid-cols-12 xl:items-center">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center xl:col-span-5">
            <div className="aspect-video w-full shrink-0 overflow-hidden rounded-xl border border-border bg-secondary sm:w-36">
              {course.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt={displayTitle}
                  className="h-full w-full object-cover"
                  src={course.thumbnailUrl}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                  <BookOpen className="size-6" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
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
                <StatusBadge tone={course.isFinished ? "success" : "warning"}>
                  {course.isFinished
                    ? isBn ? "কোর্স সমাপ্ত" : "Course finished"
                    : isBn ? "চলমান" : "In progress"}
                </StatusBadge>
                <Badge variant="secondary">
                  {Number(course.price) > 0
                    ? formatMoney(course.price, course.currency)
                    : isBn
                      ? "ফ্রি"
                      : "Free"}
                </Badge>
                <Badge variant="outline">{courseLevelLabel(locale, course.level)}</Badge>
              </div>
              <strong className="block truncate text-base font-semibold text-foreground">
                {displayTitle}
              </strong>
              {displayShortDescription ? (
                <p className="line-clamp-2 text-xs text-muted-foreground">{displayShortDescription}</p>
              ) : null}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                <span>{displayInstructor}</span>
                <span>·</span>
                <span>{course._count.reviews} {isBn ? "রিভিউ" : "reviews"}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-secondary/25 py-3 xl:col-span-3">
            <div className="px-2 text-center">
              <span className="block text-[11px] text-muted-foreground">
                {isBn ? "মডিউল" : "Modules"}
              </span>
              <strong className="mt-0.5 block text-xl font-bold tabular-nums text-foreground">
                {course.modules.length}
              </strong>
            </div>
            <div className="px-2 text-center">
              <span className="block text-[11px] text-muted-foreground">
                {isBn ? "পাঠ" : "Lessons"}
              </span>
              <strong className="mt-0.5 block text-xl font-bold tabular-nums text-foreground">
                {lessonCount}
              </strong>
            </div>
            <div className="px-2 text-center">
              <span className="block text-[11px] text-muted-foreground">
                {isBn ? "শিক্ষার্থী" : "Learners"}
              </span>
              <strong className="mt-0.5 block text-xl font-bold tabular-nums text-foreground">
                {course._count.enrollments}
              </strong>
            </div>
          </div>

          <form
            action={`/api/admin/learning/courses/${course.id}`}
            className="flex flex-wrap items-end gap-2.5 xl:col-span-4 xl:flex-nowrap xl:justify-end"
            key={`status-${locale}-${course.status}`}
            method="post"
          >
            <input name="intent" type="hidden" value="status" />
            <label className="form-field min-w-[160px] flex-1">
              <span className="text-[11px] font-semibold text-muted-foreground">
                {isBn ? "প্রকাশনা স্ট্যাটাস" : "Publishing status"}
              </span>
              <select
                className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs text-foreground"
                defaultValue={course.status}
                name="status"
              >
                <option value="DRAFT">{courseStatusLabel("DRAFT", isBn)}</option>
                <option value="PUBLISHED">{courseStatusLabel("PUBLISHED", isBn)}</option>
                <option value="UNPUBLISHED">{courseStatusLabel("UNPUBLISHED", isBn)}</option>
                <option value="ARCHIVED">{courseStatusLabel("ARCHIVED", isBn)}</option>
              </select>
            </label>
            <button
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border px-3.5 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
              style={TEAL_BUTTON_STYLE}
              type="submit"
            >
              {isBn ? "আপডেট" : "Update status"}
            </button>
          </form>
        </div>

        {/* Admin-Only Course Completion / Certificate Unlock Strip */}
        <div className="flex flex-col gap-3 border-t border-border bg-secondary/20 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <span
              className={`mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg ${
                course.isFinished
                  ? "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
              }`}
            >
              <Award className="size-4" />
            </span>
            <div>
              <p className="text-xs font-semibold text-foreground">
                {course.isFinished
                  ? isBn
                    ? "কোর্স সমাপ্ত হিসেবে চিহ্নিত (সার্টিফিকেট চালু)"
                    : "Course marked as finished (certificates unlocked)"
                  : isBn
                    ? "কোর্স এখনো চলমান (সার্টিফিকেট লক করা)"
                    : "Course is still in progress (certificates locked)"}
              </p>
              <p className="text-[11px] font-normal text-muted-foreground">
                {course.isFinished
                  ? isBn
                    ? "যেসব শিক্ষার্থী সব ভিডিও, কুইজ ও প্রয়োজনীয় টাস্ক শেষ করেছে এবং পেমেন্ট সম্পন্ন করেছে, তারা এখন সার্টিফিকেট ডাউনলোড করতে পারবে।"
                    : "Learners who completed all videos, passed all quizzes/required tasks, and verified payment can now download their PDF certificate."
                  : isBn
                    ? "কোর্স সমাপ্ত হিসেবে চিহ্নিত না করা পর্যন্ত শিক্ষার্থীরা সব লেসন ও কুইজ শেষ করলেও সার্টিফিকেট ডাউনলোড করতে পারবে না।"
                    : "Only admins can mark this course finished. Until then, certificate downloads remain locked even if learners finish all lessons and quizzes."}
              </p>
            </div>
          </div>

          <form action={`/api/admin/learning/courses/${course.id}`} className="shrink-0" method="post">
            <input name="intent" type="hidden" value="finish" />
            <input name="isFinished" type="hidden" value={course.isFinished ? "false" : "true"} />
            <input name="returnTo" type="hidden" value={`/admin/learning/courses/${course.id}`} />
            <button
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
              style={
                course.isFinished
                  ? {
                      color: "#334155",
                      backgroundColor: "#ffffff",
                      borderColor: "#cbd5e1",
                    }
                  : {
                      color: "#ffffff",
                      backgroundColor: "#047857",
                      borderColor: "#047857",
                    }
              }
              type="submit"
            >
              {course.isFinished ? (
                <>
                  <RotateCcw className="size-3.5" />
                  <span>{isBn ? "আবার চালু করুন" : "Reopen course"}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-3.5" />
                  <span>{isBn ? "কোর্স সমাপ্ত চিহ্নিত করুন" : "Mark course finished"}</span>
                </>
              )}
            </button>
          </form>
        </div>
      </Card>

      {/* Main 2-Column Course Studio Form (Strict Active Locale Only) */}
      <form
        action={`/api/admin/learning/courses/${course.id}`}
        className="panel-form"
        encType="multipart/form-data"
        key={`course-edit-${locale}-${course.id}`}
        method="post"
      >
        <input name="intent" type="hidden" value="details" />

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left 8 Columns: Editorial Content */}
          <div className="space-y-5 lg:col-span-8">
            <SectionCard
              title={isBn ? "কোর্সের বিস্তারিত ও বাণিজ্যিক সেটিংস" : "Course details & commercial settings"}
              description={
                isBn
                  ? "আপনি বাংলা মোডে আছেন — এখানে শুধু বাংলা তথ্য সম্পাদনা করুন। ইংরেজি তথ্য নিরাপদে সংরক্ষিত থাকবে।"
                  : "Editing in English — only English content is shown here. Any saved alternate translation stays preserved."
              }
            >
              <div className="form-grid two">
                {isBn ? (
                  <label className="span-2">
                    কোর্সের শিরোনাম
                    <input
                      defaultValue={course.titleBn ?? ""}
                      maxLength={160}
                      name="titleBn"
                      placeholder="যেমন: ডায়াবেটিস নিয়ন্ত্রণ ও লাইফস্টাইল"
                    />
                  </label>
                ) : (
                  <label className="span-2">
                    Course title
                    <input
                      defaultValue={course.title}
                      maxLength={160}
                      name="title"
                      placeholder="e.g., Safe Home Movement"
                      required
                    />
                  </label>
                )}

                <label>
                  {isBn ? "ইউআরএল স্লাগ" : "URL slug"}
                  <input defaultValue={course.slug} maxLength={120} name="slug" required />
                  <small>/courses/{course.slug}</small>
                </label>

                <label>
                  {isBn ? "ক্যাটাগরি" : "Category"}
                  <select defaultValue={course.categoryId} name="categoryId" required>
                    {categories.map((item) => (
                      <option key={item.id} value={item.id}>
                        {localizedText(locale, item.name, item.nameBn)}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  {isBn ? "প্রশিক্ষক" : "Instructor"}
                  <select defaultValue={course.instructorId ?? ""} name="instructorId">
                    <option value="">{isBn ? "হলি লাইফ একাডেমি" : "Holy Life Academy"}</option>
                    {instructors.map((item) => (
                      <option key={item.id} value={item.id}>
                        {localizedText(locale, item.name, item.nameBn)}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  {isBn ? "কোর্সের স্তর" : "Level"}
                  <select defaultValue={course.level} name="level">
                    <option value="BEGINNER">{courseLevelLabel(locale, "BEGINNER")}</option>
                    <option value="INTERMEDIATE">{courseLevelLabel(locale, "INTERMEDIATE")}</option>
                    <option value="ADVANCED">{courseLevelLabel(locale, "ADVANCED")}</option>
                    <option value="ALL_LEVELS">{courseLevelLabel(locale, "ALL_LEVELS")}</option>
                  </select>
                </label>

                {isBn ? (
                  <>
                    <label className="span-2">
                      সংক্ষিপ্ত বিবরণ
                      <textarea
                        defaultValue={course.shortDescriptionBn ?? ""}
                        maxLength={500}
                        name="shortDescriptionBn"
                        placeholder="কোর্স কার্ড ও সারাংশে দেখানো সংক্ষিপ্ত পরিচিতি"
                        rows={2}
                      />
                    </label>
                    <label className="span-2">
                      বিস্তারিত বিবরণ
                      <textarea
                        defaultValue={course.descriptionBn ?? ""}
                        maxLength={10000}
                        name="descriptionBn"
                        placeholder="কোর্সের লক্ষ্য, কারা করবেন এবং কীভাবে উপকৃত হবেন তা বিস্তারিত লিখুন"
                        rows={6}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <label className="span-2">
                      Short description
                      <textarea
                        defaultValue={course.shortDescription ?? ""}
                        maxLength={500}
                        name="shortDescription"
                        placeholder="Brief summary shown on course cards and previews"
                        rows={2}
                      />
                    </label>
                    <label className="span-2">
                      Full description
                      <textarea
                        defaultValue={course.description ?? ""}
                        maxLength={10000}
                        name="description"
                        placeholder="Explain what learners will gain, who this course is for, and how it is structured"
                        rows={6}
                      />
                    </label>
                  </>
                )}
              </div>
            </SectionCard>

            <SectionCard
              title={isBn ? "শেখার ফলাফল ও প্রয়োজনীয় প্রস্তুতি" : "Learning outcomes & requirements"}
              description={isBn ? "প্রতিটি লাইনে একটি করে পয়েন্ট লিখুন।" : "List one concise point per line."}
            >
              <div className="form-grid two">
                {isBn ? (
                  <>
                    <label>
                      শিক্ষার্থীরা কী শিখবেন
                      <textarea
                        defaultValue={course.learningOutcomesBn.join("\n")}
                        maxLength={3000}
                        name="learningOutcomesBn"
                        placeholder="প্রতি লাইনে একটি ফলাফল লিখুন"
                        rows={5}
                      />
                    </label>
                    <label>
                      প্রয়োজনীয় প্রস্তুতি
                      <textarea
                        defaultValue={course.requirementsBn.join("\n")}
                        maxLength={3000}
                        name="requirementsBn"
                        placeholder="প্রতি লাইনে একটি শর্ত বা প্রস্তুতি লিখুন"
                        rows={5}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <label>
                      What learners will achieve
                      <textarea
                        defaultValue={course.learningOutcomes.join("\n")}
                        maxLength={3000}
                        name="learningOutcomes"
                        placeholder="One outcome per line"
                        rows={5}
                      />
                    </label>
                    <label>
                      Prerequisites &amp; requirements
                      <textarea
                        defaultValue={course.requirements.join("\n")}
                        maxLength={3000}
                        name="requirements"
                        placeholder="One requirement per line"
                        rows={5}
                      />
                    </label>
                  </>
                )}
              </div>
            </SectionCard>
          </div>

          {/* Right 4 Columns: Sticky Media, Pricing & Actions Rail */}
          <div className="space-y-5 lg:sticky lg:top-20 lg:col-span-4">
            <SectionCard
              title={isBn ? "কভার থাম্বনেইল ও ট্রেইলার" : "Cover thumbnail & trailer"}
              description={
                isBn
                  ? "১৬:৯ ছবি আপলোড করুন অথবা HTTPS লিংক দিন।"
                  : "Upload a 16:9 cover image or paste an HTTPS link."
              }
            >
              <ThumbnailPreviewEnhancer currentUrl={course.thumbnailUrl} layout="stacked" locale={locale}>
                <div className="space-y-3">
                  <label className="form-field">
                    <span>
                      <ImagePlus className="mr-1 inline size-3.5 text-teal-600" />
                      {isBn ? "নতুন থাম্বনেইল আপলোড করুন" : "Upload replacement thumbnail"}
                    </span>
                    <input accept="image/jpeg,image/png,image/webp" name="thumbnailFile" type="file" />
                    <small>
                      {isBn
                        ? "JPG, PNG বা WEBP · সর্বোচ্চ ৫ MB"
                        : "JPG, PNG or WEBP · Max 5 MB · Upload or URL, not both."}
                    </small>
                  </label>
                  <label className="form-field">
                    <span>{isBn ? "থাম্বনেইল ইমেজ লিংক (URL)" : "Replacement thumbnail URL"}</span>
                    <input maxLength={2000} name="thumbnailUrl" placeholder="https://..." type="text" />
                    <small>
                      {isBn ? "বর্তমান ছবি রাখতে খালি রাখুন।" : "Leave blank to keep the current thumbnail."}
                    </small>
                  </label>
                  {course.thumbnailUrl ? (
                    <label className="form-check rounded-lg border border-border bg-secondary/25 p-2.5">
                      <input name="removeThumbnail" type="checkbox" />
                      <span>
                        <strong>{isBn ? "বর্তমান থাম্বনেইল মুছুন" : "Remove current thumbnail"}</strong>
                      </span>
                    </label>
                  ) : null}
                  <label className="form-field">
                    <span>{isBn ? "ট্রেইলার / ইন্ট্রো ভিডিও লিংক" : "Trailer / intro URL"}</span>
                    <input
                      defaultValue={course.trailerUrl ?? ""}
                      maxLength={1000}
                      name="trailerUrl"
                      placeholder="https://www.youtube.com/watch?v=..."
                      type="url"
                    />
                  </label>
                </div>
              </ThumbnailPreviewEnhancer>
            </SectionCard>

            <SectionCard
              title={isBn ? "মূল্য ও এনরোলমেন্ট" : "Pricing & enrollment"}
              description={
                isBn ? "কোর্সের ফি, সময়সীমা এবং এক্সেস নিয়ম নির্ধারণ করুন।" : "Configure fee, duration, and learner access."
              }
            >
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <label className="form-field">
                    <span>{isBn ? "মূল্য (টাকা)" : "Price (BDT)"}</span>
                    <input defaultValue={Number(course.price)} min="0" name="price" step="0.01" type="number" />
                  </label>
                  <label className="form-field">
                    <span>{isBn ? "পূর্বের মূল্য (টাকা)" : "Compare-at (BDT)"}</span>
                    <input
                      defaultValue={course.compareAtPrice ? Number(course.compareAtPrice) : ""}
                      min="0"
                      name="compareAtPrice"
                      placeholder={isBn ? "ঐচ্ছিক" : "Optional"}
                      step="0.01"
                      type="number"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="form-field">
                    <span>{isBn ? "আনুমানিক সময় (মিনিট)" : "Duration (min)"}</span>
                    <input defaultValue={course.estimatedMinutes} min="0" name="estimatedMinutes" type="number" />
                  </label>
                  <label className="form-field">
                    <span>{isBn ? "পাঠদানের ভাষা" : "Teaching language"}</span>
                    <input defaultValue={course.language} maxLength={60} name="language" />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-2.5 pt-1">
                  <label className="form-field">
                    <span>{isBn ? "ফিচার্ড কোর্স" : "Featured course"}</span>
                    <select defaultValue={course.isFeatured ? "true" : "false"} name="isFeatured">
                      <option value="true">{isBn ? "হ্যাঁ" : "Yes"}</option>
                      <option value="false">{isBn ? "না" : "No"}</option>
                    </select>
                  </label>
                  <label className="form-field">
                    <span>{isBn ? "নিজে এনরোল করার অনুমতি" : "Self enrollment"}</span>
                    <select defaultValue={course.allowSelfEnrollment ? "true" : "false"} name="allowSelfEnrollment">
                      <option value="true">{isBn ? "অনুমোদিত" : "Allowed"}</option>
                      <option value="false">{isBn ? "বন্ধ" : "Disabled"}</option>
                    </select>
                  </label>
                  <label className="form-field">
                    <span>{isBn ? "সার্টিফিকেট" : "Certificate"}</span>
                    <select defaultValue={course.certificateEnabled ? "true" : "false"} name="certificateEnabled">
                      <option value="true">{isBn ? "চালু" : "Enabled"}</option>
                      <option value="false">{isBn ? "বন্ধ" : "Disabled"}</option>
                    </select>
                  </label>
                </div>

                <button
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95"
                  style={TEAL_BUTTON_STYLE}
                  type="submit"
                >
                  <Save className="size-4" />
                  <span>{isBn ? "কোর্সের তথ্য সংরক্ষণ করুন" : "Save course details"}</span>
                </button>
              </div>
            </SectionCard>
          </div>
        </div>
      </form>

      {canViewFinance ? (
        <SectionCard
          title={isBn ? "কোর্স পেমেন্ট নিয়ন্ত্রণ" : "Course payment control"}
          description={
            isBn
              ? "এই কোর্সের পেমেন্ট অ্যাকাউন্ট, অনলাইন গেটওয়ে এবং লেনদেন একই অডিটেড লেজারে সংরক্ষিত থাকে।"
              : "This course uses the shared audited finance ledger. Filter payment accounts, online gateway attempts, and transactions to this course."
          }
          action={
            <Wallet className="size-4 text-teal-600" />
          }
        >
          <div className="finance-balance-grid">
            <div>
              <span>{isBn ? "মোট প্রাপ্য" : "Amount due"}</span>
              <strong>{formatMoney(financeSummary.due, course.currency)}</strong>
            </div>
            <div>
              <span>{isBn ? "যাচাইকৃত পরিশোধ" : "Verified paid"}</span>
              <strong>{formatMoney(financeSummary.paid, course.currency)}</strong>
            </div>
            <div>
              <span>{isBn ? "রিফান্ড" : "Refunded"}</span>
              <strong>{formatMoney(financeSummary.refunded, course.currency)}</strong>
            </div>
            <div>
              <span>{isBn ? "বকেয়া" : "Outstanding"}</span>
              <strong>{formatMoney(financeSummary.outstanding, course.currency)}</strong>
            </div>
          </div>
          <div className="page-header-actions learning-course-workspace-actions">
            <ButtonLink href={`/admin/learning/payments/manual?courseId=${course.id}`} variant="secondary">
              {isBn ? "ম্যানুয়াল পেমেন্ট" : "Manual payments"}
            </ButtonLink>
            <ButtonLink href={`/admin/learning/payments/online?courseId=${course.id}`} variant="secondary">
              {isBn ? "অনলাইন পেমেন্ট" : "Online payments"}
            </ButtonLink>
            <ButtonLink href={`/admin/learning/payments/transactions?courseId=${course.id}`} variant="secondary">
              {isBn ? "লেনদেনসমূহ" : "Transactions"}
            </ButtonLink>
            <ButtonLink href={`/admin/learning/enrollments?courseId=${course.id}`} variant="secondary">
              {isBn ? "শিক্ষার্থীরা" : "Students"}
            </ButtonLink>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {isBn
              ? `${financeSummary.pending} টি পেমেন্ট যাচাইয়ের অপেক্ষায় আছে।`
              : `${financeSummary.pending} payment submission(s) currently await verification.`}
          </p>
        </SectionCard>
      ) : null}
    </div>
  );
}
