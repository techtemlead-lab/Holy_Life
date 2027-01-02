import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  FolderPlus,
  HelpCircle,
  Pencil,
  PlayCircle,
  Plus,
  Save,
  Settings2,
  SlidersHorizontal,
  Trash2,
  Upload,
  Video,
} from "lucide-react";
import { CourseWorkspaceBanner } from "@/components/learning/course-workspace-banner";
import { LessonVideoSourceField } from "@/components/learning/course-media-inputs";
import { ModuleMcqBuilder, ModuleMcqQuestionList } from "@/components/learning/module-mcq-builder";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  ButtonLink,
  EmptyState,
  ManagementSearch,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { localizedText } from "@/lib/i18n/content";
import { getLocale } from "@/lib/i18n/server";
import { COURSE_RESOURCE_ACCEPT_ATTR, isUploadedCourseResourceUrl } from "@/lib/learning/resources";
import { detectVideoSourceLabel } from "@/lib/learning/videos";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

const lessonTypes = ["VIDEO", "ARTICLE", "DOCUMENT", "LIVE"] as const;
const VALID_PANELS = ["add-module", "edit-module", "add-video", "lesson", "add-quiz", "quiz"] as const;
const VALID_TABS = ["video", "settings", "resources"] as const;

type StudioPanel = (typeof VALID_PANELS)[number];
type LessonTab = (typeof VALID_TABS)[number];

function lessonTypeLabel(type: string, isBn: boolean): string {
  if (!isBn) return type;
  if (type === "VIDEO") return "ভিডিও";
  if (type === "ARTICLE") return "আর্টিকেল";
  if (type === "DOCUMENT") return "ডকুমেন্ট";
  if (type === "LIVE") return "লাইভ";
  return type;
}

function localizedVideoSource(label: string | null, isBn: boolean): string | null {
  if (!label) return null;
  if (!isBn) return label;
  if (label === "Local video") return "লোকাল ভিডিও";
  if (label === "YouTube") return "ইউটিউব";
  return label;
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    success?: string;
    q?: string;
    courseId?: string;
    moduleId?: string;
    lessonId?: string;
    quizId?: string;
    panel?: string;
    tab?: string;
  }>;
}) {
  const session = await requirePermission("learning.courses.lesson.manage", "/admin/learning/courses/content");
  const locale = await getLocale();
  const isBn = locale === "bn";
  const query = await searchParams;
  const rawQ = (query.q ?? "").trim().slice(0, 120);
  const q = rawQ.toLowerCase();

  const courses = await db.course.findMany({
    where: { status: { not: "ARCHIVED" } },
    select: { id: true, title: true, titleBn: true, status: true },
    orderBy: { title: "asc" },
    take: 200,
  });

  const selectedCourseId = courses.some((item) => item.id === query.courseId)
    ? query.courseId ?? ""
    : courses[0]?.id ?? "";

  const course = selectedCourseId
    ? await db.course.findUnique({
        where: { id: selectedCourseId },
        include: {
          category: true,
          instructor: true,
          _count: { select: { enrollments: true } },
          modules: {
            include: {
              lessons: {
                include: {
                  resources: {
                    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
                  },
                },
                orderBy: { position: "asc" },
              },
              quizzes: {
                include: {
                  questions: {
                    include: { options: { orderBy: { position: "asc" } } },
                    orderBy: { position: "asc" },
                  },
                  _count: { select: { attempts: true } },
                },
                orderBy: { position: "asc" },
              },
            },
            orderBy: { position: "asc" },
          },
        },
      })
    : null;

  const courseDisplayTitle = course ? localizedText(locale, course.title, course.titleBn) : "";
  const allLessons =
    course?.modules.flatMap((module) => module.lessons.map((lesson) => ({ lesson, module }))) ?? [];
  const filteredLessonsCount = allLessons.filter(
    ({ lesson, module }) =>
      !q ||
      [lesson.title, lesson.titleBn, lesson.slug, module.title, module.titleBn]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
  ).length;
  const courseResources = allLessons.flatMap(({ lesson, module }) =>
    lesson.resources.map((resource) => ({ resource, lesson, module })),
  );
  const previewCount = allLessons.filter(({ lesson }) => lesson.isPreview).length;

  // Resolve active module, lesson & quiz for the 2-part studio
  const allQuizzes =
    course?.modules.flatMap((module) => module.quizzes.map((quiz) => ({ quiz, module }))) ?? [];
  const quizEntryById = query.quizId
    ? allQuizzes.find((entry) => entry.quiz.id === query.quizId) ?? null
    : null;

  const lessonEntryById = query.lessonId
    ? allLessons.find((entry) => entry.lesson.id === query.lessonId) ?? null
    : null;

  const activeModule = course
    ? course.modules.find((m) => m.id === query.moduleId) ??
      quizEntryById?.module ??
      lessonEntryById?.module ??
      course.modules[0] ??
      null
    : null;

  const activeQuizEntry = quizEntryById ?? null;
  const activeQuiz = activeQuizEntry?.quiz ?? null;
  const activeQuizModule = activeQuizEntry?.module ?? activeModule;

  const activeLessonEntry =
    lessonEntryById ??
    (activeModule?.lessons[0] ? { lesson: activeModule.lessons[0], module: activeModule } : null) ??
    allLessons[0] ??
    null;

  const activeLesson = activeLessonEntry?.lesson ?? null;
  const activeLessonModule = activeLessonEntry?.module ?? activeModule;

  const requestedPanel = VALID_PANELS.includes((query.panel ?? "") as StudioPanel)
    ? (query.panel as StudioPanel)
    : null;

  let activePanel: StudioPanel = "add-module";
  if (course && course.modules.length > 0) {
    if (requestedPanel === "add-module") {
      activePanel = "add-module";
    } else if (requestedPanel === "edit-module" && activeModule) {
      activePanel = "edit-module";
    } else if (requestedPanel === "add-video") {
      activePanel = "add-video";
    } else if (requestedPanel === "add-quiz" && activeModule) {
      activePanel = "add-quiz";
    } else if (requestedPanel === "quiz" && activeQuiz) {
      activePanel = "quiz";
    } else if (requestedPanel === "lesson" && activeLesson) {
      activePanel = "lesson";
    } else {
      activePanel = activeLesson ? "lesson" : "add-video";
    }
  }

  const activeQuizModuleNumber =
    course && activeQuizModule
      ? course.modules.findIndex((m) => m.id === activeQuizModule.id) + 1
      : 1;

  const activeTab: LessonTab = VALID_TABS.includes((query.tab ?? "") as LessonTab)
    ? (query.tab as LessonTab)
    : "video";

  const nextModulePosition = course?.modules.length
    ? Math.max(...course.modules.map((m) => m.position)) + 1
    : 1;

  const targetModuleForAddVideo = activeModule ?? course?.modules[0] ?? null;
  const targetModuleNumber =
    course && targetModuleForAddVideo
      ? course.modules.findIndex((m) => m.id === targetModuleForAddVideo.id) + 1
      : 1;
  const activeLessonModuleNumber =
    course && activeLessonModule
      ? course.modules.findIndex((m) => m.id === activeLessonModule.id) + 1
      : 1;
  const nextLessonPosition = targetModuleForAddVideo?.lessons.length
    ? Math.max(...targetModuleForAddVideo.lessons.map((l) => l.position)) + 1
    : 1;

  const studioHref = (overrides: {
    courseId?: string;
    moduleId?: string;
    lessonId?: string;
    quizId?: string;
    panel?: StudioPanel;
    tab?: LessonTab;
  }): string => {
    const params = new URLSearchParams();
    const cid = overrides.courseId ?? selectedCourseId;
    if (cid) params.set("courseId", cid);
    if (rawQ) params.set("q", rawQ);
    if (overrides.moduleId) params.set("moduleId", overrides.moduleId);
    if (overrides.lessonId) params.set("lessonId", overrides.lessonId);
    if (overrides.quizId) params.set("quizId", overrides.quizId);
    if (overrides.panel) params.set("panel", overrides.panel);
    if (overrides.tab) params.set("tab", overrides.tab);
    return `/admin/learning/courses/content?${params.toString()}`;
  };

  return (
    <div className="admin-page management-mode-stack space-y-5">
      <PageHeader
        breadcrumbs={
          course
            ? [
                { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
                { label: isBn ? "কোর্সসমূহ" : "Courses", href: "/admin/learning/courses" },
                { label: courseDisplayTitle, href: `/admin/learning/courses/${course.id}` },
                { label: isBn ? "মডিউল ও ভিডিও" : "Manage content" },
              ]
            : [
                { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
                { label: isBn ? "কোর্সসমূহ" : "Courses", href: "/admin/learning/courses" },
                { label: isBn ? "মডিউল ও ভিডিও" : "Content" },
              ]
        }
        eyebrow={isBn ? "লার্নিং কনটেন্ট স্টুডিও" : "Learning content studio"}
        title={course ? (isBn ? `${courseDisplayTitle} — কনটেন্ট` : `${courseDisplayTitle} — Manage content`) : isBn ? "মডিউল ও ভিডিও কনটেন্ট" : "Content"}
        description={
          isBn
            ? "বাম পাশে মডিউল তৈরি ও নির্বাচন করুন, ডান পাশে ভিডিও আপলোড, ইউটিউব লিংক এবং পাঠ সম্পাদনা করুন।"
            : "Manage modules and lessons on the left, and upload videos, add YouTube links, or edit lessons in the right studio."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {course ? (
              <form action={`/api/admin/learning/courses/${course.id}`} method="post">
                <input name="intent" type="hidden" value="finish" />
                <input name="isFinished" type="hidden" value={course.isFinished ? "false" : "true"} />
                <input
                  name="returnTo"
                  type="hidden"
                  value={studioHref({
                    moduleId: activeModule?.id,
                    lessonId: activePanel === "lesson" ? activeLesson?.id : undefined,
                    quizId: activePanel === "quiz" ? activeQuiz?.id : undefined,
                    panel: activePanel,
                    tab: activePanel === "lesson" ? activeTab : undefined,
                  })}
                />
                <button
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                  style={
                    course.isFinished
                      ? {
                          color: "#065f46",
                          backgroundColor: "#ecfdf5",
                          borderColor: "#6ee7b7",
                        }
                      : {
                          color: "#ffffff",
                          backgroundColor: "#047857",
                          borderColor: "#047857",
                        }
                  }
                  type="submit"
                >
                  <CheckCircle2 className="size-3.5" />
                  <span>
                    {course.isFinished
                      ? isBn ? "কোর্স সমাপ্ত" : "Course finished"
                      : isBn ? "কোর্স সমাপ্ত চিহ্নিত করুন" : "Mark course finished"}
                  </span>
                </button>
              </form>
            ) : null}
            {course?.status === "PUBLISHED" ? (
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
                href={`/courses/${course.slug}`}
                target="_blank"
              >
                <ExternalLink className="size-3.5" />
                <span>{isBn ? "পাবলিক পেজ দেখুন" : "View public page"}</span>
              </Link>
            ) : null}
            {selectedCourseId ? (
              <ButtonLink href={`/admin/learning/courses/${selectedCourseId}`} variant="quiet">
                {isBn ? "কোর্স সেটিংস" : "Course settings"}
              </ButtonLink>
            ) : null}
            <ButtonLink
              href={`/admin/learning/courses/lessons${selectedCourseId ? `?courseId=${selectedCourseId}` : ""}`}
              variant="secondary"
            >
              {isBn ? "পাঠসমূহ খুলুন" : "Open lessons"}
            </ButtonLink>
          </div>
        }
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {course ? (
        <CourseWorkspaceBanner
          activeTab="content"
          course={{
            id: course.id,
            title: courseDisplayTitle,
            slug: course.slug,
            status: course.status,
            thumbnailUrl: course.thumbnailUrl,
            categoryName: localizedText(locale, course.category.name, course.category.nameBn),
            instructorName: course.instructor
              ? localizedText(locale, course.instructor.name, course.instructor.nameBn)
              : isBn
                ? "হলি লাইফ একাডেমি"
                : "Holy Life Academy",
            moduleCount: course.modules.length,
            lessonCount: allLessons.length,
            enrollmentCount: course._count.enrollments,
            isFinished: course.isFinished,
          }}
          locale={locale}
          showAssignmentsTab={!session.user.isSuperAdmin}
          switchCourses={courses.map((item) => ({
            id: item.id,
            title: localizedText(locale, item.title, item.titleBn),
            status: item.status,
          }))}
        />
      ) : null}

      {!courses.length || !course ? (
        <EmptyState
          icon="learning"
          title={isBn ? "কোনো কোর্স নেই" : "No course available"}
          description={
            isBn
              ? "মডিউল ও ভিডিও যুক্ত করার আগে একটি কোর্স তৈরি করুন।"
              : "Create a course before adding modules and video lessons."
          }
          action={
            <ButtonLink href="/admin/learning/courses/create">
              {isBn ? "কোর্স তৈরি করুন" : "Create course"}
            </ButtonLink>
          }
        />
      ) : (
        <>
          {/* Compact Course Picker & Search Bar */}
          <Card className="border-border bg-card p-3.5 shadow-2xs">
            <ManagementSearch
              action="/admin/learning/courses/content"
              filterCount={1}
              hasActiveFilters={Boolean(selectedCourseId)}
              placeholder={isBn ? "পাঠ বা মডিউল খুঁজুন" : "Search lesson or module"}
              query={rawQ}
              resultLabel={
                isBn
                  ? `${filteredLessonsCount} টি পাঠ`
                  : `${filteredLessonsCount} lesson${filteredLessonsCount === 1 ? "" : "s"}`
              }
            >
              <select
                aria-label={isBn ? "কোর্স নির্বাচন করুন" : "Choose course content"}
                className="management-filter-control min-w-[260px]"
                defaultValue={selectedCourseId}
                name="courseId"
              >
                {courses.map((item) => (
                  <option key={item.id} value={item.id}>
                    {localizedText(locale, item.title, item.titleBn)}
                  </option>
                ))}
              </select>
            </ManagementSearch>
          </Card>

          {/* 2-Part Split Studio */}
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
            {/* PART 1 (LEFT): Module Structure & Lesson Explorer */}
            <aside className="lg:sticky lg:top-20 lg:col-span-4">
              <Card className="overflow-hidden border-border bg-card shadow-2xs">
                {/* Left Header with + Add module button */}
                <div className="flex items-start justify-between gap-2.5 border-b border-border bg-secondary/30 px-4 py-3.5">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-foreground">
                      {isBn ? "মডিউল কাঠামো" : "Module structure"}
                    </h2>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {isBn
                        ? `${course.modules.length} মডিউল · ${allLessons.length} পাঠ · ${previewCount} প্রিভিউ`
                        : `${course.modules.length} module${course.modules.length === 1 ? "" : "s"} · ${allLessons.length} lesson${allLessons.length === 1 ? "" : "s"} · ${previewCount} preview${previewCount === 1 ? "" : "s"}`}
                    </p>
                  </div>
                  <Link
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                    href={studioHref({
                      moduleId: activeModule?.id,
                      panel: "add-module",
                    })}
                    scroll={false}
                    style={TEAL_BUTTON_STYLE}
                  >
                    <Plus className="size-3.5" />
                    <span>{isBn ? "মডিউল" : "Add module"}</span>
                  </Link>
                </div>

                {/* Scrollable Modules & Lessons Tree */}
                <div className="max-h-[calc(100vh-250px)] space-y-2.5 overflow-y-auto p-3">
                  {course.modules.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-secondary/20 px-4 py-8 text-center">
                      <FolderPlus className="mx-auto size-7 text-muted-foreground/70" />
                      <p className="mt-2 text-xs font-semibold text-foreground">
                        {isBn ? "এখনো কোনো মডিউল নেই" : "No modules yet"}
                      </p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {isBn
                          ? "প্রথম মডিউল তৈরি করে ভিডিও আপলোড শুরু করুন।"
                          : "Create your first module to start adding videos."}
                      </p>
                      <Link
                        className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold"
                        href={studioHref({ panel: "add-module" })}
                        scroll={false}
                        style={TEAL_BUTTON_STYLE}
                      >
                        <FolderPlus className="size-3.5" />
                        <span>{isBn ? "নতুন মডিউল" : "Create first module"}</span>
                      </Link>
                    </div>
                  ) : (
                    course.modules.map((module, moduleIndex) => {
                      const moduleTitle = localizedText(locale, module.title, module.titleBn);
                      const moduleMinutes = module.lessons.reduce((sum, l) => sum + l.durationMinutes, 0);
                      const matchesModule =
                        !q ||
                        [module.title, module.titleBn].filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
                      const visibleLessons = matchesModule
                        ? module.lessons
                        : module.lessons.filter((lesson) =>
                            [lesson.title, lesson.titleBn, lesson.slug]
                              .filter(Boolean)
                              .some((v) => String(v).toLowerCase().includes(q)),
                          );

                      if (q && !matchesModule && visibleLessons.length === 0) return null;

                      const isModuleActive =
                        module.id === activeModule?.id &&
                        (activePanel === "edit-module" ||
                          activePanel === "add-video" ||
                          activePanel === "add-quiz");

                      return (
                        <div
                          className={cn(
                            "overflow-hidden rounded-xl border bg-card transition-colors",
                            isModuleActive
                              ? "border-teal-500 ring-1 ring-teal-500/20"
                              : "border-border",
                          )}
                          key={module.id}
                        >
                          {/* Module Row Header */}
                          <div
                            className={cn(
                              "flex items-start justify-between gap-2 border-b border-border/70 px-3 py-2.5",
                              isModuleActive ? "bg-teal-50/70 dark:bg-teal-950/30" : "bg-secondary/25",
                            )}
                          >
                            <div className="flex min-w-0 items-start gap-2">
                              <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-teal-600 text-[11px] font-bold text-white">
                                {moduleIndex + 1}
                              </span>
                              <div className="min-w-0">
                                <strong className="block truncate text-xs font-semibold text-foreground">
                                  {moduleTitle}
                                </strong>
                                <span className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
                                  <span>
                                    {isBn
                                      ? `${module.lessons.length} পাঠ`
                                      : `${module.lessons.length} item${module.lessons.length === 1 ? "" : "s"}`}
                                  </span>
                                  {moduleMinutes > 0 ? (
                                    <span>· {moduleMinutes} {isBn ? "মি." : "m"}</span>
                                  ) : null}
                                  {!module.isPublished ? (
                                    <span className="rounded bg-secondary px-1 py-0.2 text-[9.5px] font-semibold uppercase">
                                      {isBn ? "লুকানো" : "Hidden"}
                                    </span>
                                  ) : null}
                                </span>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <Link
                                aria-label={isBn ? "মডিউলে ভিডিও যোগ করুন" : `Add video to ${moduleTitle}`}
                                className={cn(
                                  "inline-flex h-6 items-center gap-0.5 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors",
                                  activePanel === "add-video" && activeModule?.id === module.id
                                    ? "border-teal-600 bg-teal-600 text-white"
                                    : "border-teal-200 bg-teal-50/80 text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200",
                                )}
                                href={studioHref({
                                  moduleId: module.id,
                                  panel: "add-video",
                                })}
                                scroll={false}
                                style={
                                  activePanel === "add-video" && activeModule?.id === module.id
                                    ? TEAL_BUTTON_STYLE
                                    : undefined
                                }
                                title={isBn ? "ভিডিও যোগ করুন" : "Add video"}
                              >
                                <Plus className="size-3" />
                                <span>{isBn ? "ভিডিও" : "Video"}</span>
                              </Link>
                              <Link
                                aria-label={
                                  isBn
                                    ? `${moduleTitle}-এ MCQ অ্যাসাইনমেন্ট যোগ করুন`
                                    : `Add MCQ assignment to ${moduleTitle}`
                                }
                                className={cn(
                                  "inline-flex h-6 items-center gap-0.5 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors",
                                  activePanel === "add-quiz" && activeModule?.id === module.id
                                    ? "border-violet-600 bg-violet-600 text-white"
                                    : "border-violet-200 bg-violet-50/80 text-violet-800 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-200",
                                )}
                                href={studioHref({
                                  moduleId: module.id,
                                  panel: "add-quiz",
                                })}
                                scroll={false}
                                style={
                                  activePanel === "add-quiz" && activeModule?.id === module.id
                                    ? {
                                        color: "#ffffff",
                                        backgroundColor: "#6d28d9",
                                        borderColor: "#6d28d9",
                                      }
                                    : undefined
                                }
                                title={isBn ? "MCQ অ্যাসাইনমেন্ট যোগ করুন" : "Add MCQ assignment"}
                              >
                                <Plus className="size-3" />
                                <span>MCQ</span>
                              </Link>
                              <Link
                                aria-label={isBn ? "মডিউল সম্পাদনা করুন" : `Edit ${moduleTitle}`}
                                className={cn(
                                  "inline-flex size-6 items-center justify-center rounded-md border transition-colors",
                                  activePanel === "edit-module" && activeModule?.id === module.id
                                    ? "border-teal-600 bg-teal-600 text-white"
                                    : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground",
                                )}
                                href={studioHref({
                                  moduleId: module.id,
                                  panel: "edit-module",
                                })}
                                scroll={false}
                                style={
                                  activePanel === "edit-module" && activeModule?.id === module.id
                                    ? TEAL_BUTTON_STYLE
                                    : undefined
                                }
                                title={isBn ? "মডিউল সেটিংস" : "Edit module"}
                              >
                                <Pencil className="size-3" />
                              </Link>
                            </div>
                          </div>

                          {/* Clickable Lessons List */}
                          {visibleLessons.length > 0 ? (
                            <div className="divide-y divide-border/50">
                              {visibleLessons.map((lesson) => {
                                const isLessonSelected =
                                  activePanel === "lesson" && activeLesson?.id === lesson.id;
                                const sourceLabel = detectVideoSourceLabel(lesson.videoUrl);
                                const displaySource = localizedVideoSource(sourceLabel, isBn);
                                const lessonTitle = localizedText(locale, lesson.title, lesson.titleBn);
                                return (
                                  <Link
                                    className={cn(
                                      "flex items-center justify-between gap-2 border-l-2 px-3 py-2.5 text-xs transition-colors",
                                      isLessonSelected
                                        ? "border-l-teal-600 bg-teal-50/75 text-foreground dark:bg-teal-950/35"
                                        : "border-l-transparent hover:bg-secondary/40",
                                    )}
                                    href={studioHref({
                                      moduleId: module.id,
                                      lessonId: lesson.id,
                                      panel: "lesson",
                                      tab: activePanel === "lesson" ? activeTab : "video",
                                    })}
                                    key={lesson.id}
                                    scroll={false}
                                  >
                                    <div className="flex min-w-0 items-center gap-2">
                                      <PlayCircle
                                        className={cn(
                                          "size-3.5 shrink-0",
                                          isLessonSelected
                                            ? "text-teal-700 dark:text-teal-300"
                                            : "text-muted-foreground",
                                        )}
                                      />
                                      <span
                                        className={cn(
                                          "truncate",
                                          isLessonSelected
                                            ? "font-semibold text-foreground"
                                            : "font-medium text-foreground/90",
                                        )}
                                      >
                                        {lessonTitle}
                                      </span>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1.5">
                                      {lesson.isPreview ? (
                                        <span
                                          className="inline-flex items-center gap-0.5 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                                          title={isBn ? "ফ্রি প্রিভিউ চালু" : "Free preview enabled"}
                                        >
                                          <Eye className="size-2.5" />
                                          <span>{isBn ? "প্রিভিউ" : "Preview"}</span>
                                        </span>
                                      ) : null}
                                      <Badge
                                        className="px-1.5 py-0 text-[10px]"
                                        variant={
                                          sourceLabel === "Local video"
                                            ? "success"
                                            : sourceLabel === "YouTube"
                                              ? "info"
                                              : "secondary"
                                        }
                                      >
                                        {displaySource ?? lessonTypeLabel(lesson.type, isBn)}
                                      </Badge>
                                      {lesson.durationMinutes > 0 ? (
                                        <span className="text-[10.5px] tabular-nums text-muted-foreground">
                                          {lesson.durationMinutes}{isBn ? "মি." : "m"}
                                        </span>
                                      ) : null}
                                    </div>
                                  </Link>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="px-3 py-3 text-center">
                              <p className="text-[11px] text-muted-foreground">
                                {isBn ? "এই মডিউলে এখনো কোনো ভিডিও নেই।" : "No videos in this module yet."}
                              </p>
                              <Link
                                className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-300"
                                href={studioHref({
                                  moduleId: module.id,
                                  panel: "add-video",
                                })}
                                scroll={false}
                              >
                                <Plus className="size-3" />
                                <span>{isBn ? "প্রথম ভিডিও যোগ করুন" : "Add first video"}</span>
                              </Link>
                            </div>
                          )}

                          {/* Module Completion MCQ Assignments */}
                          <div className="border-t border-border/60 bg-violet-50/30 dark:bg-violet-950/15">
                            {module.quizzes.length > 0 ? (
                              <div className="divide-y divide-violet-200/50 dark:divide-violet-900/40">
                                {module.quizzes.map((quiz) => {
                                  const isQuizSelected =
                                    activePanel === "quiz" && activeQuiz?.id === quiz.id;
                                  return (
                                    <Link
                                      className={cn(
                                        "flex items-center justify-between gap-2 border-l-2 px-3 py-2 text-xs transition-colors",
                                        isQuizSelected
                                          ? "border-l-violet-600 bg-violet-100/80 text-foreground dark:bg-violet-950/50"
                                          : "border-l-transparent hover:bg-violet-100/45 dark:hover:bg-violet-950/30",
                                      )}
                                      href={studioHref({
                                        moduleId: module.id,
                                        quizId: quiz.id,
                                        panel: "quiz",
                                      })}
                                      key={quiz.id}
                                      scroll={false}
                                    >
                                      <div className="flex min-w-0 items-center gap-2">
                                        <HelpCircle className="size-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
                                        <span
                                          className={cn(
                                            "truncate",
                                            isQuizSelected
                                              ? "font-semibold text-foreground"
                                              : "font-medium text-foreground/90",
                                          )}
                                        >
                                          {quiz.title}
                                        </span>
                                      </div>
                                      <div className="flex shrink-0 items-center gap-1">
                                        <span className="rounded bg-violet-600/10 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-violet-800 dark:bg-violet-400/20 dark:text-violet-200">
                                          {quiz.questions.length} {isBn ? "প্রশ্ন" : "Qs"}
                                        </span>
                                        <Badge
                                          className="px-1.5 py-0 text-[9.5px]"
                                          variant={quiz.status === "PUBLISHED" ? "success" : "warning"}
                                        >
                                          {quiz.status === "PUBLISHED"
                                            ? isBn
                                              ? "প্রকাশিত"
                                              : "Live"
                                            : isBn
                                              ? "খসড়া"
                                              : "Draft"}
                                        </Badge>
                                      </div>
                                    </Link>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="px-3 py-2">
                                <Link
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-700 hover:underline dark:text-violet-300"
                                  href={studioHref({
                                    moduleId: module.id,
                                    panel: "add-quiz",
                                  })}
                                  scroll={false}
                                >
                                  <HelpCircle className="size-3" />
                                  <span>
                                    {isBn
                                      ? "মডিউল শেষে MCQ অ্যাসাইনমেন্ট যোগ করুন"
                                      : "Add module completion MCQ"}
                                  </span>
                                </Link>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </Card>
            </aside>

            {/* PART 2 (RIGHT): Video Upload / Add / Edit Studio */}
            <main className="min-w-0 lg:col-span-8">
              {/* PANEL A: Create New Module */}
              {activePanel === "add-module" ? (
                <SectionCard
                  title={isBn ? "নতুন মডিউল তৈরি করুন" : "Create new module"}
                  description={
                    isBn
                      ? `${courseDisplayTitle} কোর্সে একটি নতুন মডিউল যোগ করুন। তৈরি হওয়ার পরপরই আপনি ভিডিও যুক্ত করতে পারবেন।`
                      : `Add a new module to ${courseDisplayTitle}. After saving, you can immediately upload or link videos inside it.`
                  }
                >
                  <form
                    action="/api/admin/learning/modules"
                    className="panel-form space-y-5"
                    key={`create-module-${locale}-${course.id}`}
                    method="post"
                  >
                    <input name="courseId" type="hidden" value={course.id} />
                    <input
                      name="returnTo"
                      type="hidden"
                      value={studioHref({ panel: "add-video" })}
                    />
                    <div className="panel-form-grid">
                      {isBn ? (
                        <label>
                          মডিউলের শিরোনাম *
                          <input
                            maxLength={160}
                            name="titleBn"
                            placeholder="যেমন: সপ্তাহ ১: মৌলিক ধারণা"
                            required
                          />
                        </label>
                      ) : (
                        <label>
                          Module title *
                          <input
                            maxLength={160}
                            name="title"
                            placeholder="e.g., Week 1: Foundations"
                            required
                          />
                        </label>
                      )}
                      <label>
                        {isBn ? "ক্রম (Position)" : "Position"}
                        <input
                          defaultValue={nextModulePosition}
                          max="1000"
                          min="1"
                          name="position"
                          type="number"
                        />
                      </label>
                      {isBn ? (
                        <label className="form-span-2">
                          সংক্ষিপ্ত বিবরণ
                          <textarea
                            maxLength={1000}
                            name="descriptionBn"
                            placeholder="এই মডিউলে শিক্ষার্থীরা কী শিখবেন তা সংক্ষেপে লিখুন"
                            rows={3}
                          />
                        </label>
                      ) : (
                        <label className="form-span-2">
                          Description
                          <textarea
                            maxLength={1000}
                            name="description"
                            placeholder="Briefly explain what this module covers"
                            rows={3}
                          />
                        </label>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
                      {course.modules.length > 0 ? (
                        <Link
                          className="ui-button ui-button-secondary"
                          href={studioHref({
                            moduleId: activeModule?.id,
                            lessonId: activeLesson?.id,
                            panel: activeLesson ? "lesson" : "add-video",
                          })}
                          scroll={false}
                        >
                          {isBn ? "বাতিল" : "Cancel"}
                        </Link>
                      ) : null}
                      <button
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border px-5 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                        style={TEAL_BUTTON_STYLE}
                        type="submit"
                      >
                        <FolderPlus className="size-4" />
                        <span>{isBn ? "মডিউল তৈরি করুন" : "Create module"}</span>
                      </button>
                    </div>
                  </form>
                </SectionCard>
              ) : null}

              {/* PANEL B: Edit Module Settings */}
              {activePanel === "edit-module" && activeModule ? (
                <SectionCard
                  action={
                    <Link
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                      href={studioHref({ moduleId: activeModule.id, panel: "add-video" })}
                      scroll={false}
                      style={TEAL_BUTTON_STYLE}
                    >
                      <Video className="size-3.5" />
                      <span>{isBn ? "এই মডিউলে ভিডিও যোগ করুন" : "Add video to this module"}</span>
                    </Link>
                  }
                  title={isBn ? "মডিউল সেটিংস সম্পাদনা" : "Edit module settings"}
                  description={
                    isBn
                      ? `${localizedText(locale, activeModule.title, activeModule.titleBn)} — শিরোনাম, ক্রম ও দৃশ্যমানতা পরিবর্তন করুন।`
                      : `Update title, order position, description, and visibility for ${localizedText(locale, activeModule.title, activeModule.titleBn)}.`
                  }
                >
                  <form
                    action={`/api/admin/learning/modules/${activeModule.id}`}
                    className="panel-form space-y-5"
                    key={`edit-module-${locale}-${activeModule.id}`}
                    method="post"
                  >
                    <input name="courseId" type="hidden" value={course.id} />
                    <input
                      name="returnTo"
                      type="hidden"
                      value={studioHref({ moduleId: activeModule.id, panel: "edit-module" })}
                    />
                    <div className="panel-form-grid">
                      {isBn ? (
                        <label className="form-span-2">
                          মডিউলের শিরোনাম *
                          <input
                            defaultValue={activeModule.titleBn ?? ""}
                            maxLength={160}
                            name="titleBn"
                            required
                          />
                        </label>
                      ) : (
                        <label className="form-span-2">
                          Module title *
                          <input
                            defaultValue={activeModule.title}
                            maxLength={160}
                            name="title"
                            required
                          />
                        </label>
                      )}
                      <label>
                        {isBn ? "ক্রম (Position)" : "Position"}
                        <input
                          defaultValue={activeModule.position}
                          max="1000"
                          min="1"
                          name="position"
                          type="number"
                        />
                      </label>
                      <label>
                        {isBn ? "দৃশ্যমানতা" : "Visibility"}
                        <select defaultValue={activeModule.isPublished ? "true" : "false"} name="isPublished">
                          <option value="true">{isBn ? "প্রকাশিত" : "Published"}</option>
                          <option value="false">{isBn ? "লুকানো" : "Hidden"}</option>
                        </select>
                      </label>
                      {isBn ? (
                        <label className="form-span-2">
                          বিবরণ
                          <textarea
                            defaultValue={activeModule.descriptionBn ?? ""}
                            maxLength={1000}
                            name="descriptionBn"
                            rows={3}
                          />
                        </label>
                      ) : (
                        <label className="form-span-2">
                          Description
                          <textarea
                            defaultValue={activeModule.description ?? ""}
                            maxLength={1000}
                            name="description"
                            rows={3}
                          />
                        </label>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
                      <button
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border px-5 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                        style={TEAL_BUTTON_STYLE}
                        type="submit"
                      >
                        <Save className="size-4" />
                        <span>{isBn ? "মডিউল সংরক্ষণ করুন" : "Save module"}</span>
                      </button>
                    </div>
                  </form>
                </SectionCard>
              ) : null}

              {/* PANEL C: Add / Upload New Video Lesson */}
              {activePanel === "add-video" && targetModuleForAddVideo ? (
                <SectionCard
                  action={
                    <Badge variant="info">
                      {isBn
                        ? `মডিউল ${targetModuleNumber}`
                        : `Module ${targetModuleNumber}`}
                    </Badge>
                  }
                  title={isBn ? "নতুন ভিডিও / পাঠ যোগ করুন" : "Add video lesson"}
                  description={
                    isBn
                      ? "লোকাল MP4/WebM ভিডিও আপলোড করুন অথবা ইউটিউব লিংক দিন — আমাদের নিজস্ব প্লেয়ারে চলবে।"
                      : "Upload a local MP4/WebM video or paste a YouTube link. YouTube links play inside our branded player without YouTube chrome or suggestions."
                  }
                >
                  <form
                    action="/api/admin/learning/lessons"
                    className="panel-form space-y-5"
                    encType="multipart/form-data"
                    key={`add-video-${locale}-${targetModuleForAddVideo.id}`}
                    method="post"
                  >
                    <input name="courseId" type="hidden" value={course.id} />
                    <input
                      name="returnTo"
                      type="hidden"
                      value={studioHref({
                        moduleId: targetModuleForAddVideo.id,
                        panel: "add-video",
                      })}
                    />

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="form-field sm:col-span-2">
                        <span>{isBn ? "লক্ষ্য মডিউল *" : "Target module *"}</span>
                        <select defaultValue={targetModuleForAddVideo.id} name="moduleId" required>
                          {course.modules.map((item, itemIndex) => (
                            <option key={item.id} value={item.id}>
                              {itemIndex + 1}. {localizedText(locale, item.title, item.titleBn)}
                            </option>
                          ))}
                        </select>
                      </label>

                      {isBn ? (
                        <label className="form-field sm:col-span-2">
                          <span>ভিডিও পাঠের শিরোনাম *</span>
                          <input
                            maxLength={180}
                            name="titleBn"
                            placeholder="যেমন: পর্ব ১: প্রতিদিনের পুষ্টি পরিচিতি"
                            required
                          />
                        </label>
                      ) : (
                        <label className="form-field sm:col-span-2">
                          <span>Video lesson title *</span>
                          <input
                            maxLength={180}
                            name="title"
                            placeholder="e.g., Part 1: Understanding Daily Nutrition"
                            required
                          />
                        </label>
                      )}

                      <label className="form-field">
                        <span>{isBn ? "পাঠের ধরন" : "Lesson type"}</span>
                        <select defaultValue="VIDEO" name="type">
                          {lessonTypes.map((type) => (
                            <option key={type} value={type}>
                              {lessonTypeLabel(type, isBn)}
                            </option>
                          ))}
                        </select>
                      </label>

                      <div className="grid grid-cols-2 gap-3">
                        <label className="form-field">
                          <span>{isBn ? "সময় (মিনিট)" : "Duration (min)"}</span>
                          <input defaultValue="10" max="10000" min="0" name="durationMinutes" type="number" />
                        </label>
                        <label className="form-field">
                          <span>{isBn ? "ক্রম" : "Order"}</span>
                          <input
                            defaultValue={nextLessonPosition}
                            max="1000"
                            min="1"
                            name="position"
                            type="number"
                          />
                        </label>
                      </div>
                    </div>

                    <LessonVideoSourceField locale={locale} showLivePreview />

                    {isBn ? (
                      <label className="form-field">
                        <span>সংক্ষিপ্ত নোট / সারসংক্ষেপ (ঐচ্ছিক)</span>
                        <textarea
                          maxLength={1000}
                          name="summaryBn"
                          placeholder="শিক্ষার্থীরা এই ভিডিওতে কী শিখবেন"
                          rows={2}
                        />
                      </label>
                    ) : (
                      <label className="form-field">
                        <span>Short summary / notes (optional)</span>
                        <textarea
                          maxLength={1000}
                          name="summary"
                          placeholder="Brief summary shown under the video player"
                          rows={2}
                        />
                      </label>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                      <label className="form-check text-xs">
                        <input name="isPreview" type="checkbox" value="true" />
                        <span>
                          {isBn
                            ? "ভর্তির আগে ফ্রি প্রিভিউ অনুমোদন করুন"
                            : "Allow free preview before enrollment"}
                        </span>
                      </label>
                      <button
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border px-5 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                        style={TEAL_BUTTON_STYLE}
                        type="submit"
                      >
                        <Video className="size-4" />
                        <span>{isBn ? "মডিউলে ভিডিও যোগ করুন" : "Add video to module"}</span>
                      </button>
                    </div>
                  </form>
                </SectionCard>
              ) : null}

              {/* PANEL D: Edit Existing Video / Lesson */}
              {activePanel === "lesson" && activeLesson && activeLessonModule ? (() => {
                const sourceLabel = detectVideoSourceLabel(activeLesson.videoUrl);
                const displaySource = localizedVideoSource(sourceLabel, isBn);
                const activeLessonTitle = localizedText(locale, activeLesson.title, activeLesson.titleBn);
                const activeModuleTitle = localizedText(
                  locale,
                  activeLessonModule.title,
                  activeLessonModule.titleBn,
                );
                const contentReady = Boolean(
                  activeLesson.content ||
                    activeLesson.contentBn ||
                    activeLesson.videoUrl ||
                    activeLesson.documentUrl ||
                    activeLesson.resources.length > 0,
                );

                return (
                  <Card className="overflow-hidden border-border bg-card shadow-2xs">
                    {/* Right Editor Header */}
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border bg-secondary/20 px-5 py-4">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-muted-foreground">
                          <span>
                            {isBn
                              ? `মডিউল ${activeLessonModuleNumber}: ${activeModuleTitle}`
                              : `Module ${activeLessonModuleNumber}: ${activeModuleTitle}`}
                          </span>
                          <span>→</span>
                          <span>{lessonTypeLabel(activeLesson.type, isBn)}</span>
                        </div>
                        <h2 className="truncate text-lg font-semibold text-foreground">
                          {activeLessonTitle}
                        </h2>
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {displaySource ? (
                            <StatusBadge tone={sourceLabel === "Local video" ? "success" : "info"}>
                              {displaySource}
                            </StatusBadge>
                          ) : null}
                          <StatusBadge tone={contentReady ? "success" : "warning"}>
                            {contentReady
                              ? isBn ? "কনটেন্ট প্রস্তুত" : "CONTENT READY"
                              : isBn ? "কনটেন্ট প্রয়োজন" : "NEEDS CONTENT"}
                          </StatusBadge>
                          <StatusBadge tone={activeLesson.isPublished ? "success" : "neutral"}>
                            {activeLesson.isPublished
                              ? isBn ? "প্রকাশিত" : "PUBLISHED"
                              : isBn ? "লুকানো" : "HIDDEN"}
                          </StatusBadge>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <form
                          action={`/api/admin/learning/lessons/${activeLesson.id}`}
                          key={`toggle-preview-${activeLesson.id}-${activeLesson.isPreview}`}
                          method="post"
                        >
                          <input name="intent" type="hidden" value="toggle-preview" />
                          <input name="courseId" type="hidden" value={course.id} />
                          <input name="moduleId" type="hidden" value={activeLessonModule.id} />
                          <input
                            name="isPreview"
                            type="hidden"
                            value={activeLesson.isPreview ? "false" : "true"}
                          />
                          <input
                            name="returnTo"
                            type="hidden"
                            value={studioHref({
                              moduleId: activeLessonModule.id,
                              lessonId: activeLesson.id,
                              panel: "lesson",
                              tab: activeTab,
                            })}
                          />
                          <button
                            className={cn(
                              "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors",
                              activeLesson.isPreview
                                ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                                : "border-border bg-card text-foreground hover:bg-secondary",
                            )}
                            type="submit"
                          >
                            <Eye className="size-3.5" />
                            <span>
                              {activeLesson.isPreview
                                ? isBn ? "ফ্রি প্রিভিউ চালু ✓" : "Free preview active ✓"
                                : isBn ? "ফ্রি প্রিভিউ করুন" : "Set as free preview"}
                            </span>
                          </button>
                        </form>

                        <Link
                          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                          href={studioHref({
                            moduleId: activeLessonModule.id,
                            panel: "add-video",
                          })}
                          scroll={false}
                          style={TEAL_BUTTON_STYLE}
                        >
                          <Plus className="size-3.5" />
                          <span>{isBn ? "নতুন ভিডিও" : "Add video"}</span>
                        </Link>
                      </div>
                    </div>

                    {/* 3-Tab Strip */}
                    <div
                      className="flex flex-wrap items-center gap-1 border-b border-border bg-card px-5 pt-2.5"
                      role="tablist"
                    >
                      <Link
                        aria-selected={activeTab === "video"}
                        className={cn(
                          "inline-flex items-center gap-1.5 border-b-2 px-3 pb-2.5 pt-1 text-xs font-semibold transition-colors",
                          activeTab === "video"
                            ? "border-teal-600 text-teal-700 dark:text-teal-300"
                            : "border-transparent text-muted-foreground hover:text-foreground",
                        )}
                        href={studioHref({
                          moduleId: activeLessonModule.id,
                          lessonId: activeLesson.id,
                          panel: "lesson",
                          tab: "video",
                        })}
                        role="tab"
                        scroll={false}
                      >
                        <Video className="size-3.5" />
                        <span>{isBn ? "পাঠের কনটেন্ট" : "Lesson content"}</span>
                      </Link>
                      <Link
                        aria-selected={activeTab === "settings"}
                        className={cn(
                          "inline-flex items-center gap-1.5 border-b-2 px-3 pb-2.5 pt-1 text-xs font-semibold transition-colors",
                          activeTab === "settings"
                            ? "border-teal-600 text-teal-700 dark:text-teal-300"
                            : "border-transparent text-muted-foreground hover:text-foreground",
                        )}
                        href={studioHref({
                          moduleId: activeLessonModule.id,
                          lessonId: activeLesson.id,
                          panel: "lesson",
                          tab: "settings",
                        })}
                        role="tab"
                        scroll={false}
                      >
                        <SlidersHorizontal className="size-3.5" />
                        <span>{isBn ? "পাঠের সেটিংস" : "Lesson settings"}</span>
                      </Link>
                      <Link
                        aria-selected={activeTab === "resources"}
                        className={cn(
                          "inline-flex items-center gap-1.5 border-b-2 px-3 pb-2.5 pt-1 text-xs font-semibold transition-colors",
                          activeTab === "resources"
                            ? "border-teal-600 text-teal-700 dark:text-teal-300"
                            : "border-transparent text-muted-foreground hover:text-foreground",
                        )}
                        href={studioHref({
                          moduleId: activeLessonModule.id,
                          lessonId: activeLesson.id,
                          panel: "lesson",
                          tab: "resources",
                        })}
                        role="tab"
                        scroll={false}
                      >
                        <FileText className="size-3.5" />
                        <span>
                          {isBn
                            ? `PDF ও রিসোর্স (${activeLesson.resources.length})`
                            : `PDF & resources (${activeLesson.resources.length})`}
                        </span>
                      </Link>
                    </div>

                    {/* Tab Body */}
                    <div className="p-5">
                      {/* TAB 1: Video & Content Editor */}
                      {activeTab === "video" ? (
                        <form
                          action={`/api/admin/learning/lessons/${activeLesson.id}`}
                          className="panel-form space-y-5"
                          encType="multipart/form-data"
                          key={`lesson-content-${locale}-${activeLesson.id}`}
                          method="post"
                        >
                          <input name="intent" type="hidden" value="content" />
                          <input name="courseId" type="hidden" value={course.id} />
                          <input name="moduleId" type="hidden" value={activeLessonModule.id} />
                          <input
                            name="returnTo"
                            type="hidden"
                            value={studioHref({
                              moduleId: activeLessonModule.id,
                              lessonId: activeLesson.id,
                              panel: "lesson",
                              tab: "video",
                            })}
                          />

                          <LessonVideoSourceField
                            allowRemove
                            initialUrl={activeLesson.videoUrl}
                            lessonTitle={activeLessonTitle}
                            locale={locale}
                            showLivePreview
                          />

                          <div className="panel-form-grid">
                            {isBn ? (
                              <>
                                <label className="form-span-2">
                                  সারসংক্ষেপ
                                  <textarea
                                    defaultValue={activeLesson.summaryBn ?? ""}
                                    maxLength={1000}
                                    name="summaryBn"
                                    rows={2}
                                  />
                                </label>
                                <label className="form-span-2">
                                  পাঠের বিষয়বস্তু
                                  <textarea
                                    defaultValue={activeLesson.contentBn ?? ""}
                                    maxLength={20000}
                                    name="contentBn"
                                    rows={6}
                                  />
                                </label>
                              </>
                            ) : (
                              <>
                                <label className="form-span-2">
                                  Summary
                                  <textarea
                                    defaultValue={activeLesson.summary ?? ""}
                                    maxLength={1000}
                                    name="summary"
                                    rows={2}
                                  />
                                </label>
                                <label className="form-span-2">
                                  Content
                                  <textarea
                                    defaultValue={activeLesson.content ?? ""}
                                    maxLength={20000}
                                    name="content" rows={6}
                                  />
                                </label>
                              </>
                            )}
                            <label className="form-span-2">
                              {isBn ? "ডকুমেন্ট লিংক (ঐচ্ছিক)" : "Document URL (optional)"}
                              <input
                                defaultValue={activeLesson.documentUrl ?? ""}
                                maxLength={1000}
                                name="documentUrl"
                                placeholder="https://..."
                                type="url"
                              />
                            </label>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
                            <button
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl border px-5 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                              style={TEAL_BUTTON_STYLE}
                              type="submit"
                            >
                              <Save className="size-4" />
                              <span>{isBn ? "ভিডিও ও কনটেন্ট সংরক্ষণ করুন" : "Save video & content"}</span>
                            </button>
                          </div>
                        </form>
                      ) : null}

                      {/* TAB 2: Lesson Metadata Settings */}
                      {activeTab === "settings" ? (
                        <form
                          action={`/api/admin/learning/lessons/${activeLesson.id}`}
                          className="panel-form space-y-5"
                          key={`lesson-settings-${locale}-${activeLesson.id}`}
                          method="post"
                        >
                          <input name="intent" type="hidden" value="metadata" />
                          <input name="courseId" type="hidden" value={course.id} />
                          <input name="moduleId" type="hidden" value={activeLessonModule.id} />
                          <input
                            name="returnTo"
                            type="hidden"
                            value={studioHref({
                              moduleId: activeLessonModule.id,
                              lessonId: activeLesson.id,
                              panel: "lesson",
                              tab: "settings",
                            })}
                          />

                          <div className="panel-form-grid">
                            {isBn ? (
                              <label className="form-span-2">
                                পাঠের শিরোনাম *
                                <input
                                  defaultValue={activeLesson.titleBn ?? ""}
                                  maxLength={180}
                                  name="titleBn"
                                  required
                                />
                              </label>
                            ) : (
                              <label className="form-span-2">
                                Lesson title *
                                <input
                                  defaultValue={activeLesson.title}
                                  maxLength={180}
                                  name="title"
                                  required
                                />
                              </label>
                            )}
                            <label>
                              {isBn ? "ধরন" : "Type"}
                              <select defaultValue={activeLesson.type} name="type">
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
                                defaultValue={activeLesson.durationMinutes}
                                max="10000"
                                min="0"
                                name="durationMinutes"
                                type="number"
                              />
                            </label>
                            <label>
                              {isBn ? "ক্রম" : "Position"}
                              <input
                                defaultValue={activeLesson.position}
                                max="1000"
                                min="1"
                                name="position"
                                type="number"
                              />
                            </label>
                            <label>
                              {isBn ? "দৃশ্যমানতা" : "Visibility"}
                              <select defaultValue={activeLesson.isPublished ? "true" : "false"} name="isPublished">
                                <option value="true">{isBn ? "প্রকাশিত" : "Published"}</option>
                                <option value="false">{isBn ? "লুকানো" : "Hidden"}</option>
                              </select>
                            </label>
                            <label className="form-span-2">
                              {isBn ? "প্রিভিউ এক্সেস" : "Preview access"}
                              <select defaultValue={activeLesson.isPreview ? "true" : "false"} name="isPreview">
                                <option value="false">{isBn ? "শুধু ভর্তি হওয়া শিক্ষার্থী" : "Member only"}</option>
                                <option value="true">{isBn ? "পাবলিক ফ্রি প্রিভিউ" : "Public preview"}</option>
                              </select>
                            </label>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
                            <button
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl border px-5 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                              style={TEAL_BUTTON_STYLE}
                              type="submit"
                            >
                              <Settings2 className="size-4" />
                              <span>{isBn ? "পাঠের সেটিংস সংরক্ষণ করুন" : "Save lesson settings"}</span>
                            </button>
                          </div>
                        </form>
                      ) : null}

                      {/* TAB 3: PDF & Downloadable Resources */}
                      {activeTab === "resources" ? (
                        <div className="space-y-5">
                          <div>
                            <h3 className="text-sm font-semibold text-foreground">
                              {isBn ? "PDF ও ডাউনলোডযোগ্য রিসোর্স" : "PDF & downloadable resources"}
                            </h3>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {isBn
                                ? "এই পাঠের সাথে PDF হ্যান্ডআউট, স্লাইড, ওয়ার্কশিট বা HTTPS লিংক যুক্ত করুন।"
                                : "Upload PDF handouts, worksheets, slides, or attach HTTPS links to this lesson. Stored privately for enrolled learners."}
                            </p>
                          </div>

                          <form
                            action="/api/admin/learning/resources"
                            className="panel-form space-y-4 rounded-xl border border-border bg-secondary/20 p-4"
                            encType="multipart/form-data"
                            key={`resource-form-${locale}-${activeLesson.id}`}
                            method="post"
                          >
                            <input name="courseId" type="hidden" value={course.id} />
                            <input name="lessonId" type="hidden" value={activeLesson.id} />
                            <input
                              name="returnTo"
                              type="hidden"
                              value={studioHref({
                                moduleId: activeLessonModule.id,
                                lessonId: activeLesson.id,
                                panel: "lesson",
                                tab: "resources",
                              })}
                            />
                            <div className="panel-form-grid">
                              <label className="form-span-2">
                                {isBn ? "রিসোর্সের শিরোনাম *" : "Resource title *"}
                                <input
                                  maxLength={180}
                                  name="title"
                                  placeholder={isBn ? "যেমন: সপ্তাহ ১ পুষ্টি গাইড (PDF)" : "e.g., Week 1 Nutrition Plan (PDF)"}
                                  required
                                />
                              </label>
                              <label>
                                {isBn ? "PDF / ফাইল আপলোড (সর্বোচ্চ ১০ MB)" : "Upload PDF / file (max 10 MB)"}
                                <input accept={COURSE_RESOURCE_ACCEPT_ATTR} name="resourceFile" type="file" />
                                <small>
                                  {isBn
                                    ? "PDF, DOCX, XLSX, PPTX, ZIP, PNG, JPG, WEBP, TXT, CSV"
                                    : "Max 10 MB · PDF, DOCX, XLSX, PPTX, ZIP, PNG, JPG, WEBP, TXT, CSV"}
                                </small>
                              </label>
                              <label>
                                {isBn ? "বাহ্যিক HTTPS লিংক (ঐচ্ছিক)" : "External HTTPS link (optional)"}
                                <input
                                  maxLength={1000}
                                  name="resourceUrl"
                                  placeholder={isBn ? "আপলোড করলে খালি রাখুন" : "Leave blank if uploading a file"}
                                  type="url"
                                />
                              </label>
                              <label>
                                {isBn ? "এক্সেস মোড" : "Access mode"}
                                <select defaultValue="true" name="isDownloadable">
                                  <option value="true">{isBn ? "ডাউনলোডযোগ্য ফাইল" : "Downloadable file"}</option>
                                  <option value="false">{isBn ? "ইনলাইন ভিউ (PDF/ছবি)" : "Inline view (PDF/Image)"}</option>
                                </select>
                              </label>
                              <label>
                                {isBn ? "প্রদর্শন ক্রম" : "Display order"}
                                <input
                                  defaultValue={activeLesson.resources.length + 1}
                                  max="1000"
                                  min="0"
                                  name="position"
                                  type="number"
                                />
                              </label>
                            </div>
                            <button
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-4 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                              style={TEAL_BUTTON_STYLE}
                              type="submit"
                            >
                              <Upload className="size-3.5" />
                              <span>{isBn ? "আপলোড / রিসোর্স যোগ করুন" : "Upload / Add resource"}</span>
                            </button>
                          </form>

                          <div className="space-y-2.5">
                            {activeLesson.resources.length ? (
                              activeLesson.resources.map((resource) => {
                                const uploaded = isUploadedCourseResourceUrl(resource.url);
                                return (
                                  <div
                                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3"
                                    key={resource.id}
                                  >
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <strong className="truncate text-sm font-semibold text-foreground">
                                          {resource.title}
                                        </strong>
                                        <StatusBadge tone={uploaded ? "success" : "neutral"}>
                                          {resource.fileType ?? "FILE"} ·{" "}
                                          {uploaded ? (isBn ? "আপলোডকৃত" : "UPLOADED") : isBn ? "লিংক" : "LINK"}
                                        </StatusBadge>
                                      </div>
                                      <small className="text-xs text-muted-foreground">
                                        {isBn ? `ক্রম ${resource.position}` : `Order ${resource.position}`} ·{" "}
                                        {resource.isDownloadable
                                          ? isBn ? "ডাউনলোডযোগ্য" : "Downloadable"
                                          : isBn ? "ইনলাইন প্রিভিউ" : "Inline preview"}
                                      </small>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <a
                                        className="ui-button ui-button-secondary"
                                        href={resource.url}
                                        rel="noreferrer"
                                        target="_blank"
                                      >
                                        {isBn ? "খুলুন / ডাউনলোড" : "Open / Download"}
                                      </a>
                                      <form action={`/api/admin/learning/resources/${resource.id}`} method="post">
                                        <input name="intent" type="hidden" value="delete" />
                                        <input name="courseId" type="hidden" value={course.id} />
                                        <input
                                          name="returnTo"
                                          type="hidden"
                                          value={studioHref({
                                            moduleId: activeLessonModule.id,
                                            lessonId: activeLesson.id,
                                            panel: "lesson",
                                            tab: "resources",
                                          })}
                                        />
                                        <button
                                          className="inline-flex h-9 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
                                          type="submit"
                                        >
                                          <Trash2 className="size-3.5" />
                                          <span>{isBn ? "মুছুন" : "Delete"}</span>
                                        </button>
                                      </form>
                                    </div>
                                  </div>
                                );
                              })
                            ) : (
                              <p className="rounded-xl border border-dashed border-border bg-secondary/15 px-4 py-6 text-center text-xs text-muted-foreground">
                                {isBn
                                  ? "এই পাঠের জন্য এখনো কোনো PDF বা রিসোর্স আপলোড করা হয়নি।"
                                  : "No PDF or downloadable resources uploaded for this lesson yet."}
                              </p>
                            )}
                          </div>

                          {courseResources.length > activeLesson.resources.length ? (
                            <p className="text-[11px] text-muted-foreground">
                              {isBn
                                ? `এই পুরো কোর্সে মোট ${courseResources.length} টি রিসোর্স যুক্ত আছে।`
                                : `${courseResources.length} total resources attached across this course.`}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </Card>
                );
              })() : null}

              {/* PANEL E: Create Module MCQ Assignment */}
              {activePanel === "add-quiz" && activeModule ? (
                <SectionCard
                  title={isBn ? "মডিউল MCQ অ্যাসাইনমেন্ট তৈরি করুন" : "Create module MCQ assignment"}
                  description={
                    isBn
                      ? `মডিউল ${targetModuleNumber} (${localizedText(locale, activeModule.title, activeModule.titleBn)}) শেষ করার পর শিক্ষার্থীরা এই বহুনির্বাচনী (MCQ) অ্যাসাইনমেন্টে অংশ নিতে পারবে।`
                      : `Learners can take this multiple-choice assignment after completing Module ${targetModuleNumber}: ${localizedText(locale, activeModule.title, activeModule.titleBn)}.`
                  }
                >
                  <form
                    action="/api/admin/learning/quizzes"
                    className="panel-form space-y-5"
                    method="post"
                  >
                    <input name="courseId" type="hidden" value={course.id} />
                    <input name="moduleId" type="hidden" value={activeModule.id} />
                    <input
                      name="returnTo"
                      type="hidden"
                      value={studioHref({ moduleId: activeModule.id, panel: "add-quiz" })}
                    />

                    <div className="panel-form-grid">
                      <label className="sm:col-span-2">
                        <span>{isBn ? "অ্যাসাইনমেন্টের শিরোনাম *" : "Assignment title *"}</span>
                        <input
                          maxLength={160}
                          name="title"
                          placeholder={
                            isBn
                              ? "যেমন: মডিউল ১ মূল্যায়ন (MCQ)"
                              : `e.g., Module ${targetModuleNumber} Completion Quiz`
                          }
                          required
                        />
                      </label>

                      <label>
                        <span>{isBn ? "পাস নম্বর (%)" : "Passing score (%)"}</span>
                        <input
                          defaultValue="60"
                          max={100}
                          min={0}
                          name="passingScore"
                          type="number"
                        />
                      </label>

                      <label>
                        <span>{isBn ? "সর্বোচ্চ চেষ্টা" : "Max attempts"}</span>
                        <input
                          defaultValue="3"
                          max={20}
                          min={1}
                          name="maxAttempts"
                          type="number"
                        />
                      </label>

                      <label>
                        <span>{isBn ? "সময়সীমা (মিনিট, ঐচ্ছিক)" : "Time limit (minutes, optional)"}</span>
                        <input
                          max={300}
                          min={1}
                          name="timeLimitMinutes"
                          placeholder="15"
                          type="number"
                        />
                      </label>

                      <label>
                        <span>{isBn ? "অবস্থা" : "Status"}</span>
                        <select defaultValue="PUBLISHED" name="status">
                          <option value="PUBLISHED">{isBn ? "প্রকাশিত (শিক্ষার্থীদের জন্য চালু)" : "Published (live for learners)"}</option>
                          <option value="DRAFT">{isBn ? "খসড়া" : "Draft"}</option>
                        </select>
                      </label>

                      <label className="sm:col-span-2">
                        <span>{isBn ? "নির্দেশনা (ঐচ্ছিক)" : "Instructions (optional)"}</span>
                        <textarea
                          maxLength={1000}
                          name="description"
                          placeholder={
                            isBn
                              ? "শিক্ষার্থীদের জন্য অ্যাসাইনমেন্ট নির্দেশনা লিখুন..."
                              : "Short instructions shown before learners start this module assignment..."
                          }
                          rows={2}
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                      <Link
                        className="inline-flex h-10 items-center rounded-xl border border-border bg-secondary/50 px-4 text-xs font-semibold text-foreground hover:bg-secondary"
                        href={studioHref({ moduleId: activeModule.id, panel: "add-video" })}
                        scroll={false}
                      >
                        {isBn ? "বাতিল" : "Cancel"}
                      </Link>
                      <button
                        className="inline-flex h-10 items-center gap-2 rounded-xl border px-5 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95"
                        style={TEAL_BUTTON_STYLE}
                        type="submit"
                      >
                        <HelpCircle className="size-4" />
                        <span>
                          {isBn ? "অ্যাসাইনমেন্ট তৈরি করুন ও প্রশ্ন যোগ করুন" : "Create assignment & add questions"}
                        </span>
                      </button>
                    </div>
                  </form>
                </SectionCard>
              ) : null}

              {/* PANEL F: Manage Module MCQ Assignment & Dynamic Questions */}
              {activePanel === "quiz" && activeQuiz && activeQuizModule ? (
                <div className="space-y-5">
                  <Card className="overflow-hidden border-border bg-card shadow-2xs">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border bg-violet-50/50 px-5 py-4 dark:bg-violet-950/20">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-md bg-violet-600/15 px-2 py-0.5 text-[11px] font-semibold text-violet-800 dark:bg-violet-400/20 dark:text-violet-200">
                            <HelpCircle className="size-3" />
                            <span>
                              {isBn ? `মডিউল ${activeQuizModuleNumber}` : `Module ${activeQuizModuleNumber}`} MCQ
                            </span>
                          </span>
                          <StatusBadge tone={activeQuiz.status === "PUBLISHED" ? "success" : "warning"}>
                            {activeQuiz.status}
                          </StatusBadge>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {activeQuiz.questions.length} {isBn ? "টি প্রশ্ন" : `question${activeQuiz.questions.length === 1 ? "" : "s"}`} · {activeQuiz._count.attempts} {isBn ? "বার অংশগ্রহণ" : `attempt${activeQuiz._count.attempts === 1 ? "" : "s"}`}
                          </span>
                        </div>
                        <h2 className="text-lg font-bold tracking-tight text-foreground">
                          {activeQuiz.title}
                        </h2>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-secondary"
                          href={`/admin/learning/assessments/${activeQuiz.id}`}
                        >
                          <ExternalLink className="size-3.5" />
                          <span>{isBn ? "পূর্ণ পেজে খুলুন" : "Open full view"}</span>
                        </Link>
                        <form action={`/api/admin/learning/quizzes/${activeQuiz.id}/status`} method="post">
                          <input name="intent" type="hidden" value="delete" />
                          <input
                            name="returnTo"
                            type="hidden"
                            value={studioHref({ moduleId: activeQuizModule.id })}
                          />
                          <button
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
                            type="submit"
                          >
                            <Trash2 className="size-3.5" />
                            <span>{isBn ? "মুছুন" : "Delete assignment"}</span>
                          </button>
                        </form>
                      </div>
                    </div>

                    <form
                      action={`/api/admin/learning/quizzes/${activeQuiz.id}/status`}
                      className="panel-form p-5"
                      method="post"
                    >
                      <input
                        name="returnTo"
                        type="hidden"
                        value={studioHref({
                          moduleId: activeQuizModule.id,
                          quizId: activeQuiz.id,
                          panel: "quiz",
                        })}
                      />
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                        <label className="sm:col-span-2">
                          <span>{isBn ? "শিরোনাম" : "Title"}</span>
                          <input defaultValue={activeQuiz.title} maxLength={160} name="title" required />
                        </label>
                        <label>
                          <span>{isBn ? "পাস (%)" : "Pass (%)"}</span>
                          <input
                            defaultValue={activeQuiz.passingScore}
                            max={100}
                            min={0}
                            name="passingScore"
                            type="number"
                          />
                        </label>
                        <label>
                          <span>{isBn ? "অবস্থা" : "Status"}</span>
                          <select defaultValue={activeQuiz.status} name="status">
                            <option value="DRAFT">{isBn ? "খসড়া" : "DRAFT"}</option>
                            <option value="PUBLISHED">{isBn ? "প্রকাশিত" : "PUBLISHED"}</option>
                            <option value="ARCHIVED">{isBn ? "আর্কাইভ" : "ARCHIVED"}</option>
                          </select>
                        </label>
                      </div>
                      <div className="mt-3 flex justify-end">
                        <button
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-4 text-xs font-semibold"
                          style={TEAL_BUTTON_STYLE}
                          type="submit"
                        >
                          <Save className="size-3.5" />
                          <span>{isBn ? "সেটিংস সংরক্ষণ" : "Save settings"}</span>
                        </button>
                      </div>
                    </form>
                  </Card>

                  {/* Add New Multi-Option Question */}
                  <SectionCard
                    title={isBn ? "নতুন MCQ প্রশ্ন যোগ করুন" : "Add MCQ question"}
                    description={
                      isBn
                        ? "প্রশ্ন লিখুন, ২ থেকে ৮টি অপশন যোগ করুন এবং সঠিক উত্তর নির্বাচন করুন।"
                        : "Write your question, add 2 to 8 answer options, and select which option is the true answer."
                    }
                  >
                    <ModuleMcqBuilder
                      isBn={isBn}
                      quizId={activeQuiz.id}
                      returnTo={studioHref({
                        moduleId: activeQuizModule.id,
                        quizId: activeQuiz.id,
                        panel: "quiz",
                      })}
                    />
                  </SectionCard>

                  {/* Existing Questions List (Inline Edit + Delete + Correct Answer Switcher) */}
                  <SectionCard
                    title={
                      isBn
                        ? `সংরক্ষিত প্রশ্নসমূহ (${activeQuiz.questions.length})`
                        : `Saved questions (${activeQuiz.questions.length})`
                    }
                    description={
                      isBn
                        ? "যেকোনো প্রশ্ন, অপশন বা সঠিক উত্তর পরিবর্তন করতে ‘সম্পাদনা’ বাটনে ক্লিক করুন।"
                        : "Click Edit on any question to change the question text, edit/add/remove options, or switch the correct answer."
                    }
                  >
                    <ModuleMcqQuestionList
                      isBn={isBn}
                      questions={activeQuiz.questions}
                      quizId={activeQuiz.id}
                      returnTo={studioHref({
                        moduleId: activeQuizModule.id,
                        quizId: activeQuiz.id,
                        panel: "quiz",
                      })}
                    />
                  </SectionCard>
                </div>
              ) : null}
            </main>
          </div>
        </>
      )}
    </div>
  );
}
