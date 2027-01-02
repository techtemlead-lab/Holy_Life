import Link from "next/link";
import { CourseJumpBar } from "@/components/learning/course-jump-bar";
import { CourseWorkspaceBanner } from "@/components/learning/course-workspace-banner";
import { LessonVideoSourceField } from "@/components/learning/course-media-inputs";
import {
  ManagementModeTabs,
  ManagementSearch,
  MetricCard,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { localizedText } from "@/lib/i18n/content";
import { getLocale } from "@/lib/i18n/server";
import { detectVideoSourceLabel } from "@/lib/learning/videos";

export const dynamic = "force-dynamic";

const lessonTypes = ["VIDEO", "ARTICLE", "DOCUMENT", "LIVE"] as const;

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

function lessonTypeLabel(type: string, isBn: boolean): string {
  if (!isBn) return type;
  if (type === "VIDEO") return "ভিডিও";
  if (type === "ARTICLE") return "আর্টিকেল";
  if (type === "DOCUMENT") return "ডকুমেন্ট";
  if (type === "LIVE") return "লাইভ";
  return type;
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    success?: string;
    q?: string;
    view?: string;
    courseId?: string;
    type?: string;
    status?: string;
  }>;
}) {
  const session = await requirePermission("learning.courses.lesson.manage", "/admin/learning/courses/lessons");
  const locale = await getLocale();
  const isBn = locale === "bn";
  const query = await searchParams;
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120).toLowerCase();
  const selectedType = lessonTypes.includes((query.type ?? "") as (typeof lessonTypes)[number])
    ? query.type ?? ""
    : "";
  const selectedStatus = ["PUBLISHED", "HIDDEN"].includes(query.status ?? "")
    ? query.status ?? ""
    : "";

  const [rawLessons, courses, selectedCourse] = await Promise.all([
    mode === "data"
      ? db.courseLesson.findMany({
          include: {
            module: {
              include: { course: { select: { id: true, title: true, titleBn: true, status: true } } },
            },
          },
          orderBy: { updatedAt: "desc" },
          take: 300,
        })
      : Promise.resolve([]),
    db.course.findMany({
      where: { status: { not: "ARCHIVED" } },
      select: {
        id: true,
        title: true,
        titleBn: true,
        status: true,
        modules: {
          select: { id: true, title: true, titleBn: true, position: true },
          orderBy: { position: "asc" },
        },
      },
      orderBy: { title: "asc" },
      take: 200,
    }),
    query.courseId
      ? db.course.findUnique({
          where: { id: query.courseId },
          include: {
            category: true,
            instructor: true,
            modules: { select: { id: true, _count: { select: { lessons: true } } }, orderBy: { position: "asc" } },
            _count: { select: { enrollments: true } },
          },
        })
      : Promise.resolve(null),
  ]);

  const selectedCourseTitle = selectedCourse
    ? localizedText(locale, selectedCourse.title, selectedCourse.titleBn)
    : "";
  const selectedCourseLessonCount = selectedCourse
    ? selectedCourse.modules.reduce((sum, mod) => sum + mod._count.lessons, 0)
    : 0;
  const scopedLessons = selectedCourse
    ? rawLessons.filter((lesson) => lesson.module.course.id === selectedCourse.id)
    : rawLessons;
  const defaultModuleRef =
    selectedCourse && selectedCourse.modules[0]
      ? `${selectedCourse.id}::${selectedCourse.modules[0].id}`
      : "";
  const lessonsBaseDataHref = selectedCourse
    ? `/admin/learning/courses/lessons?courseId=${selectedCourse.id}`
    : "/admin/learning/courses/lessons";
  const lessonsAddHref = selectedCourse
    ? `/admin/learning/courses/lessons?courseId=${selectedCourse.id}&view=add`
    : "/admin/learning/courses/lessons?view=add";

  const lessons = rawLessons.filter((lesson) => {
    const matchesQuery =
      !q ||
      [
        lesson.title,
        lesson.titleBn,
        lesson.slug,
        lesson.module.title,
        lesson.module.titleBn,
        lesson.module.course.title,
        lesson.module.course.titleBn,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    const matchesCourse = !query.courseId || lesson.module.course.id === query.courseId;
    const matchesType = !selectedType || lesson.type === selectedType;
    const matchesStatus =
      !selectedStatus || (selectedStatus === "PUBLISHED" ? lesson.isPublished : !lesson.isPublished);
    return matchesQuery && matchesCourse && matchesType && matchesStatus;
  });

  const publishedCount = scopedLessons.filter((lesson) => lesson.isPublished).length;
  const previewCount = scopedLessons.filter((lesson) => lesson.isPreview).length;
  const contentReadyCount = scopedLessons.filter((lesson) =>
    Boolean(lesson.content || lesson.contentBn || lesson.videoUrl || lesson.documentUrl),
  ).length;

  return (
    <div className="admin-page management-mode-stack space-y-6">
      <PageHeader
        breadcrumbs={
          selectedCourse
            ? [
                { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
                { label: isBn ? "কোর্সসমূহ" : "Courses", href: "/admin/learning/courses" },
                { label: selectedCourseTitle, href: `/admin/learning/courses/${selectedCourse.id}` },
                { label: isBn ? "পাঠসমূহ" : "Manage lessons" },
              ]
            : [
                { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
                { label: isBn ? "কোর্সসমূহ" : "Courses", href: "/admin/learning/courses" },
                { label: isBn ? "পাঠসমূহ" : "Lessons" },
              ]
        }
        eyebrow={isBn ? "লার্নিং কারিকুলাম" : "Learning curriculum"}
        title={
          selectedCourse
            ? isBn
              ? `${selectedCourseTitle} — পাঠসমূহ`
              : `${selectedCourseTitle} — Manage lessons`
            : isBn
              ? "পাঠসমূহ"
              : "Lessons"
        }
        description={
          isBn
            ? "পাঠের শিরোনাম, ধরন, সময়, ক্রম, দৃশ্যমানতা এবং প্রিভিউ পরিচালনা করুন। নতুন পাঠ তৈরির সময়ই ইউটিউব বা লোকাল ভিডিও যুক্ত করা যাবে।"
            : "Manage lesson identity, type, duration, order, visibility, and preview access. You can also attach a YouTube link or local video upload right when creating a lesson."
        }
      />
      {selectedCourse ? (
        <CourseWorkspaceBanner
          activeTab="lessons"
          allCoursesHref="/admin/learning/courses/lessons"
          course={{
            id: selectedCourse.id,
            title: selectedCourseTitle,
            slug: selectedCourse.slug,
            status: selectedCourse.status,
            thumbnailUrl: selectedCourse.thumbnailUrl,
            categoryName: localizedText(locale, selectedCourse.category.name, selectedCourse.category.nameBn),
            instructorName: selectedCourse.instructor
              ? localizedText(locale, selectedCourse.instructor.name, selectedCourse.instructor.nameBn)
              : isBn
                ? "হলি লাইফ একাডেমি"
                : "Holy Life Academy",
            moduleCount: selectedCourse.modules.length,
            lessonCount: selectedCourseLessonCount,
            enrollmentCount: selectedCourse._count.enrollments,
            isFinished: selectedCourse.isFinished,
          }}
          locale={locale}
          showAssignmentsTab={!session.user.isSuperAdmin}
          switchCourses={courses.map((item) => ({
            id: item.id,
            title: localizedText(locale, item.title, item.titleBn),
            status: item.status,
          }))}
        />
      ) : (
        <CourseJumpBar
          courses={courses.map((item) => ({
            id: item.id,
            title: localizedText(locale, item.title, item.titleBn),
            status: item.status,
          }))}
          locale={locale}
          targetRoute="lessons"
        />
      )}
      <ManagementModeTabs
        addHref={lessonsAddHref}
        addLabel={isBn ? "নতুন পাঠ" : "Add lesson"}
        baseHref="/admin/learning/courses/lessons"
        dataHref={lessonsBaseDataHref}
        dataLabel={isBn ? "পাঠসমূহ" : "Lessons"}
        mode={mode}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <>
          <div className="metric-grid">
            <MetricCard
              icon="learning"
              label={isBn ? "মোট পাঠ" : "Lessons"}
              value={String(scopedLessons.length)}
              helper={selectedCourse ? (isBn ? "এই কোর্সের পাঠ" : "This course") : isBn ? "লোডকৃত কারিকুলাম" : "Loaded curriculum"}
              tone="learning"
            />
            <MetricCard
              icon="globe"
              label={isBn ? "প্রকাশিত" : "Published"}
              value={String(publishedCount)}
              helper={isBn ? "শিক্ষার্থীদের জন্য দৃশ্যমান" : "Visible to learners"}
              tone="success"
            />
            <MetricCard
              icon="eye"
              label={isBn ? "পাবলিক প্রিভিউ" : "Public previews"}
              value={String(previewCount)}
              helper={isBn ? "প্রিভিউ চালু" : "Preview enabled"}
              tone="neutral"
            />
            <MetricCard
              icon="file"
              label={isBn ? "কনটেন্ট প্রস্তুত" : "Content ready"}
              value={String(contentReadyCount)}
              helper={isBn ? "ভিডিও বা লেখা যুক্ত" : "Body or media added"}
              tone="warning"
            />
          </div>
          <SectionCard
            title={isBn ? "পাঠ তালিকা" : "Lesson directory"}
            description={
              isBn
                ? `${lessons.length} টি পাঠ রেকর্ড`
                : `${lessons.length} lesson record${lessons.length === 1 ? "" : "s"}`
            }
          >
            <ManagementSearch
              action="/admin/learning/courses/lessons"
              filterCount={3}
              hasActiveFilters={Boolean(query.courseId || selectedType || selectedStatus)}
              placeholder={isBn ? "পাঠ, মডিউল বা কোর্স খুঁজুন" : "Search lesson, module or course"}
              query={query.q ?? ""}
              resultLabel={isBn ? `${lessons.length} টি দেখানো হচ্ছে` : `${lessons.length} shown`}
            >
              <select
                aria-label={isBn ? "কোর্স দিয়ে ফিল্টার" : "Filter lessons by course"}
                className="management-filter-control"
                defaultValue={query.courseId ?? ""}
                name="courseId"
              >
                <option value="">{isBn ? "সব কোর্স" : "All courses"}</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {localizedText(locale, course.title, course.titleBn)}
                  </option>
                ))}
              </select>
              <select
                aria-label={isBn ? "ধরন দিয়ে ফিল্টার" : "Filter lessons by type"}
                className="management-filter-control"
                defaultValue={selectedType}
                name="type"
              >
                <option value="">{isBn ? "সব ধরন" : "All types"}</option>
                {lessonTypes.map((type) => (
                  <option key={type} value={type}>
                    {lessonTypeLabel(type, isBn)}
                  </option>
                ))}
              </select>
              <select
                aria-label={isBn ? "দৃশ্যমানতা দিয়ে ফিল্টার" : "Filter lessons by visibility"}
                className="management-filter-control"
                defaultValue={selectedStatus}
                name="status"
              >
                <option value="">{isBn ? "সব দৃশ্যমানতা" : "All visibility"}</option>
                <option value="PUBLISHED">{isBn ? "প্রকাশিত" : "Published"}</option>
                <option value="HIDDEN">{isBn ? "লুকানো" : "Hidden"}</option>
              </select>
            </ManagementSearch>
            <div className="managed-record-list learning-lesson-directory mt-3 space-y-2">
              {lessons.map((lesson) => {
                const sourceLabel = detectVideoSourceLabel(lesson.videoUrl);
                const displaySourceLabel = sourceLabel
                  ? isBn
                    ? sourceLabel === "Local video"
                      ? "লোকাল ভিডিও"
                      : sourceLabel === "YouTube"
                        ? "ইউটিউব"
                        : sourceLabel
                    : sourceLabel
                  : null;
                const contentReady = Boolean(
                  lesson.content || lesson.contentBn || lesson.videoUrl || lesson.documentUrl,
                );
                const lessonTitle = localizedText(locale, lesson.title, lesson.titleBn);
                const moduleTitle = localizedText(locale, lesson.module.title, lesson.module.titleBn);
                const courseTitle = localizedText(
                  locale,
                  lesson.module.course.title,
                  lesson.module.course.titleBn,
                );
                return (
                  <details className="managed-record rounded-xl border border-border bg-card" key={lesson.id}>
                    <summary className="px-4 py-3">
                      <span>
                        <strong>{lessonTitle}</strong>
                        <small>
                          {courseTitle} · {moduleTitle} · {lessonTypeLabel(lesson.type, isBn)} ·{" "}
                          {lesson.durationMinutes} {isBn ? "মিনিট" : "min"}
                        </small>
                      </span>
                      <span className="managed-record-status-group">
                        {displaySourceLabel ? (
                          <StatusBadge tone={sourceLabel === "Local video" ? "success" : "info"}>
                            {displaySourceLabel}
                          </StatusBadge>
                        ) : null}
                        <StatusBadge tone={contentReady ? "info" : "warning"}>
                          {contentReady
                            ? isBn ? "কনটেন্ট প্রস্তুত" : "CONTENT READY"
                            : isBn ? "কনটেন্ট প্রয়োজন" : "NEEDS CONTENT"}
                        </StatusBadge>
                        <StatusBadge tone={lesson.isPublished ? "success" : "neutral"}>
                          {lesson.isPublished
                            ? isBn ? "প্রকাশিত" : "PUBLISHED"
                            : isBn ? "লুকানো" : "HIDDEN"}
                        </StatusBadge>
                      </span>
                    </summary>
                    <form
                      action={`/api/admin/learning/lessons/${lesson.id}`}
                      className="panel-form managed-record-form space-y-4 border-t border-border p-4"
                      key={`lesson-meta-${locale}-${lesson.id}`}
                      method="post"
                    >
                      <input name="intent" type="hidden" value="metadata" />
                      <input name="courseId" type="hidden" value={lesson.module.course.id} />
                      <input name="moduleId" type="hidden" value={lesson.moduleId} />
                      <input name="returnTo" type="hidden" value="/admin/learning/courses/lessons" />
                      <div className="panel-form-grid">
                        {isBn ? (
                          <label className="form-span-2">
                            পাঠের শিরোনাম
                            <input defaultValue={lesson.titleBn ?? ""} maxLength={180} name="titleBn" required />
                          </label>
                        ) : (
                          <label className="form-span-2">
                            Lesson title
                            <input defaultValue={lesson.title} maxLength={180} name="title" required />
                          </label>
                        )}
                        <label>
                          {isBn ? "ধরন" : "Type"}
                          <select defaultValue={lesson.type} name="type">
                            {lessonTypes.map((type) => (
                              <option key={type} value={type}>
                                {lessonTypeLabel(type, isBn)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          {isBn ? "সময় (মিনিট)" : "Duration minutes"}
                          <input
                            defaultValue={lesson.durationMinutes}
                            max="10000"
                            min="0"
                            name="durationMinutes"
                            type="number"
                          />
                        </label>
                        <label>
                          {isBn ? "ক্রম" : "Position"}
                          <input
                            defaultValue={lesson.position}
                            max="1000"
                            min="1"
                            name="position"
                            type="number"
                          />
                        </label>
                        <label>
                          {isBn ? "দৃশ্যমানতা" : "Visibility"}
                          <select defaultValue={lesson.isPublished ? "true" : "false"} name="isPublished">
                            <option value="true">{isBn ? "প্রকাশিত" : "Published"}</option>
                            <option value="false">{isBn ? "লুকানো" : "Hidden"}</option>
                          </select>
                        </label>
                        <label>
                          {isBn ? "প্রিভিউ" : "Preview"}
                          <select defaultValue={lesson.isPreview ? "true" : "false"} name="isPreview">
                            <option value="false">{isBn ? "শুধু শিক্ষার্থী" : "Member only"}</option>
                            <option value="true">{isBn ? "পাবলিক প্রিভিউ" : "Public preview"}</option>
                          </select>
                        </label>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <button className="ui-button ui-button-secondary" type="submit">
                          {isBn ? "পাঠের তথ্য সংরক্ষণ করুন" : "Save lesson metadata"}
                        </button>
                        <Link
                          className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-300"
                          href={`/admin/learning/courses/content?courseId=${lesson.module.course.id}&moduleId=${lesson.module.id}&lessonId=${lesson.id}&panel=lesson`}
                        >
                          {isBn ? "ভিডিও / কনটেন্ট সম্পাদনা →" : "Edit video / content →"}
                        </Link>
                        <Link
                          className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                          href={`/admin/learning/courses/${lesson.module.course.id}`}
                        >
                          {isBn ? "কোর্স পেজ খুলুন →" : "Open course settings →"}
                        </Link>
                      </div>
                    </form>
                  </details>
                );
              })}
              {!lessons.length ? (
                <p className="text-xs text-muted-foreground">
                  {isBn ? "বর্তমান ফিল্টারে কোনো পাঠ পাওয়া যায়নি।" : "No lesson matches the current filters."}
                </p>
              ) : null}
            </div>
          </SectionCard>
        </>
      ) : (
        <SectionCard
          title={isBn ? "নতুন পাঠ যোগ করুন" : "Add lesson"}
          description={
            isBn
              ? "একটি কোর্স মডিউল নির্বাচন করুন, পাঠের তথ্য দিন এবং ঐচ্ছিকভাবে ইউটিউব লিংক বা লোকাল ভিডিও যুক্ত করুন।"
              : "Choose a course module, set lesson details, and optionally attach a YouTube link or upload a local MP4/WebM video."
          }
        >
          <form
            action="/api/admin/learning/lessons"
            className="panel-form space-y-5"
            encType="multipart/form-data"
            key={`add-lesson-form-${locale}`}
            method="post"
          >
            <input name="returnTo" type="hidden" value={lessonsBaseDataHref} />
            <div className="panel-form-grid">
              <label className="form-span-2">
                {isBn ? "কোর্স / মডিউল" : "Course / module"}
                <select defaultValue={defaultModuleRef} name="moduleRef" required>
                  <option disabled value="">
                    {isBn ? "একটি মডিউল নির্বাচন করুন" : "Select a module"}
                  </option>
                  {courses.map((course) => (
                    <optgroup key={course.id} label={localizedText(locale, course.title, course.titleBn)}>
                      {course.modules.map((module, moduleIndex) => (
                        <option key={module.id} value={`${course.id}::${module.id}`}>
                          {moduleIndex + 1}. {localizedText(locale, module.title, module.titleBn)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              {isBn ? (
                <label className="form-span-2">
                  পাঠের শিরোনাম *
                  <input maxLength={180} name="titleBn" required />
                </label>
              ) : (
                <label className="form-span-2">
                  Lesson title *
                  <input maxLength={180} name="title" required />
                </label>
              )}
              <label>
                {isBn ? "ধরন" : "Type"}
                <select defaultValue="VIDEO" name="type">
                  {lessonTypes.map((type) => (
                    <option key={type} value={type}>
                      {lessonTypeLabel(type, isBn)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {isBn ? "সময় (মিনিট)" : "Duration minutes"}
                <input defaultValue="10" max="10000" min="0" name="durationMinutes" type="number" />
              </label>
              <label>
                {isBn ? "ক্রম" : "Position"}
                <input defaultValue="1" max="1000" min="1" name="position" type="number" />
              </label>
              <label>
                {isBn ? "দৃশ্যমানতা" : "Visibility"}
                <select defaultValue="true" name="isPublished">
                  <option value="true">{isBn ? "প্রকাশিত" : "Published"}</option>
                  <option value="false">{isBn ? "লুকানো" : "Hidden"}</option>
                </select>
              </label>
              <label>
                {isBn ? "প্রিভিউ" : "Preview"}
                <select defaultValue="false" name="isPreview">
                  <option value="false">{isBn ? "শুধু শিক্ষার্থী" : "Member only"}</option>
                  <option value="true">{isBn ? "পাবলিক প্রিভিউ" : "Public preview"}</option>
                </select>
              </label>
            </div>

            <LessonVideoSourceField locale={locale} showLivePreview />

            <button
              className="inline-flex h-10 items-center justify-center rounded-xl border px-6 text-sm font-semibold shadow-xs hover:opacity-95"
              style={TEAL_BUTTON_STYLE}
              type="submit"
            >
              {isBn ? "পাঠ তৈরি করুন" : "Create lesson"}
            </button>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
