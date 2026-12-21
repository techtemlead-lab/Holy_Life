import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BookOpen,
  ClipboardList,
  Clock,
  Eye,
  Globe,
  PlayCircle,
  ShieldCheck,
  Users,
} from "lucide-react";
import { SaveButton } from "@/components/dashboard/save-button";
import { PublicShell } from "@/components/layout/public-shell";
import { CourseDetailInteractive } from "@/components/learning/course-detail-preview";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { isSavedItem } from "@/lib/dashboard/queries";
import {
  courseLevelLabel,
  languageLabel,
  localizedList,
  localizedOptionalText,
  localizedText,
} from "@/lib/i18n/content";
import { intlLocale } from "@/lib/i18n/config";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";
import { getCourseEnrollmentPaymentAccess } from "@/lib/learning/access";
import { resolveCoursePreviewLessonIds } from "@/lib/learning/preview";
import { getPublishedCourse } from "@/lib/learning/queries";
import { availablePaymentGatewayProviders } from "@/lib/payments/gateway/config";
import { listActiveRuntimeGateways } from "@/lib/payments/gateway/runtime";

export const dynamic = "force-dynamic";

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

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
  const assignmentCount =
    course.assignments.length +
    course.modules.reduce((sum, module) => sum + module.assignments.length, 0);
  const firstLesson = flatLessons[0];
  const isFreeCourse = Number(course.price) === 0;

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
  const discountPercent =
    course.compareAtPrice && Number(course.compareAtPrice) > Number(course.price)
      ? Math.round((1 - Number(course.price) / Number(course.compareAtPrice)) * 100)
      : 0;

  const previewModules = course.modules.map((mod) => ({
    id: mod.id,
    title: localizedText(locale, mod.title, mod.titleBn),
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

  const gatewayLabels = activeGateways.length
    ? activeGateways.map((gw) => gw.name)
    : onlineProviders.map((provider) => (provider === "BKASH" ? "bKash" : "SSLCOMMERZ"));

  return (
    <PublicShell>
      <main className="public-container py-8 sm:py-10">
        {/* Back link */}
        <Link
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          href="/courses"
        >
          <ArrowLeft className="size-3.5" />
          <span>{isBn ? "সব কোর্স দেখুন" : "Back to all courses"}</span>
        </Link>

        {/* Course Hero Header */}
        <div className="mb-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="info">{categoryName}</Badge>
            <Badge variant={isFreeCourse ? "success" : "secondary"}>
              {isFreeCourse
                ? isBn ? "ফ্রি কোর্স" : "Free course"
                : isBn ? "পেইড কোর্স" : "Paid course"}
            </Badge>
            <Badge variant="outline">{courseLevelLabel(locale, course.level)}</Badge>
            {previewLessonIds.size > 0 ? (
              <Badge className="gap-1" variant="success">
                <Eye className="size-3" />
                <span>
                  {isBn
                    ? `${new Intl.NumberFormat(numberLocale).format(previewLessonIds.size)} টি ফ্রি প্রিভিউ`
                    : `${new Intl.NumberFormat(numberLocale).format(previewLessonIds.size)} free preview${previewLessonIds.size === 1 ? "" : "s"}`}
                </span>
              </Badge>
            ) : null}
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
            {courseTitle}
          </h1>

          {courseShortDesc ? (
            <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              {courseShortDesc}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-muted-foreground sm:text-sm">
            <span className="inline-flex items-center gap-1.5">
              <PlayCircle className="size-4 text-teal-600" />
              {new Intl.NumberFormat(numberLocale).format(lessonCount)}{" "}
              {uiText(locale, "learning.lessons")}
            </span>
            {totalMinutes > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-4 text-teal-600" />
                {new Intl.NumberFormat(numberLocale).format(totalMinutes)}{" "}
                {uiText(locale, "learning.minute")}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <ClipboardList className="size-4 text-teal-600" />
              {new Intl.NumberFormat(numberLocale).format(assignmentCount)}{" "}
              {isBn ? "অ্যাসাইনমেন্ট" : "assignments"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Globe className="size-4 text-teal-600" />
              {languageLabel(locale, course.language)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-4 text-teal-600" />
              {new Intl.NumberFormat(numberLocale).format(course._count.enrollments)}{" "}
              {isBn ? "শিক্ষার্থী" : "learners"}
            </span>
          </div>
        </div>

        {/* Main 12-Column Responsive Layout */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* LEFT 8 Columns: Poster + Interactive Free Preview Video Player + Curriculum */}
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

          {/* RIGHT 4 Columns: Sticky Enrollment Card, Instructor & Requirements */}
          <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
            <Card className="overflow-hidden border-border bg-card shadow-sm">
              {course.thumbnailUrl ? (
                <div className="aspect-video w-full overflow-hidden border-b border-border bg-secondary">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    alt={courseTitle}
                    className="h-full w-full object-cover"
                    src={course.thumbnailUrl}
                  />
                </div>
              ) : null}

              <div className="space-y-4 p-5">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <strong className="text-2xl font-bold tabular-nums text-foreground">
                    {isFreeCourse
                      ? uiText(locale, "learning.free")
                      : `${course.currency} ${Number(course.price).toLocaleString(numberLocale)}`}
                  </strong>
                  {course.compareAtPrice && Number(course.compareAtPrice) > Number(course.price) ? (
                    <>
                      <del className="text-sm text-muted-foreground tabular-nums">
                        {course.currency} {Number(course.compareAtPrice).toLocaleString(numberLocale)}
                      </del>
                      {discountPercent > 0 ? (
                        <Badge variant="success">
                          {isBn ? `${discountPercent}% ছাড়` : `${discountPercent}% off`}
                        </Badge>
                      ) : null}
                    </>
                  ) : null}
                </div>

                <p className="text-xs text-muted-foreground">
                  {isBn ? "প্রশিক্ষক:" : "Instructor:"}{" "}
                  <strong className="text-foreground">{instructorName}</strong>
                </p>

                {!isFreeCourse ? (
                  <div className="rounded-xl border border-border bg-secondary/30 p-3.5 text-xs">
                    <small className="block text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Payment options
                    </small>
                    <strong className="mt-1 block text-foreground">
                      {gatewayLabels.length
                        ? gatewayLabels.join(" + ")
                        : isBn
                          ? "অনলাইন পেমেন্ট"
                          : "Online payment"}
                    </strong>
                    <span className="mt-1 block leading-relaxed text-muted-foreground">
                      Verified payment unlocks lessons, quizzes, assignments, resources, and certificate eligibility.
                    </span>
                  </div>
                ) : (
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/30">
                    <small className="block text-[10.5px] font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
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
                      className="inline-flex h-11 w-full items-center justify-center rounded-xl border px-4 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95"
                      href={`/courses/${course.slug}/learn/${firstLesson.id}`}
                      style={TEAL_BUTTON_STYLE}
                    >
                      {uiText(locale, "learning.continue")} ·{" "}
                      {new Intl.NumberFormat(numberLocale).format(enrollment.progressPercent)}%
                    </Link>
                  ) : enrollment && enrollmentOperational && paymentAccess?.requiresPayment ? (
                    paymentAccess.accountId ? (
                      <Link
                        className="inline-flex h-11 w-full items-center justify-center rounded-xl border px-4 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95"
                        href={`/courses/${course.slug}/enroll`}
                        style={TEAL_BUTTON_STYLE}
                      >
                        Complete payment
                      </Link>
                    ) : (
                      <form action="/api/learning/payments/prepare" method="post">
                        <input name="enrollmentId" type="hidden" value={enrollment.id} />
                        <input name="returnTo" type="hidden" value={`/courses/${course.slug}/enroll`} />
                        <button
                          className="inline-flex h-11 w-full items-center justify-center rounded-xl border px-4 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95"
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
                      <input name="returnTo" type="hidden" value={`/courses/${course.slug}/enroll`} />
                      <button
                        className="inline-flex h-11 w-full items-center justify-center rounded-xl border px-4 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95"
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
                    className="public-secondary-button w-full"
                    itemType="COURSE"
                    referenceId={course.id}
                    returnTo={`/courses/${course.slug}`}
                    saved={saved}
                  />
                </div>

                {/* Course Highlights */}
                <ul className="space-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <BookOpen className="size-3.5 text-teal-600" />
                    <span>
                      {isBn
                        ? `${course.modules.length} টি মডিউল ও ${lessonCount} টি পাঠ`
                        : `${course.modules.length} module${course.modules.length === 1 ? "" : "s"} · ${lessonCount} lesson${lessonCount === 1 ? "" : "s"}`}
                    </span>
                  </li>
                  {previewLessonIds.size > 0 ? (
                    <li className="flex items-center gap-2">
                      <Eye className="size-3.5 text-emerald-600" />
                      <span>
                        {isBn
                          ? `${previewLessonIds.size} টি ফ্রি প্রিভিউ এনরোল ছাড়াই দেখুন`
                          : `${previewLessonIds.size} free preview${previewLessonIds.size === 1 ? "" : "s"} available instantly`}
                      </span>
                    </li>
                  ) : null}
                  {course.certificateEnabled ? (
                    <li className="flex items-center gap-2">
                      <Award className="size-3.5 text-teal-600" />
                      <span>
                        {isBn ? "সম্পন্ন করলে সার্টিফিকেট" : "Certificate upon completion"}
                      </span>
                    </li>
                  ) : null}
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="size-3.5 text-teal-600" />
                    <span>
                      {isBn ? "নিরাপদ অনলাইন এক্সেস" : "Secure member portal access"}
                    </span>
                  </li>
                </ul>
              </div>
            </Card>

            {/* Instructor Card */}
            <Card className="border-border bg-card p-5 shadow-2xs">
              <h2 className="text-sm font-semibold text-foreground">
                {uiText(locale, "learning.instructor")}
              </h2>
              <div className="mt-3 space-y-1.5">
                <strong className="block text-base font-semibold text-foreground">
                  {instructorName}
                </strong>
                {instructorTitle ? (
                  <p className="text-xs font-medium text-teal-700 dark:text-teal-300">
                    {instructorTitle}
                  </p>
                ) : null}
                {instructorBio ? (
                  <p className="text-xs leading-relaxed text-muted-foreground">{instructorBio}</p>
                ) : null}
              </div>
            </Card>

            {/* Requirements Card */}
            {requirements.length > 0 ? (
              <Card className="border-border bg-card p-5 shadow-2xs">
                <h2 className="text-sm font-semibold text-foreground">
                  {uiText(locale, "learning.requirements")}
                </h2>
                <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
                  {requirements.map((item) => (
                    <li className="flex items-start gap-2" key={item}>
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-teal-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}
          </aside>
        </div>
      </main>
    </PublicShell>
  );
}
