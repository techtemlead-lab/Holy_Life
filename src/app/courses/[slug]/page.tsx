import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BookOpen,
  ChevronRight,
  ClipboardList,
  Clock,
  Eye,
  Globe,
  PlayCircle,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import { SaveButton } from "@/components/dashboard/save-button";
import { PublicShell } from "@/components/layout/public-shell";
import { CourseDetailInteractive } from "@/components/learning/course-detail-preview";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getCurrentSession } from "@/lib/auth/session";
import { humanizeModuleTitle } from "@/lib/clinical/vitals-classification";
import { formatMoney } from "@/lib/commerce/money";
import { isSavedItem } from "@/lib/dashboard/queries";
import { db } from "@/lib/db";
import { intlLocale } from "@/lib/i18n/config";
import {
  courseLevelLabel,
  languageLabel,
  localizedList,
  localizedOptionalText,
  localizedText,
} from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";
import { getCourseEnrollmentPaymentAccess } from "@/lib/learning/access";
import { resolveCoursePreviewLessonIds } from "@/lib/learning/preview";
import { getPublishedCourse } from "@/lib/learning/queries";
import { availablePaymentGatewayProviders } from "@/lib/payments/gateway/config";
import { listActiveRuntimeGateways } from "@/lib/payments/gateway/runtime";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const course = await getPublishedCourse(slug);
  if (!course) return { title: "Course" };
  return {
    title: course.title,
    description: course.shortDescription ?? course.description?.slice(0, 160) ?? undefined,
  };
}

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0D9488",
  borderColor: "#0D9488",
} as const;

function formatTotalDuration(minutes: number, numberLocale: string, isBn: boolean): string | null {
  if (minutes <= 0) return null;
  const format = (value: number) => new Intl.NumberFormat(numberLocale).format(value);
  if (minutes < 60) {
    return isBn ? `${format(minutes)} মিনিট` : `${format(minutes)} min`;
  }
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) {
    return isBn ? `${format(hours)} ঘণ্টা` : `${format(hours)}h`;
  }
  return isBn ? `${format(hours)} ঘণ্টা ${format(rem)} মি.` : `${format(hours)}h ${format(rem)}m`;
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "HL";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ""}${words[words.length - 1][0] ?? ""}`.toUpperCase();
}

export default async function CourseDetail({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [{ slug }, query, session, preferences] = await Promise.all([
    params,
    searchParams,
    getCurrentSession(),
    getUiPreferences(),
  ]);
  const { locale } = preferences;
  const isBn = locale === "bn";
  const numberLocale = intlLocale(locale);
  const formatCount = (value: number) => new Intl.NumberFormat(numberLocale).format(value);
  const course = await getPublishedCourse(slug);
  if (!course) notFound();

  const [enrollment, saved] = await Promise.all([
    session
      ? db.courseEnrollment.findUnique({
          where: { courseId_userId: { courseId: course.id, userId: session.user.id } },
          select: { id: true, status: true, progressPercent: true },
        })
      : null,
    session ? isSavedItem(session.user.id, "COURSE", course.id) : false,
  ]);

  const enrollmentOperational = enrollment?.status === "ACTIVE" || enrollment?.status === "COMPLETED";
  const paymentAccess =
    enrollment && enrollmentOperational
      ? await getCourseEnrollmentPaymentAccess({
          enrollmentId: enrollment.id,
          coursePrice: course.price,
        })
      : null;
  const hasFullAccess = Boolean(enrollment && enrollmentOperational && paymentAccess?.allowed);

  const flatLessons = course.modules.flatMap((module) => module.lessons);
  const previewLessonIds = resolveCoursePreviewLessonIds({
    coursePrice: Number(course.price),
    lessons: flatLessons,
  });

  const lessonCount = flatLessons.length;
  const totalMinutes = flatLessons.reduce((sum, lesson) => sum + lesson.durationMinutes, 0);
  const durationLabel = formatTotalDuration(totalMinutes, numberLocale, isBn);
  const assignmentCount =
    course.assignments.length +
    course.modules.reduce((sum, module) => sum + module.assignments.length, 0);
  const firstLesson = flatLessons[0];
  const priceNumber = Number(course.price);
  const isFreeCourse = priceNumber === 0;
  const currency = course.currency || "BDT";
  const compareAtNumber = course.compareAtPrice == null ? null : Number(course.compareAtPrice);
  const hasDiscount = !isFreeCourse && compareAtNumber != null && compareAtNumber > priceNumber;
  const discountPercent =
    hasDiscount && compareAtNumber != null
      ? Math.round((1 - priceNumber / compareAtNumber) * 100)
      : 0;

  const courseTitle = localizedText(locale, course.title, course.titleBn);
  const courseShortDesc = localizedOptionalText(
    locale,
    course.shortDescription,
    course.shortDescriptionBn,
  );
  const courseFullDesc = localizedOptionalText(locale, course.description, course.descriptionBn);
  const categoryName = localizedText(locale, course.category.name, course.category.nameBn);
  const instructorName = course.instructor
    ? localizedText(locale, course.instructor.name, course.instructor.nameBn)
    : isBn
      ? "হলি লাইফ একাডেমি"
      : "Holy Life Academy";
  const instructorTitle = course.instructor
    ? localizedOptionalText(locale, course.instructor.title, course.instructor.titleBn)
    : null;
  const instructorBio = course.instructor
    ? localizedOptionalText(locale, course.instructor.bio, course.instructor.bioBn)
    : null;
  const learningOutcomes = localizedList(locale, course.learningOutcomes, course.learningOutcomesBn);
  const requirements = localizedList(locale, course.requirements, course.requirementsBn);

  const onlineProviders = !isFreeCourse ? availablePaymentGatewayProviders() : [];
  const activeGateways = !isFreeCourse ? await listActiveRuntimeGateways() : [];

  const previewModules = course.modules.map((mod) => ({
    id: mod.id,
    title: humanizeModuleTitle(localizedText(locale, mod.title, mod.titleBn)),
    lessons: mod.lessons.map((lesson) => {
      const content = localizedOptionalText(locale, lesson.content, lesson.contentBn);
      return {
        id: lesson.id,
        title: localizedText(locale, lesson.title, lesson.titleBn),
        type: lesson.type,
        durationMinutes: lesson.durationMinutes,
        videoUrl: lesson.videoUrl,
        summary: localizedOptionalText(locale, lesson.summary, lesson.summaryBn),
        contentExcerpt: content ? content.slice(0, 420) : null,
        isPreviewable: previewLessonIds.has(lesson.id),
        isExplicitPreview: lesson.isPreview,
      };
    }),
    assignments: mod.assignments.map((assignment) => ({
      id: assignment.id,
      title: assignment.title,
      maxScore: assignment.maxScore,
      isRequired: assignment.isRequired,
    })),
  }));

  const totalPreviewCount = (course.trailerUrl ? 1 : 0) + previewLessonIds.size;

  const gatewayLabels = activeGateways.length
    ? activeGateways.map((gw) => gw.name)
    : onlineProviders.map((provider) => (provider === "BKASH" ? "bKash" : "SSLCOMMERZ"));

  return (
    <PublicShell>
      <div className="bg-white text-[#111A18] dark:bg-background dark:text-foreground">
        {/* 1. Calm Warm-Stone Breadcrumb Strip */}
        <div className="border-b border-[#E3DFD4] bg-[#FAF9F5] py-3.5 dark:border-slate-800 dark:bg-card/30">
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#5B6A65] dark:text-slate-400"
            >
              <Link className="transition hover:text-[#0C2E28]" href="/">
                {isBn ? "হোম" : "Home"}
              </Link>
              <ChevronRight className="size-3.5 text-[#86928D]" />
              <Link className="transition hover:text-[#0C2E28]" href="/courses">
                {uiText(locale, "learning.courseCatalog")}
              </Link>
              <ChevronRight className="size-3.5 text-[#86928D]" />
              <Link
                className="transition hover:text-[#0C2E28]"
                href={`/courses?category=${encodeURIComponent(course.category.slug)}`}
              >
                {categoryName}
              </Link>
              <ChevronRight className="size-3.5 text-[#86928D]" />
              <span className="max-w-[260px] truncate text-[#111A18] dark:text-slate-200">
                {courseTitle}
              </span>
            </nav>

            <Link
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0C2E28] transition hover:text-[#0D9488] dark:text-teal-300"
              href="/courses"
            >
              <ArrowLeft className="size-3.5" />
              <span>{isBn ? "সব কোর্স দেখুন" : "Back to all courses"}</span>
            </Link>
          </div>
        </div>

        {/* 2. Editorial Course Header Band */}
        <header className="border-b border-[#E3DFD4] bg-[#FAF9F5]/75 py-7 sm:py-9 dark:border-slate-800 dark:bg-card/20">
          <div className="mx-auto w-full max-w-[1440px] space-y-4 px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0D9488]">
                {categoryName}
              </span>
              <span aria-hidden="true" className="text-[#C7C2B6]">·</span>
              <Badge
                className={
                  isFreeCourse
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "border-[#E3DFD4] bg-white text-[#111A18] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                }
                variant="outline"
              >
                {isFreeCourse
                  ? isBn ? "ফ্রি কোর্স" : "Free course"
                  : isBn ? "পেইড কোর্স" : "Paid course"}
              </Badge>
              <Badge
                className="border-[#E3DFD4] bg-white text-[#3E4C47] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                variant="outline"
              >
                {courseLevelLabel(locale, course.level)}
              </Badge>
              {totalPreviewCount > 0 ? (
                <Badge
                  className="gap-1 border-teal-200 bg-teal-50/80 text-[#0F766E] dark:border-teal-900 dark:bg-teal-950/60 dark:text-teal-300"
                  variant="outline"
                >
                  <Eye className="size-3" />
                  <span>
                    {isBn
                      ? `${formatCount(totalPreviewCount)} টি ফ্রি প্রিভিউ`
                      : `${formatCount(totalPreviewCount)} free preview${totalPreviewCount === 1 ? "" : "s"}`}
                  </span>
                </Badge>
              ) : null}
            </div>

            <h1 className="max-w-4xl font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium leading-[1.12] tracking-[-0.025em] text-[#111A18] sm:text-4xl lg:text-[2.65rem] dark:text-[#F5F3EE]">
              {courseTitle}
            </h1>

            {courseShortDesc ? (
              <p className="max-w-3xl text-sm leading-relaxed text-[#4F5D58] sm:text-[15px] dark:text-slate-300">
                {courseShortDesc}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-medium text-[#5B6A65] sm:text-[13px] dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 text-[#111A18] dark:text-slate-200">
                <User className="size-4 text-[#0D9488]" />
                {instructorName}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <PlayCircle className="size-4 text-[#0D9488]" />
                {formatCount(lessonCount)} {uiText(locale, "learning.lessons")}
              </span>
              {durationLabel ? (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-4 text-[#0D9488]" />
                  {durationLabel}
                </span>
              ) : null}
              {assignmentCount > 0 ? (
                <span className="inline-flex items-center gap-1.5">
                  <ClipboardList className="size-4 text-[#0D9488]" />
                  {formatCount(assignmentCount)}{" "}
                  {isBn
                    ? "অ্যাসাইনমেন্ট"
                    : assignmentCount === 1
                      ? "assignment"
                      : "assignments"}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                <Globe className="size-4 text-[#0D9488]" />
                {languageLabel(locale, course.language)}
              </span>
              {course._count.enrollments >= 10 ? (
                <span className="inline-flex items-center gap-1.5">
                  <Users className="size-4 text-[#0D9488]" />
                  {formatCount(course._count.enrollments)}{" "}
                  {isBn
                    ? "শিক্ষার্থী"
                    : course._count.enrollments === 1
                      ? "learner"
                      : "learners"}
                </span>
              ) : null}
            </div>
          </div>
        </header>

        {/* 3. Main 12-Column Editorial Workspace */}
        <main className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* LEFT 8 Columns: Preview Stage + Outcomes + About + Curriculum */}
            <div className="min-w-0 lg:col-span-8">
              <CourseDetailInteractive
                courseAssignments={course.assignments.map((assignment) => ({
                  id: assignment.id,
                  title: assignment.title,
                  maxScore: assignment.maxScore,
                  isRequired: assignment.isRequired,
                }))}
                courseSlug={course.slug}
                courseTitle={courseTitle}
                fullDescription={courseFullDesc}
                hasFullAccess={hasFullAccess}
                isFreeCourse={isFreeCourse}
                learningOutcomes={learningOutcomes}
                locale={locale}
                modules={previewModules}
                posterUrl={course.thumbnailUrl}
                trailerUrl={course.trailerUrl}
              />
            </div>

            {/* RIGHT 4 Columns: Sticky Enrollment Card, Requirements & Instructor */}
            <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
              <Card className="overflow-hidden rounded-xl border-[#E3DFD4] bg-white shadow-none dark:border-slate-800 dark:bg-card">
                <div className="border-b border-[#E3DFD4] bg-[#FAF9F5] p-5 dark:border-slate-800 dark:bg-slate-900/40">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <strong className="text-3xl font-bold tabular-nums tracking-tight text-[#111A18] dark:text-white">
                      {isFreeCourse
                        ? uiText(locale, "learning.free")
                        : formatMoney(String(priceNumber), currency, numberLocale)}
                    </strong>
                    {hasDiscount && compareAtNumber != null ? (
                      <>
                        <del className="text-sm tabular-nums text-[#7A8782]">
                          {formatMoney(String(compareAtNumber), currency, numberLocale)}
                        </del>
                        {discountPercent > 0 ? (
                          <Badge
                            className="border-teal-200 bg-teal-50 font-mono text-[10.5px] font-semibold text-[#0F766E] dark:border-teal-900 dark:bg-teal-950/60 dark:text-teal-300"
                            variant="outline"
                          >
                            {isBn ? `${formatCount(discountPercent)}% ছাড়` : `-${discountPercent}%`}
                          </Badge>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                  <p className="mt-1.5 text-xs text-[#5B6A65] dark:text-slate-400">
                    {isBn ? "প্রশিক্ষক:" : "Instructor:"}{" "}
                    <strong className="font-semibold text-[#111A18] dark:text-white">
                      {instructorName}
                    </strong>
                  </p>
                </div>

                <div className="space-y-4 p-5">
                  {!isFreeCourse ? (
                    <div className="rounded-xl border border-[#E3DFD4] bg-[#FAF9F5] p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/40">
                      <small className="block text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#5B6A65] dark:text-slate-400">
                        Payment options
                      </small>
                      <strong className="mt-1 block text-[#111A18] dark:text-white">
                        {gatewayLabels.length
                          ? gatewayLabels.join(" + ")
                          : isBn
                            ? "অনলাইন পেমেন্ট"
                            : "Online payment"}
                      </strong>
                      <span className="mt-1 block leading-relaxed text-[#5B6A65] dark:text-slate-400">
                        Verified payment unlocks lessons, quizzes, assignments, resources, and certificate eligibility.
                      </span>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/30">
                      <small className="block text-[10.5px] font-semibold uppercase tracking-[0.1em] text-emerald-800 dark:text-emerald-300">
                        {isBn ? "এক্সেস" : "Access"}
                      </small>
                      <strong className="mt-1 block text-emerald-950 dark:text-emerald-100">
                        {isBn ? "বিনামূল্যে এনরোলমেন্ট" : "Free enrollment"}
                      </strong>
                      <span className="mt-1 block leading-relaxed text-emerald-800/90 dark:text-emerald-200/90">
                        {isBn
                          ? "এই কোর্সের জন্য কোনো পেমেন্ট প্রয়োজন নেই।"
                          : "No payment is required for this course."}
                      </span>
                    </div>
                  )}

                  {query.error ? <div className="form-alert error">{query.error}</div> : null}
                  {query.success ? <div className="form-alert success">{query.success}</div> : null}

                  <div className="space-y-2.5">
                    {enrollment && enrollmentOperational && firstLesson && paymentAccess?.allowed ? (
                      <Link
                        className="inline-flex h-11 w-full items-center justify-center rounded-lg border px-4 text-sm font-semibold transition-opacity hover:opacity-95"
                        href={`/courses/${course.slug}/learn/${firstLesson.id}`}
                        style={TEAL_BUTTON_STYLE}
                      >
                        {uiText(locale, "learning.continue")} ·{" "}
                        {formatCount(enrollment.progressPercent)}%
                      </Link>
                    ) : enrollment && enrollmentOperational && paymentAccess?.requiresPayment ? (
                      paymentAccess.accountId ? (
                        <Link
                          className="inline-flex h-11 w-full items-center justify-center rounded-lg border px-4 text-sm font-semibold transition-opacity hover:opacity-95"
                          href={`/courses/${course.slug}/enroll`}
                          style={TEAL_BUTTON_STYLE}
                        >
                          Complete payment
                        </Link>
                      ) : (
                        <form action="/api/learning/payments/prepare" method="post">
                          <input name="enrollmentId" type="hidden" value={enrollment.id} />
                          <input
                            name="returnTo"
                            type="hidden"
                            value={`/courses/${course.slug}/enroll`}
                          />
                          <button
                            className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-lg border px-4 text-sm font-semibold transition-opacity hover:opacity-95"
                            style={TEAL_BUTTON_STYLE}
                            type="submit"
                          >
                            Set up payment
                          </button>
                        </form>
                      )
                    ) : (
                      <form action="/api/learning/enroll" method="post">
                        <input name="courseId" type="hidden" value={course.id} />
                        <input
                          name="returnTo"
                          type="hidden"
                          value={`/courses/${course.slug}/enroll`}
                        />
                        <button
                          className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-lg border px-4 text-sm font-semibold transition-opacity hover:opacity-95"
                          style={TEAL_BUTTON_STYLE}
                          type="submit"
                        >
                          {!isFreeCourse
                            ? uiText(locale, "learning.buyCourse")
                            : uiText(locale, "learning.enrollNow")}
                        </button>
                      </form>
                    )}

                    <SaveButton
                      className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-lg border border-[#D7D2C5] bg-[#FAF9F5] px-4 text-xs font-semibold text-[#111A18] transition hover:border-[#0C2E28] hover:bg-[#F7F5EF] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      itemType="COURSE"
                      referenceId={course.id}
                      returnTo={`/courses/${course.slug}`}
                      saved={saved}
                    />
                  </div>

                  {/* Course Includes List */}
                  <ul className="space-y-2.5 border-t border-[#ECE8DE] pt-4 text-xs text-[#4F5D58] dark:border-slate-800 dark:text-slate-400">
                    <li className="flex items-center gap-2.5">
                      <BookOpen className="size-3.5 shrink-0 text-[#0D9488]" />
                      <span>
                        {isBn
                          ? `${formatCount(course.modules.length)} টি মডিউল ও ${formatCount(lessonCount)} টি পাঠ`
                          : `${formatCount(course.modules.length)} module${course.modules.length === 1 ? "" : "s"} · ${formatCount(lessonCount)} lesson${lessonCount === 1 ? "" : "s"}`}
                      </span>
                    </li>
                    {totalPreviewCount > 0 ? (
                      <li className="flex items-center gap-2.5">
                        <Eye className="size-3.5 shrink-0 text-[#0D9488]" />
                        <span>
                          {isBn
                            ? `${formatCount(totalPreviewCount)} টি ফ্রি প্রিভিউ এনরোল ছাড়াই দেখুন`
                            : `${formatCount(totalPreviewCount)} free preview${totalPreviewCount === 1 ? "" : "s"} available instantly`}
                        </span>
                      </li>
                    ) : null}
                    {course.certificateEnabled ? (
                      <li className="flex items-center gap-2.5">
                        <Award className="size-3.5 shrink-0 text-[#0D9488]" />
                        <span>
                          {isBn
                            ? "সম্পন্ন করলে যাচাইযোগ্য সার্টিফিকেট"
                            : "Verifiable certificate upon completion"}
                        </span>
                      </li>
                    ) : null}
                    <li className="flex items-center gap-2.5">
                      <ShieldCheck className="size-3.5 shrink-0 text-[#0D9488]" />
                      <span>
                        {isBn ? "নিরাপদ অনলাইন এক্সেস" : "Secure member portal access"}
                      </span>
                    </li>
                  </ul>
                </div>
              </Card>

              {/* Requirements Card */}
              {requirements.length > 0 ? (
                <Card className="rounded-xl border-[#E3DFD4] bg-[#FAF9F5] p-5 shadow-none dark:border-slate-800 dark:bg-card">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#111A18] dark:text-white">
                    {uiText(locale, "learning.requirements")}
                  </h2>
                  <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#4F5D58] dark:text-slate-300">
                    {requirements.map((item) => (
                      <li className="flex items-start gap-2" key={item}>
                        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#0D9488]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              ) : null}

              {/* Instructor Card */}
              <Card className="rounded-xl border-[#E3DFD4] bg-[#FAF9F5] p-5 shadow-none dark:border-slate-800 dark:bg-card">
                <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#111A18] dark:text-white">
                  {isBn ? "প্রশিক্ষক" : "Instructor"}
                </h2>
                <div className="mt-3 flex items-start gap-3">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#0C2E28] font-mono text-xs font-semibold text-white">
                    {getInitials(instructorName)}
                  </span>
                  <div className="min-w-0">
                    <strong className="block text-sm font-semibold text-[#111A18] dark:text-white">
                      {instructorName}
                    </strong>
                    {instructorTitle ? (
                      <span className="mt-0.5 block text-xs text-[#0D9488]">
                        {instructorTitle}
                      </span>
                    ) : null}
                  </div>
                </div>
                {instructorBio ? (
                  <p className="mt-3 text-xs leading-relaxed text-[#4F5D58] dark:text-slate-300">
                    {instructorBio}
                  </p>
                ) : null}
              </Card>
            </aside>
          </div>
        </main>
      </div>
    </PublicShell>
  );
}
