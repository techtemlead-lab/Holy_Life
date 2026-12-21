"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  HelpCircle,
  Layers,
  ListChecks,
  PanelRightClose,
  PanelRightOpen,
  PlayCircle,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { CertificateEligibilityResult } from "@/lib/learning/certificate";
import { cn } from "@/lib/utils";

export interface ClassroomLessonItem {
  id: string;
  title: string;
  type: string;
  durationMinutes: number;
  isCompleted: boolean;
  isActive: boolean;
}

export interface ClassroomQuizItem {
  id: string;
  title: string;
  questionCount?: number;
  passingScore?: number;
  bestScore?: number | null;
  isPassed?: boolean;
}

export interface ClassroomAssignmentItem {
  id: string;
  title: string;
  isCourseLevel?: boolean;
}

export interface ClassroomModuleItem {
  id: string;
  sequenceNumber: number;
  title: string;
  lessons: ClassroomLessonItem[];
  quizzes: ClassroomQuizItem[];
  assignments: ClassroomAssignmentItem[];
  totalMinutes: number;
  completedLessons: number;
}

export interface ClassroomResourceItem {
  id: string;
  title: string;
  url: string;
  fileType: string | null;
}

export interface CourseClassroomShellProps {
  course: {
    slug: string;
    title: string;
    categoryName: string | null;
    levelLabel: string;
    languageLabel: string;
    shortDescription: string | null;
    description: string | null;
    learningOutcomes: string[];
    certificateEnabled: boolean;
    instructor: {
      name: string;
      title: string | null;
      photoUrl: string | null;
    } | null;
  };
  enrollment: {
    id: string;
    progressPercent: number;
  };
  lesson: {
    id: string;
    title: string;
    type: string;
    summary: string | null;
    content: string | null;
    durationMinutes: number;
    documentUrl: string | null;
    isCompleted: boolean;
    index: number;
    totalLessons: number;
    moduleSequenceNumber: number | null;
    moduleTitle: string | null;
    hasVideo: boolean;
    isLocalVideo: boolean;
  };
  previousLesson: { id: string; title: string } | null;
  nextLesson: {
    id: string;
    title: string;
    type: string;
    durationMinutes: number;
    moduleSequenceNumber: number | null;
    moduleTitle: string | null;
  } | null;
  modules: ClassroomModuleItem[];
  courseAssignments: ClassroomAssignmentItem[];
  currentAssignments: ClassroomAssignmentItem[];
  currentModuleQuizzes: ClassroomQuizItem[];
  resources: ClassroomResourceItem[];
  completedLessonsCount: number;
  certificateStatus?: CertificateEligibilityResult | null;
  flashSuccess: string | null;
  flashError: string | null;
  labels: {
    myCourses: string;
    courseContent: string;
    hideCurriculum: string;
    showCurriculum: string;
    complete: string;
    completed: string;
    markComplete: string;
    previous: string;
    next: string;
    courseDashboard: string;
    certificates: string;
    overview: string;
    resources: string;
    assessments: string;
    lessonNotes: string;
    aboutCourse: string;
    whatYouWillLearn: string;
    upNext: string;
    continueNext: string;
    finalLesson: string;
    courseCompleted: string;
    courseOverview: string;
    filterLessons: string;
    noMatches: string;
    noResources: string;
    noAssessments: string;
    playing: string;
    moduleLabel: string;
    lessonLabel: string;
    ofLabel: string;
    videoLabel: string;
    readingLabel: string;
    localStreamHint: string;
    lessonDocument: string;
    courseAssignments: string;
    quizLabel: string;
    assignmentLabel: string;
    modulesStat: string;
    lessonsStat: string;
    completedStat: string;
    levelStat: string;
    languageStat: string;
    instructorLabel: string;
    progressSummaryHint: string;
    downloadLabel: string;
  };
  videoSlot: React.ReactNode;
}

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

const DARK_HEADER_BTN_STYLE = {
  color: "#f4f4f5",
  backgroundColor: "rgba(255, 255, 255, 0.08)",
  borderColor: "rgba(255, 255, 255, 0.16)",
} as const;

const COMPLETED_BUTTON_STYLE = {
  color: "#065f46",
  backgroundColor: "#ecfdf5",
  borderColor: "#6ee7b7",
} as const;

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function lessonTypeText(
  type: string,
  videoLabel: string,
  readingLabel: string,
): string {
  if (type === "VIDEO") return videoLabel;
  if (type === "DOCUMENT") return "Document";
  return readingLabel;
}

export function CourseClassroomShell({
  course,
  enrollment,
  lesson,
  previousLesson,
  nextLesson,
  modules,
  courseAssignments,
  currentAssignments,
  currentModuleQuizzes,
  resources,
  completedLessonsCount,
  certificateStatus,
  flashSuccess,
  flashError,
  labels,
  videoSlot,
}: CourseClassroomShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "resources" | "assessments">("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    const expandAll = modules.length <= 3;
    for (const mod of modules) {
      initial[mod.id] = expandAll || mod.lessons.some((item) => item.isActive);
    }
    return initial;
  });

  const resourceCount = resources.length + (lesson.documentUrl ? 1 : 0);
  const assessmentCount = currentModuleQuizzes.length + currentAssignments.length;
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredModules = useMemo(() => {
    if (!normalizedQuery) return modules;
    return modules
      .map((mod) => ({
        ...mod,
        lessons: mod.lessons.filter(
          (item) =>
            item.title.toLowerCase().includes(normalizedQuery) ||
            mod.title.toLowerCase().includes(normalizedQuery),
        ),
        quizzes: mod.quizzes.filter((q) => q.title.toLowerCase().includes(normalizedQuery)),
        assignments: mod.assignments.filter((a) =>
          a.title.toLowerCase().includes(normalizedQuery),
        ),
      }))
      .filter(
        (mod) => mod.lessons.length > 0 || mod.quizzes.length > 0 || mod.assignments.length > 0,
      );
  }, [modules, normalizedQuery]);

  const toggleModule = (moduleId: string) => {
    setExpandedModules((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));
  };

  const renderCurriculumBody = (closeOnNavigate?: () => void) => (
    <div className="flex h-full min-h-0 flex-col bg-card">
      {/* Sidebar Header */}
      <div className="shrink-0 space-y-3 border-b border-border px-4 py-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              {labels.courseContent}
            </h2>
            <p className="mt-0.5 text-xs font-normal text-muted-foreground tabular-nums">
              {completedLessonsCount} {labels.ofLabel} {lesson.totalLessons} {labels.completedStat.toLowerCase()}
            </p>
          </div>
          {closeOnNavigate ? (
            <button
              aria-label="Close course content"
              className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-secondary/50 text-foreground transition-colors hover:bg-secondary"
              onClick={closeOnNavigate}
              type="button"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>

        <div className="space-y-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-teal-600 transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, enrollment.progressPercent))}%` }}
            />
          </div>
        </div>

        {lesson.totalLessons >= 4 ? (
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              aria-label={labels.filterLessons}
              className="h-8 w-full rounded-lg border border-border bg-background pr-3 pl-8 text-xs font-normal text-foreground placeholder:text-muted-foreground focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={labels.filterLessons}
              type="search"
              value={searchQuery}
            />
          </div>
        ) : null}
      </div>

      {/* Scrollable Modules & Lessons */}
      <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-3">
        {courseAssignments.length > 0 && !normalizedQuery ? (
          <section className="overflow-hidden rounded-xl border border-amber-200/80 bg-amber-50/50 dark:border-amber-900/60 dark:bg-amber-950/20">
            <div className="border-b border-amber-200/70 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-amber-800 dark:border-amber-900/50 dark:text-amber-300">
              {labels.courseAssignments}
            </div>
            <div className="divide-y divide-amber-200/50 dark:divide-amber-900/40">
              {courseAssignments.map((assignment) => (
                <Link
                  className="flex items-start gap-2.5 px-3 py-2.5 text-xs font-medium text-foreground transition-colors hover:bg-amber-100/60 dark:hover:bg-amber-950/40"
                  href={`/courses/${course.slug}/assignments/${assignment.id}`}
                  key={assignment.id}
                  onClick={closeOnNavigate}
                >
                  <ClipboardList className="mt-0.5 size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span className="line-clamp-2 leading-snug">{assignment.title}</span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {filteredModules.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-xs font-normal text-muted-foreground">
            {labels.noMatches}
          </div>
        ) : (
          filteredModules.map((mod) => {
            const isExpanded = Boolean(normalizedQuery) || Boolean(expandedModules[mod.id]);
            const modComplete =
              mod.lessons.length > 0 && mod.completedLessons === mod.lessons.length;

            return (
              <section
                className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs"
                key={mod.id}
              >
                <button
                  aria-expanded={isExpanded}
                  className="flex w-full items-start justify-between gap-2.5 bg-secondary/40 px-3.5 py-3 text-left transition-colors hover:bg-secondary/70"
                  onClick={() => toggleModule(mod.id)}
                  type="button"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex h-5 items-center rounded-md bg-teal-600/10 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                        {labels.moduleLabel} {mod.sequenceNumber}
                      </span>
                      {modComplete ? (
                        <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                      ) : null}
                    </div>
                    <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-foreground">
                      {mod.title}
                    </p>
                    <p className="text-[11px] font-normal text-muted-foreground tabular-nums">
                      {mod.completedLessons}/{mod.lessons.length}
                      {mod.totalMinutes > 0 ? ` · ${mod.totalMinutes}m` : ""}
                    </p>
                  </div>
                  <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground">
                    {isExpanded ? (
                      <ChevronUp className="size-4" />
                    ) : (
                      <ChevronDown className="size-4" />
                    )}
                  </span>
                </button>

                {isExpanded ? (
                  <div className="divide-y divide-border/70 border-t border-border/70">
                    {mod.lessons.map((item) => (
                      <Link
                        className={cn(
                          "group flex items-start gap-2.5 px-3.5 py-3 transition-colors",
                          item.isActive
                            ? "border-l-[3px] border-l-teal-600 bg-teal-50/80 pl-[11px] dark:bg-teal-950/35"
                            : "hover:bg-secondary/45",
                        )}
                        href={`/courses/${course.slug}/learn/${item.id}`}
                        key={item.id}
                        onClick={closeOnNavigate}
                      >
                        <span className="mt-0.5 shrink-0">
                          {item.isCompleted ? (
                            <CheckCircle2 className="size-4 text-emerald-600" />
                          ) : item.type === "VIDEO" ? (
                            <PlayCircle
                              className={cn(
                                "size-4",
                                item.isActive
                                  ? "text-teal-700 dark:text-teal-300"
                                  : "text-teal-600/80 dark:text-teal-400/80",
                              )}
                            />
                          ) : (
                            <BookOpen
                              className={cn(
                                "size-4",
                                item.isActive
                                  ? "text-teal-700 dark:text-teal-300"
                                  : "text-muted-foreground",
                              )}
                            />
                          )}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p
                            className={cn(
                              "line-clamp-2 text-[13px] leading-snug",
                              item.isActive
                                ? "font-semibold text-teal-950 dark:text-teal-100"
                                : "font-medium text-foreground/90 group-hover:text-foreground",
                            )}
                          >
                            {item.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-normal text-muted-foreground">
                            <span>
                              {lessonTypeText(item.type, labels.videoLabel, labels.readingLabel)}
                            </span>
                            {item.durationMinutes > 0 ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <Clock className="size-3" />
                                  {item.durationMinutes}m
                                </span>
                              </>
                            ) : null}
                            {item.isActive ? (
                              <span className="ml-auto inline-flex items-center rounded-full bg-teal-600/15 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800 dark:bg-teal-400/20 dark:text-teal-200">
                                {labels.playing}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </Link>
                    ))}

                    {mod.quizzes.map((quiz) => (
                      <Link
                        className="flex items-start gap-2.5 px-3.5 py-2.5 text-xs transition-colors hover:bg-violet-50/70 dark:hover:bg-violet-950/30"
                        href={`/courses/${course.slug}/quiz/${quiz.id}`}
                        key={quiz.id}
                        onClick={closeOnNavigate}
                      >
                        {quiz.isPassed ? (
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                        ) : (
                          <HelpCircle className="mt-0.5 size-4 shrink-0 text-violet-600 dark:text-violet-400" />
                        )}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="line-clamp-2 font-medium text-foreground">{quiz.title}</p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">
                              {labels.quizLabel}
                            </span>
                            {typeof quiz.questionCount === "number" ? (
                              <span className="text-[10px] font-normal text-muted-foreground tabular-nums">
                                · {quiz.questionCount} Qs
                              </span>
                            ) : null}
                            {quiz.isPassed && typeof quiz.bestScore === "number" ? (
                              <span className="rounded bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 tabular-nums dark:text-emerald-200">
                                Passed {quiz.bestScore}%
                              </span>
                            ) : typeof quiz.bestScore === "number" ? (
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 tabular-nums dark:text-amber-200">
                                Best {quiz.bestScore}%
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </Link>
                    ))}

                    {mod.assignments.map((assignment) => (
                      <Link
                        className="flex items-start gap-2.5 px-3.5 py-2.5 text-xs transition-colors hover:bg-amber-50/70 dark:hover:bg-amber-950/30"
                        href={`/courses/${course.slug}/assignments/${assignment.id}`}
                        key={assignment.id}
                        onClick={closeOnNavigate}
                      >
                        <ClipboardList className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="line-clamp-2 font-medium text-foreground">
                            {assignment.title}
                          </p>
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                            {labels.assignmentLabel}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : null}
              </section>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full bg-background text-foreground">
      {/* Sticky Top Classroom Bar */}
      <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between gap-3 border-b border-zinc-800/90 bg-zinc-950 px-3 text-zinc-100 sm:px-5 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-opacity hover:opacity-90"
            href="/dashboard/learning/courses"
            style={DARK_HEADER_BTN_STYLE}
          >
            <ArrowLeft className="size-3.5" />
            <span className="hidden sm:inline">{labels.myCourses}</span>
          </Link>

          <span className="hidden h-5 w-px bg-zinc-800 sm:inline-block" aria-hidden="true" />

          <Link
            className="flex min-w-0 items-center gap-2 text-zinc-100 transition-opacity hover:opacity-85"
            href={`/courses/${course.slug}`}
            style={{ color: "#f4f4f5" }}
          >
            <span className="line-clamp-1 text-sm font-semibold tracking-tight">
              {course.title}
            </span>
            {course.categoryName ? (
              <span className="hidden shrink-0 rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-zinc-300 md:inline-flex">
                {course.categoryName}
              </span>
            ) : null}
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {/* Compact Progress Pill */}
          <div className="hidden items-center gap-2.5 rounded-full border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 md:flex">
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-teal-400 transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(0, enrollment.progressPercent))}%` }}
              />
            </div>
            <span className="text-[11px] font-medium text-zinc-200 tabular-nums">
              {completedLessonsCount}/{lesson.totalLessons} · {enrollment.progressPercent}%
            </span>
          </div>

          {certificateStatus?.eligible ? (
            <a
              className="hidden h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-opacity hover:opacity-90 sm:inline-flex"
              href={`/api/learning/certificates/${enrollment.id}/download`}
              style={TEAL_BUTTON_STYLE}
            >
              <Award className="size-3.5" />
              <span>Download certificate</span>
            </a>
          ) : null}

          {/* Desktop Theater Mode / Curriculum Toggle */}
          <button
            aria-expanded={sidebarOpen}
            className="hidden h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-opacity hover:opacity-90 lg:inline-flex"
            onClick={() => setSidebarOpen((open) => !open)}
            style={DARK_HEADER_BTN_STYLE}
            type="button"
          >
            {sidebarOpen ? (
              <>
                <PanelRightClose className="size-3.5" />
                <span>{labels.hideCurriculum}</span>
              </>
            ) : (
              <>
                <PanelRightOpen className="size-3.5" />
                <span>{labels.showCurriculum}</span>
              </>
            )}
          </button>

          {/* Mobile Curriculum Drawer Trigger */}
          <button
            aria-expanded={mobileDrawerOpen}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-opacity hover:opacity-90 lg:hidden"
            onClick={() => setMobileDrawerOpen(true)}
            style={DARK_HEADER_BTN_STYLE}
            type="button"
          >
            <ListChecks className="size-3.5" />
            <span>{labels.courseContent}</span>
          </button>
        </div>
      </header>

      {/* Main Split Classroom Grid */}
      <div
        className={cn(
          "grid w-full grid-cols-1",
          sidebarOpen
            ? "lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_390px]"
            : "lg:grid-cols-1",
        )}
      >
        {/* Left: Cinema Stage + Action Bar + Lower Tabs Workspace */}
        <section className="flex min-w-0 flex-col bg-background">
          {/* Full-Bleed Edge-to-Edge Video Stage (or refined header strip for reading lessons) */}
          {lesson.hasVideo ? (
            <div className="relative w-full overflow-hidden border-b border-zinc-800/80 bg-black">
              {videoSlot}
            </div>
          ) : (
            <div className="w-full border-b border-border bg-gradient-to-r from-teal-950 via-teal-900 to-zinc-900 px-4 py-6 text-white sm:px-6 lg:px-8">
              <div className="mx-auto flex w-full max-w-[1260px] items-center gap-3">
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10">
                  <BookOpen className="size-5 text-teal-200" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-200">
                    {lessonTypeText(lesson.type, labels.videoLabel, labels.readingLabel)}
                  </p>
                  <p className="text-sm font-normal text-white/85">
                    {course.title}
                    {lesson.moduleSequenceNumber
                      ? ` · ${labels.moduleLabel} ${lesson.moduleSequenceNumber}`
                      : ""}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Lesson Title & Primary Action Bar */}
          <div className="w-full border-b border-border bg-card px-4 py-4 shadow-2xs sm:px-6 lg:px-8">
            <div className="mx-auto flex w-full max-w-[1260px] flex-col gap-4">
              {flashSuccess ? (
                <div
                  className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-200"
                  role="status"
                >
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                  <span>{flashSuccess}</span>
                </div>
              ) : null}

              {flashError ? (
                <div
                  className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-200"
                  role="alert"
                >
                  <AlertCircle className="size-4 shrink-0 text-rose-600" />
                  <span>{flashError}</span>
                </div>
              ) : null}

              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{lesson.type}</Badge>
                    {lesson.moduleSequenceNumber ? (
                      <span className="text-xs font-medium text-muted-foreground">
                        {labels.moduleLabel} {lesson.moduleSequenceNumber}
                        {lesson.moduleTitle ? ` · ${lesson.moduleTitle}` : ""}
                      </span>
                    ) : null}
                    <span className="text-xs font-normal text-muted-foreground tabular-nums">
                      · {labels.lessonLabel} {lesson.index + 1} {labels.ofLabel}{" "}
                      {lesson.totalLessons}
                    </span>
                    {lesson.durationMinutes > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                        <Clock className="size-3" />
                        {lesson.durationMinutes}m
                      </span>
                    ) : null}
                    {lesson.isCompleted ? (
                      <Badge variant="success">{labels.completed}</Badge>
                    ) : null}
                    {lesson.hasVideo && lesson.isLocalVideo ? (
                      <span className="text-[11px] font-normal text-muted-foreground">
                        · {labels.localStreamHint}
                      </span>
                    ) : null}
                  </div>
                  <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                    {lesson.title}
                  </h1>
                </div>

                {/* Action Controls Cluster */}
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {previousLesson ? (
                    <Link
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
                      href={`/courses/${course.slug}/learn/${previousLesson.id}`}
                    >
                      <ArrowLeft className="size-3.5" />
                      <span>{labels.previous}</span>
                    </Link>
                  ) : null}

                  <form action="/api/learning/progress" method="post">
                    <input name="enrollmentId" type="hidden" value={enrollment.id} />
                    <input name="lessonId" type="hidden" value={lesson.id} />
                    <input name="completed" type="hidden" value="true" />
                    <input
                      name="returnTo"
                      type="hidden"
                      value={`/courses/${course.slug}/learn/${nextLesson?.id ?? lesson.id}`}
                    />
                    <button
                      className="inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95 sm:text-sm"
                      style={lesson.isCompleted ? COMPLETED_BUTTON_STYLE : TEAL_BUTTON_STYLE}
                      type="submit"
                    >
                      <CheckCircle2 className="size-4" />
                      <span>{lesson.isCompleted ? labels.completed : labels.markComplete}</span>
                    </button>
                  </form>

                  {nextLesson ? (
                    <Link
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-secondary/70 px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
                      href={`/courses/${course.slug}/learn/${nextLesson.id}`}
                    >
                      <span>{labels.next}</span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  ) : (
                    <Link
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-secondary/70 px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
                      href="/dashboard/learning/courses"
                    >
                      <span>{labels.courseDashboard}</span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Lower Tabbed Classroom Content + Right Context Rail */}
          <div className="mx-auto w-full max-w-[1260px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
              {/* Tabbed Lesson Details Column */}
              <div className="min-w-0 space-y-5">
                <div
                  aria-label="Lesson sections"
                  className="flex items-center gap-0.5 overflow-x-auto border-b border-border sm:gap-1"
                  role="tablist"
                >
                  <button
                    aria-selected={activeTab === "overview"}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 py-2.5 text-xs font-semibold transition-colors sm:gap-2 sm:px-3.5 sm:text-sm",
                      activeTab === "overview"
                        ? "border-teal-600 text-teal-700 dark:text-teal-300"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                    onClick={() => setActiveTab("overview")}
                    role="tab"
                    type="button"
                  >
                    <BookOpen className="size-3.5" />
                    <span>{labels.overview}</span>
                  </button>

                  <button
                    aria-selected={activeTab === "resources"}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 py-2.5 text-xs font-semibold transition-colors sm:gap-2 sm:px-3.5 sm:text-sm",
                      activeTab === "resources"
                        ? "border-teal-600 text-teal-700 dark:text-teal-300"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                    onClick={() => setActiveTab("resources")}
                    role="tab"
                    type="button"
                  >
                    <FileText className="size-3.5" />
                    <span>{labels.resources}</span>
                    {resourceCount > 0 ? (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 text-[10px] font-semibold tabular-nums text-foreground">
                        {resourceCount}
                      </span>
                    ) : null}
                  </button>

                  <button
                    aria-selected={activeTab === "assessments"}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 py-2.5 text-xs font-semibold transition-colors sm:gap-2 sm:px-3.5 sm:text-sm",
                      activeTab === "assessments"
                        ? "border-teal-600 text-teal-700 dark:text-teal-300"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                    onClick={() => setActiveTab("assessments")}
                    role="tab"
                    type="button"
                  >
                    <ClipboardList className="size-3.5" />
                    <span>{labels.assessments}</span>
                    {assessmentCount > 0 ? (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 text-[10px] font-semibold tabular-nums text-foreground">
                        {assessmentCount}
                      </span>
                    ) : null}
                  </button>
                </div>

                {/* Tab Panel: Overview */}
                {activeTab === "overview" ? (
                  <div className="space-y-5" role="tabpanel">
                    {lesson.summary ? (
                      <div className="rounded-2xl border border-teal-200/70 bg-teal-50/45 p-4 text-sm font-normal leading-relaxed text-foreground/90 dark:border-teal-900/60 dark:bg-teal-950/25">
                        {lesson.summary}
                      </div>
                    ) : null}

                    {lesson.content ? (
                      <article className="space-y-3 rounded-2xl border border-border bg-card p-5 text-sm font-normal leading-relaxed text-foreground shadow-2xs sm:p-6">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          {labels.lessonNotes}
                        </h3>
                        <div className="space-y-3 text-[15px] leading-7 text-foreground/90">
                          {lesson.content
                            .split("\n")
                            .filter((p) => p.trim())
                            .map((paragraph, idx) => (
                              <p key={`${idx}-${paragraph.slice(0, 12)}`}>{paragraph}</p>
                            ))}
                        </div>
                      </article>
                    ) : null}

                    {/* About This Course Card (keeps pure video lessons rich & balanced) */}
                    <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                          <GraduationCap className="size-4 text-teal-600 dark:text-teal-400" />
                          <span>{labels.aboutCourse}</span>
                        </h3>
                        <span className="text-xs font-normal text-muted-foreground">
                          {course.levelLabel} · {course.languageLabel}
                        </span>
                      </div>

                      {course.shortDescription || course.description ? (
                        <p className="text-sm font-normal leading-relaxed text-muted-foreground">
                          {course.shortDescription || course.description}
                        </p>
                      ) : (
                        <p className="text-sm font-normal leading-relaxed text-muted-foreground">
                          {labels.progressSummaryHint}
                        </p>
                      )}

                      {course.learningOutcomes.length > 0 ? (
                        <div className="space-y-2.5 border-t border-border pt-4">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            {labels.whatYouWillLearn}
                          </h4>
                          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            {course.learningOutcomes.map((outcome, idx) => (
                              <li
                                className="flex items-start gap-2 rounded-xl bg-secondary/40 px-3 py-2.5 text-xs font-normal leading-relaxed text-foreground/90"
                                key={`${idx}-${outcome.slice(0, 16)}`}
                              >
                                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                                <span>{outcome}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {/* Compact Curriculum Overview Strip */}
                      <div className="grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-4">
                        <div className="rounded-xl bg-secondary/40 px-3 py-2.5">
                          <span className="block text-[11px] font-normal text-muted-foreground">
                            {labels.modulesStat}
                          </span>
                          <strong className="mt-0.5 block text-base font-semibold text-foreground tabular-nums">
                            {modules.length}
                          </strong>
                        </div>
                        <div className="rounded-xl bg-secondary/40 px-3 py-2.5">
                          <span className="block text-[11px] font-normal text-muted-foreground">
                            {labels.lessonsStat}
                          </span>
                          <strong className="mt-0.5 block text-base font-semibold text-foreground tabular-nums">
                            {lesson.totalLessons}
                          </strong>
                        </div>
                        <div className="rounded-xl bg-secondary/40 px-3 py-2.5">
                          <span className="block text-[11px] font-normal text-muted-foreground">
                            {labels.completedStat}
                          </span>
                          <strong className="mt-0.5 block text-base font-semibold text-teal-700 tabular-nums dark:text-teal-300">
                            {completedLessonsCount}/{lesson.totalLessons}
                          </strong>
                        </div>
                        <div className="rounded-xl bg-secondary/40 px-3 py-2.5">
                          <span className="block text-[11px] font-normal text-muted-foreground">
                            {labels.levelStat}
                          </span>
                          <strong className="mt-0.5 block truncate text-sm font-semibold text-foreground">
                            {course.levelLabel}
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}

                {/* Tab Panel: Resources */}
                {activeTab === "resources" ? (
                  <div className="space-y-3" role="tabpanel">
                    {resourceCount === 0 ? (
                      <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
                        <FileText className="mx-auto size-7 text-muted-foreground/70" />
                        <p className="mt-2 text-sm font-normal text-muted-foreground">
                          {labels.noResources}
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {lesson.documentUrl ? (
                          <a
                            className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-2xs transition-colors hover:border-teal-500/50 hover:bg-secondary/35"
                            href={lesson.documentUrl}
                            rel="noreferrer"
                            target="_blank"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-600/10 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                                <ExternalLink className="size-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-foreground">
                                  {labels.lessonDocument}
                                </p>
                                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                                  LINK
                                </span>
                              </div>
                            </div>
                            <Download className="size-4 shrink-0 text-teal-600" />
                          </a>
                        ) : null}

                        {resources.map((resource) => (
                          <a
                            className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-2xs transition-colors hover:border-teal-500/50 hover:bg-secondary/35"
                            href={resource.url}
                            key={resource.id}
                            rel="noreferrer"
                            target="_blank"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-600/10 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                                <FileText className="size-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-foreground">
                                  {resource.title}
                                </p>
                                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                                  {resource.fileType ?? labels.downloadLabel}
                                </span>
                              </div>
                            </div>
                            <Download className="size-4 shrink-0 text-teal-600" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}

                {/* Tab Panel: Assessments */}
                {activeTab === "assessments" ? (
                  <div className="space-y-3" role="tabpanel">
                    {assessmentCount === 0 ? (
                      <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
                        <ClipboardList className="mx-auto size-7 text-muted-foreground/70" />
                        <p className="mt-2 text-sm font-normal text-muted-foreground">
                          {labels.noAssessments}
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {currentModuleQuizzes.map((quiz) => (
                          <Link
                            className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-2xs transition-colors hover:border-violet-400/60 hover:bg-violet-50/40 dark:hover:bg-violet-950/20"
                            href={`/courses/${course.slug}/quiz/${quiz.id}`}
                            key={quiz.id}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-600/10 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300">
                                <HelpCircle className="size-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-foreground">
                                  {quiz.title}
                                </p>
                                <span className="text-[11px] font-medium uppercase tracking-wide text-violet-700 dark:text-violet-300">
                                  {labels.quizLabel}
                                </span>
                              </div>
                            </div>
                            <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                          </Link>
                        ))}

                        {currentAssignments.map((assignment) => (
                          <Link
                            className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-2xs transition-colors hover:border-amber-400/60 hover:bg-amber-50/40 dark:hover:bg-amber-950/20"
                            href={`/courses/${course.slug}/assignments/${assignment.id}`}
                            key={assignment.id}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-600/10 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300">
                                <ClipboardList className="size-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-foreground">
                                  {assignment.title}
                                </p>
                                <span className="text-[11px] font-medium uppercase tracking-wide text-amber-700 dark:text-amber-300">
                                  {labels.assignmentLabel}
                                </span>
                              </div>
                            </div>
                            <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>

              {/* Right Context Rail: Certificate + Module Assignment + Up Next + Course & Instructor Card */}
              <div className="space-y-4">
                {certificateStatus && certificateStatus.certificateEnabled ? (
                  certificateStatus.eligible ? (
                    <div className="space-y-3 rounded-2xl border border-emerald-300/80 bg-emerald-50/70 p-5 shadow-2xs dark:border-emerald-800 dark:bg-emerald-950/30">
                      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                        <Award className="size-4" />
                        <span>Certificate unlocked</span>
                      </div>
                      <p className="text-xs font-normal leading-relaxed text-emerald-950/85 dark:text-emerald-100/85">
                        This course is finished and you have completed all lessons, quizzes, and required tasks.
                      </p>
                      <a
                        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border px-4 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                        href={`/api/learning/certificates/${enrollment.id}/download`}
                        style={{
                          color: "#ffffff",
                          backgroundColor: "#047857",
                          borderColor: "#047857",
                        }}
                      >
                        <Download className="size-3.5" />
                        <span>Download Certificate (PDF)</span>
                      </a>
                    </div>
                  ) : (
                    <div className="space-y-2.5 rounded-2xl border border-border bg-card p-5 shadow-2xs">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <Award className="size-3.5 text-teal-600" />
                        <span>Certificate checklist</span>
                      </div>
                      <ul className="space-y-1.5 text-xs">
                        <li className="flex items-center gap-2">
                          {certificateStatus.courseFinished ? (
                            <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                          ) : (
                            <Clock className="size-3.5 shrink-0 text-amber-500" />
                          )}
                          <span
                            className={cn(
                              certificateStatus.courseFinished
                                ? "text-foreground"
                                : "text-muted-foreground",
                            )}
                          >
                            Course marked finished
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          {certificateStatus.allLessonsCompleted ? (
                            <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                          ) : (
                            <Clock className="size-3.5 shrink-0 text-amber-500" />
                          )}
                          <span className="tabular-nums text-foreground/90">
                            Lessons: {certificateStatus.completedLessons}/{certificateStatus.totalLessons}
                          </span>
                        </li>
                        {certificateStatus.totalQuizzes > 0 ? (
                          <li className="flex items-center gap-2">
                            {certificateStatus.allQuizzesPassed ? (
                              <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                            ) : (
                              <Clock className="size-3.5 shrink-0 text-amber-500" />
                            )}
                            <span className="tabular-nums text-foreground/90">
                              Quizzes passed: {certificateStatus.passedQuizzes}/{certificateStatus.totalQuizzes}
                            </span>
                          </li>
                        ) : null}
                        {certificateStatus.totalAssignments > 0 ? (
                          <li className="flex items-center gap-2">
                            {certificateStatus.allAssignmentsPassed ? (
                              <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                            ) : (
                              <Clock className="size-3.5 shrink-0 text-amber-500" />
                            )}
                            <span className="tabular-nums text-foreground/90">
                              Required tasks: {certificateStatus.passedAssignments}/{certificateStatus.totalAssignments}
                            </span>
                          </li>
                        ) : null}
                      </ul>
                    </div>
                  )
                ) : null}

                {currentModuleQuizzes.length > 0 ? (
                  <div className="space-y-3 rounded-2xl border border-violet-200/80 bg-violet-50/45 p-5 shadow-2xs dark:border-violet-900/60 dark:bg-violet-950/20">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-violet-800 dark:text-violet-300">
                        <HelpCircle className="size-3.5" />
                        <span>Module assignment</span>
                      </span>
                      {lesson.moduleSequenceNumber ? (
                        <span className="text-[11px] font-medium text-violet-700/80 dark:text-violet-300/80">
                          {labels.moduleLabel} {lesson.moduleSequenceNumber}
                        </span>
                      ) : null}
                    </div>
                    <div className="space-y-3">
                      {currentModuleQuizzes.map((quiz) => (
                        <div
                          className="space-y-2.5 rounded-xl border border-violet-200/70 bg-card p-3.5 dark:border-violet-900/50"
                          key={quiz.id}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                              {quiz.title}
                            </h3>
                            {quiz.isPassed ? (
                              <Badge variant="success">
                                Passed{typeof quiz.bestScore === "number" ? ` ${quiz.bestScore}%` : ""}
                              </Badge>
                            ) : null}
                          </div>
                          <p className="text-xs font-normal text-muted-foreground tabular-nums">
                            {quiz.questionCount ?? 0} MCQ question{(quiz.questionCount ?? 0) === 1 ? "" : "s"}
                            {typeof quiz.passingScore === "number" ? ` · Pass ${quiz.passingScore}%` : ""}
                          </p>
                          <Link
                            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                            href={`/courses/${course.slug}/quiz/${quiz.id}`}
                            style={{
                              color: "#ffffff",
                              backgroundColor: quiz.isPassed ? "#0f766e" : "#6d28d9",
                              borderColor: quiz.isPassed ? "#0f766e" : "#6d28d9",
                            }}
                          >
                            <span>
                              {quiz.isPassed ? "Retake module assignment" : "Take module assignment"}
                            </span>
                            <ArrowRight className="size-3.5" />
                          </Link>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {nextLesson ? (
                  <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                      <Sparkles className="size-3.5" />
                      <span>{labels.upNext}</span>
                    </div>
                    <p className="mt-2.5 text-xs font-normal text-muted-foreground">
                      {nextLesson.moduleSequenceNumber
                        ? `${labels.moduleLabel} ${nextLesson.moduleSequenceNumber}${nextLesson.moduleTitle ? ` · ${nextLesson.moduleTitle}` : ""}`
                        : course.title}
                    </p>
                    <h3 className="mt-1 line-clamp-2 text-base font-semibold leading-snug text-foreground">
                      {nextLesson.title}
                    </h3>
                    <div className="mt-2 flex items-center gap-2 text-xs font-normal text-muted-foreground">
                      <span>
                        {lessonTypeText(
                          nextLesson.type,
                          labels.videoLabel,
                          labels.readingLabel,
                        )}
                      </span>
                      {nextLesson.durationMinutes > 0 ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="size-3" />
                            {nextLesson.durationMinutes}m
                          </span>
                        </>
                      ) : null}
                    </div>
                    <Link
                      className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border px-4 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                      href={`/courses/${course.slug}/learn/${nextLesson.id}`}
                      style={TEAL_BUTTON_STYLE}
                    >
                      <span>{labels.continueNext}</span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-5 shadow-2xs dark:border-emerald-900/60 dark:bg-emerald-950/25">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      <Award className="size-3.5" />
                      <span>
                        {enrollment.progressPercent >= 100
                          ? labels.courseCompleted
                          : labels.finalLesson}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-normal leading-relaxed text-foreground/85">
                      {labels.progressSummaryHint}
                    </p>
                    <Link
                      className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border px-4 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                      href={
                        enrollment.progressPercent >= 100 && course.certificateEnabled
                          ? "/dashboard/learning/certificates"
                          : "/dashboard/learning/courses"
                      }
                      style={TEAL_BUTTON_STYLE}
                    >
                      <span>
                        {enrollment.progressPercent >= 100 && course.certificateEnabled
                          ? labels.certificates
                          : labels.courseDashboard}
                      </span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                )}

                {/* Course & Instructor Meta Card */}
                <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-2xs">
                  {course.instructor ? (
                    <div className="flex items-center gap-3">
                      {course.instructor.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          alt={course.instructor.name}
                          className="size-11 shrink-0 rounded-full border border-border object-cover"
                          src={course.instructor.photoUrl}
                        />
                      ) : (
                        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-teal-600/15 text-sm font-semibold text-teal-800 dark:bg-teal-400/20 dark:text-teal-200">
                          {getInitials(course.instructor.name)}
                        </span>
                      )}
                      <div className="min-w-0">
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {labels.instructorLabel}
                        </span>
                        <p className="truncate text-sm font-semibold text-foreground">
                          {course.instructor.name}
                        </p>
                        {course.instructor.title ? (
                          <p className="truncate text-xs font-normal text-muted-foreground">
                            {course.instructor.title}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-teal-600/10 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                        <Layers className="size-4" />
                      </span>
                      <p className="text-sm font-semibold text-foreground">{course.title}</p>
                    </div>
                  )}

                  <dl className="grid grid-cols-2 gap-2.5 border-t border-border pt-3.5 text-xs">
                    <div>
                      <dt className="font-normal text-muted-foreground">{labels.levelStat}</dt>
                      <dd className="mt-0.5 font-medium text-foreground">{course.levelLabel}</dd>
                    </div>
                    <div>
                      <dt className="font-normal text-muted-foreground">{labels.languageStat}</dt>
                      <dd className="mt-0.5 font-medium text-foreground">{course.languageLabel}</dd>
                    </div>
                  </dl>

                  <Link
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary/50 px-3 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
                    href={`/courses/${course.slug}`}
                  >
                    <span>{labels.courseOverview}</span>
                    <ExternalLink className="size-3" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Desktop Right Sticky Curriculum Sidebar */}
        {sidebarOpen ? (
          <div className="hidden border-l border-border bg-card lg:block">
            <aside className="lg:sticky lg:top-14 lg:flex lg:h-[calc(100vh-3.5rem)] lg:flex-col">
              {renderCurriculumBody()}
            </aside>
          </div>
        ) : null}
      </div>

      {/* Mobile Slide-Over Curriculum Drawer */}
      {mobileDrawerOpen ? (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 flex justify-end lg:hidden"
          role="dialog"
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 flex h-full w-full max-w-[360px] flex-col border-l border-border bg-card shadow-2xl">
            {renderCurriculumBody(() => setMobileDrawerOpen(false))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
