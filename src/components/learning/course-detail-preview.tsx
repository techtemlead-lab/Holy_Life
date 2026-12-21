"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  Eye,
  FileText,
  Image as ImageIcon,
  Lock,
  Play,
  PlayCircle,
  Video,
} from "lucide-react";
import { CourseVideoPlayer } from "@/components/learning/course-video-player";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

export type PreviewLessonItem = {
  id: string;
  title: string;
  type: string;
  durationMinutes: number;
  videoUrl: string | null;
  summary: string | null;
  contentExcerpt: string | null;
  isPreviewable: boolean;
  isExplicitPreview: boolean;
};

export type PreviewModuleItem = {
  id: string;
  title: string;
  lessons: PreviewLessonItem[];
  assignments: Array<{
    id: string;
    title: string;
    maxScore: number;
    isRequired: boolean;
  }>;
};

type ActiveSelection =
  | { kind: "poster" }
  | { kind: "trailer" }
  | { kind: "lesson"; lessonId: string };

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

export function CourseDetailInteractive({
  locale,
  courseTitle,
  posterUrl,
  trailerUrl,
  isFreeCourse,
  hasFullAccess,
  courseSlug,
  learningOutcomes,
  fullDescription,
  courseAssignments,
  modules,
}: {
  locale: Locale;
  courseTitle: string;
  posterUrl: string | null;
  trailerUrl: string | null;
  isFreeCourse: boolean;
  hasFullAccess: boolean;
  courseSlug: string;
  learningOutcomes: string[];
  fullDescription: string | null;
  courseAssignments: Array<{
    id: string;
    title: string;
    maxScore: number;
    isRequired: boolean;
  }>;
  modules: PreviewModuleItem[];
}) {
  const isBn = locale === "bn";
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [selection, setSelection] = useState<ActiveSelection>({ kind: "poster" });

  const previewLessons = useMemo(
    () =>
      modules.flatMap((mod, modIdx) =>
        mod.lessons
          .filter((lesson) => lesson.isPreviewable)
          .map((lesson) => ({
            ...lesson,
            moduleNumber: modIdx + 1,
            moduleTitle: mod.title,
          })),
      ),
    [modules],
  );

  const previewVideoCount =
    (trailerUrl ? 1 : 0) + previewLessons.filter((item) => Boolean(item.videoUrl)).length;
  const totalPreviewCount = (trailerUrl ? 1 : 0) + previewLessons.length;

  const activeLesson =
    selection.kind === "lesson"
      ? previewLessons.find((item) => item.id === selection.lessonId) ?? null
      : null;

  const scrollToStage = () => {
    if (stageRef.current) {
      stageRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const openFirstPreview = () => {
    if (trailerUrl) {
      setSelection({ kind: "trailer" });
      return;
    }
    const firstVideoLesson = previewLessons.find((item) => Boolean(item.videoUrl));
    const firstAny = firstVideoLesson ?? previewLessons[0];
    if (firstAny) {
      setSelection({ kind: "lesson", lessonId: firstAny.id });
    }
  };

  const watchLessonPreview = (lessonId: string) => {
    setSelection({ kind: "lesson", lessonId });
    scrollToStage();
  };

  const formatDuration = (minutes: number) => {
    if (!minutes || minutes <= 0) return "";
    return isBn ? `${minutes} মি.` : `${minutes} min`;
  };

  return (
    <div className="space-y-6">
      {/* Course Poster & Live Free Preview Player Stage */}
      <div ref={stageRef}>
      <Card
        className="overflow-hidden border-border bg-card shadow-sm"
      >
        <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
          {selection.kind === "trailer" && trailerUrl ? (
            <CourseVideoPlayer
              compact={false}
              src={trailerUrl}
              title={isBn ? `${courseTitle} — ট্রেইলার` : `${courseTitle} — Course trailer`}
            />
          ) : selection.kind === "lesson" && activeLesson ? (
            activeLesson.videoUrl ? (
              <CourseVideoPlayer
                compact={false}
                src={activeLesson.videoUrl}
                title={activeLesson.title}
              />
            ) : (
              <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 p-6 text-white sm:p-8">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-500/20 px-3 py-1 text-[11px] font-semibold text-teal-100">
                    <FileText className="size-3.5" />
                    <span>{isBn ? "ফ্রি প্রিভিউ পাঠ" : "Free preview lesson"}</span>
                  </span>
                  <button
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
                    onClick={() => setSelection({ kind: "poster" })}
                    type="button"
                  >
                    <ImageIcon className="size-3.5" />
                    <span>{isBn ? "পোস্টার দেখুন" : "Show poster"}</span>
                  </button>
                </div>
                <div className="my-auto space-y-3 py-4">
                  <h3 className="text-xl font-bold leading-snug sm:text-2xl">
                    {activeLesson.title}
                  </h3>
                  {activeLesson.summary ? (
                    <p className="text-sm font-medium text-teal-100/90">
                      {activeLesson.summary}
                    </p>
                  ) : null}
                  {activeLesson.contentExcerpt ? (
                    <p className="line-clamp-5 text-sm leading-relaxed text-slate-200/90">
                      {activeLesson.contentExcerpt}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-slate-300">
                  <span>
                    {isBn
                      ? `মডিউল ${activeLesson.moduleNumber}: ${activeLesson.moduleTitle}`
                      : `Module ${activeLesson.moduleNumber}: ${activeLesson.moduleTitle}`}
                  </span>
                  {activeLesson.durationMinutes > 0 ? (
                    <span>{formatDuration(activeLesson.durationMinutes)}</span>
                  ) : null}
                </div>
              </div>
            )
          ) : (
            <>
              {posterUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt={courseTitle}
                  className="h-full w-full object-cover"
                  src={posterUrl}
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-teal-950 via-slate-900 to-teal-900 text-teal-100">
                  <BookOpen className="size-14 opacity-60" />
                  <span className="mt-3 text-sm font-medium opacity-80">{courseTitle}</span>
                </div>
              )}

              {/* Subtle gradient overlay for readability */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-slate-950/25" />

              {/* Top Badges */}
              <div className="absolute left-4 right-4 top-4 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/65 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                  <ImageIcon className="size-3.5 text-teal-300" />
                  <span>{isBn ? "কোর্স পোস্টার" : "Course poster"}</span>
                </span>
                {totalPreviewCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-600/90 px-3 py-1 text-[11px] font-semibold text-white shadow-xs">
                    <Eye className="size-3.5" />
                    <span>
                      {previewVideoCount > 0
                        ? isBn
                          ? `${previewVideoCount} টি ফ্রি প্রিভিউ ভিডিও`
                          : `${previewVideoCount} free preview video${previewVideoCount === 1 ? "" : "s"}`
                        : isBn
                          ? `${totalPreviewCount} টি ফ্রি প্রিভিউ পাঠ`
                          : `${totalPreviewCount} free preview${totalPreviewCount === 1 ? "" : "s"}`}
                    </span>
                  </span>
                ) : null}
              </div>

              {/* Center Play CTA when previews exist */}
              {totalPreviewCount > 0 ? (
                <button
                  aria-label={isBn ? "ফ্রি প্রিভিউ চালান" : "Watch free preview"}
                  className="group absolute inset-0 flex flex-col items-center justify-center gap-3 bg-transparent transition-colors hover:bg-slate-950/20"
                  onClick={openFirstPreview}
                  type="button"
                >
                  <span
                    className="flex size-16 items-center justify-center rounded-full border-2 border-white/90 shadow-xl transition-transform group-hover:scale-105 sm:size-20"
                    style={TEAL_BUTTON_STYLE}
                  >
                    <Play className="ml-1 size-7 fill-white text-white sm:size-8" />
                  </span>
                  <span className="rounded-full border border-white/25 bg-slate-950/75 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur-xs sm:text-sm">
                    {isBn ? "এনরোল ছাড়াই ফ্রি প্রিভিউ দেখুন" : "Watch free preview without enrolling"}
                  </span>
                </button>
              ) : null}
            </>
          )}
        </div>

        {/* Active Preview Bar + Free Preview Playlist */}
        {totalPreviewCount > 0 ? (
          <div className="space-y-3 border-t border-border bg-secondary/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex size-6 items-center justify-center rounded-md bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                  <PlayCircle className="size-3.5" />
                </span>
                <div>
                  <strong className="block text-xs font-semibold text-foreground">
                    {isBn ? "ফ্রি প্রিভিউ প্লেলিস্ট" : "Free preview playlist"}
                  </strong>
                  <span className="block text-[11px] text-muted-foreground">
                    {isFreeCourse
                      ? isBn
                        ? "ফ্রি কোর্স — ভর্তির আগেই নির্বাচিত পাঠ ও ভিডিওগুলো দেখুন।"
                        : "Free course — sample these lessons and videos directly before enrolling."
                      : isBn
                        ? "কেনার আগেই নির্বাচিত ফ্রি প্রিভিউ ভিডিওগুলো দেখুন।"
                        : "Sample admin-selected preview videos free before buying this course."}
                  </span>
                </div>
              </div>
              {selection.kind !== "poster" ? (
                <button
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
                  onClick={() => setSelection({ kind: "poster" })}
                  type="button"
                >
                  <ImageIcon className="size-3.5" />
                  <span>{isBn ? "পোস্টার দেখুন" : "Show poster"}</span>
                </button>
              ) : null}
            </div>

            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {trailerUrl ? (
                <button
                  className={cn(
                    "flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-all",
                    selection.kind === "trailer"
                      ? "border-teal-600 bg-teal-50 text-teal-900 ring-1 ring-teal-500/20 dark:bg-teal-950/40 dark:text-teal-100"
                      : "border-border bg-card text-foreground hover:border-teal-400 hover:bg-secondary/40",
                  )}
                  onClick={() => setSelection({ kind: "trailer" })}
                  type="button"
                >
                  <Video className="size-4 shrink-0 text-teal-600" />
                  <div className="min-w-0">
                    <strong className="block truncate font-semibold">
                      {isBn ? "কোর্স ট্রেইলার" : "Course trailer"}
                    </strong>
                    <span className="block text-[10.5px] text-muted-foreground">
                      {isBn ? "ইন্ট্রো ভিডিও" : "Intro preview"}
                    </span>
                  </div>
                </button>
              ) : null}

              {previewLessons.map((item, idx) => {
                const isActive = selection.kind === "lesson" && selection.lessonId === item.id;
                return (
                  <button
                    className={cn(
                      "flex max-w-[260px] shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition-all",
                      isActive
                        ? "border-teal-600 bg-teal-50 text-teal-900 ring-1 ring-teal-500/20 dark:bg-teal-950/40 dark:text-teal-100"
                        : "border-border bg-card text-foreground hover:border-teal-400 hover:bg-secondary/40",
                    )}
                    key={item.id}
                    onClick={() => setSelection({ kind: "lesson", lessonId: item.id })}
                    type="button"
                  >
                    <span
                      className={cn(
                        "inline-flex size-7 shrink-0 items-center justify-center rounded-lg",
                        isActive
                          ? "bg-teal-600 text-white"
                          : "bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300",
                      )}
                      style={isActive ? TEAL_BUTTON_STYLE : undefined}
                    >
                      {item.videoUrl ? (
                        <Play className="ml-0.5 size-3.5 fill-current" />
                      ) : (
                        <FileText className="size-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-300">
                        {isBn ? `প্রিভিউ ${idx + 1}` : `Preview ${idx + 1}`}
                        {item.durationMinutes > 0 ? ` · ${formatDuration(item.durationMinutes)}` : ""}
                      </span>
                      <strong className="block truncate font-semibold text-foreground">
                        {item.title}
                      </strong>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </Card>
      </div>

      {/* What You'll Learn */}
      {learningOutcomes.length > 0 ? (
        <Card className="border-border bg-card p-5 shadow-2xs sm:p-6">
          <h2 className="text-lg font-bold tracking-tight text-foreground">
            {isBn ? "আপনি যা শিখবেন" : "What you will learn"}
          </h2>
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {learningOutcomes.map((item) => (
              <li className="flex items-start gap-2.5 text-sm text-foreground/90" key={item}>
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal-600 dark:text-teal-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {/* Full Description */}
      {fullDescription ? (
        <Card className="border-border bg-card p-5 shadow-2xs sm:p-6">
          <h2 className="text-lg font-bold tracking-tight text-foreground">
            {isBn ? "কোর্স সম্পর্কে বিস্তারিত" : "About this course"}
          </h2>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
            {fullDescription}
          </p>
        </Card>
      ) : null}

      {/* Curriculum with Direct Watch Preview Buttons */}
      <Card className="border-border bg-card p-5 shadow-2xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              {isBn ? "কোর্স কারিকুলাম" : "Course curriculum"}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isBn
                ? `${modules.length} টি মডিউল · প্রিভিউ চিহ্নিত ভিডিওগুলো এনরোল ছাড়াই দেখতে পারবেন।`
                : `${modules.length} module${modules.length === 1 ? "" : "s"} · Lessons marked Free preview can be watched immediately without enrolling.`}
            </p>
          </div>
          {totalPreviewCount > 0 ? (
            <Badge variant="success">
              {isBn
                ? `${totalPreviewCount} টি ফ্রি প্রিভিউ`
                : `${totalPreviewCount} free preview${totalPreviewCount === 1 ? "" : "s"}`}
            </Badge>
          ) : null}
        </div>

        <div className="space-y-3">
          {courseAssignments.length > 0 ? (
            <details className="group overflow-hidden rounded-xl border border-border bg-card" open>
              <summary className="flex cursor-pointer items-center justify-between gap-2 bg-secondary/35 px-4 py-3 text-sm font-semibold text-foreground">
                <span className="flex items-center gap-2">
                  <ClipboardList className="size-4 text-teal-600" />
                  <span>{isBn ? "কোর্স অ্যাসাইনমেন্টসমূহ" : "Course assignments"}</span>
                </span>
                <span className="text-xs font-medium text-muted-foreground">
                  {courseAssignments.length} {isBn ? "টি অ্যাসাইনমেন্ট" : "assignments"}
                </span>
              </summary>
              <div className="divide-y divide-border/60">
                {courseAssignments.map((assignment) => (
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                    key={assignment.id}
                  >
                    <div className="flex items-center gap-2.5">
                      <Badge variant="secondary">{isBn ? "অ্যাসাইনমেন্ট" : "ASSIGNMENT"}</Badge>
                      <strong className="font-medium text-foreground">{assignment.title}</strong>
                    </div>
                    <span className="text-muted-foreground">
                      {assignment.maxScore} {isBn ? "পয়েন্ট" : "points"} ·{" "}
                      {assignment.isRequired
                        ? isBn ? "আবশ্যিক" : "Required"
                        : isBn ? "ঐচ্ছিক" : "Optional"}
                    </span>
                  </div>
                ))}
              </div>
            </details>
          ) : null}

          {modules.map((mod, modIdx) => {
            const modMinutes = mod.lessons.reduce((sum, l) => sum + l.durationMinutes, 0);
            return (
              <details
                className="group overflow-hidden rounded-xl border border-border bg-card"
                key={mod.id}
                open={modIdx < 2 || mod.lessons.some((l) => l.isPreviewable)}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 bg-secondary/35 px-4 py-3 transition-colors hover:bg-secondary/55">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-teal-600 text-[11px] font-bold text-white">
                      {modIdx + 1}
                    </span>
                    <strong className="truncate text-sm font-semibold text-foreground">
                      {mod.title}
                    </strong>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                    <span>
                      {isBn
                        ? `${mod.lessons.length} টি পাঠ`
                        : `${mod.lessons.length} lesson${mod.lessons.length === 1 ? "" : "s"}`}
                      {modMinutes > 0 ? ` · ${formatDuration(modMinutes)}` : ""}
                    </span>
                    <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
                  </div>
                </summary>

                <div className="divide-y divide-border/60">
                  {mod.lessons.map((lesson) => {
                    const isPlaying =
                      selection.kind === "lesson" && selection.lessonId === lesson.id;
                    return (
                      <div
                        className={cn(
                          "flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs transition-colors",
                          isPlaying
                            ? "bg-teal-50/75 dark:bg-teal-950/35"
                            : "hover:bg-secondary/20",
                        )}
                        key={lesson.id}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          {hasFullAccess || lesson.isPreviewable ? (
                            <PlayCircle className="size-4 shrink-0 text-teal-600 dark:text-teal-400" />
                          ) : (
                            <Lock className="size-3.5 shrink-0 text-muted-foreground/75" />
                          )}
                          <div className="min-w-0">
                            {hasFullAccess ? (
                              <Link
                                className="block truncate text-sm font-medium text-foreground hover:text-teal-700 hover:underline dark:hover:text-teal-300"
                                href={`/courses/${courseSlug}/learn/${lesson.id}`}
                              >
                                {lesson.title}
                              </Link>
                            ) : (
                              <strong className="block truncate text-sm font-medium text-foreground">
                                {lesson.title}
                              </strong>
                            )}
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                              <span>{lesson.type}</span>
                              {lesson.durationMinutes > 0 ? (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="size-3" />
                                  {formatDuration(lesson.durationMinutes)}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {lesson.isPreviewable ? (
                            <button
                              className={cn(
                                "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors",
                                isPlaying
                                  ? "border-teal-600 bg-teal-600 text-white"
                                  : "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200",
                              )}
                              onClick={() => watchLessonPreview(lesson.id)}
                              style={isPlaying ? TEAL_BUTTON_STYLE : undefined}
                              type="button"
                            >
                              {lesson.videoUrl ? (
                                <Play className="size-3 fill-current" />
                              ) : (
                                <Eye className="size-3.5" />
                              )}
                              <span>
                                {isPlaying
                                  ? isBn ? "চলছে..." : "Playing"
                                  : isBn ? "ফ্রি প্রিভিউ দেখুন" : "Watch preview"}
                              </span>
                            </button>
                          ) : hasFullAccess ? (
                            <Link
                              className="inline-flex h-8 items-center rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-secondary"
                              href={`/courses/${courseSlug}/learn/${lesson.id}`}
                            >
                              {isBn ? "পাঠ খুলুন" : "Open lesson"}
                            </Link>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                              <Lock className="size-3" />
                              <span>{isBn ? "এনরোল করে আনলক করুন" : "Enroll to unlock"}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {mod.assignments.map((assignment) => (
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 bg-secondary/10 px-4 py-3 text-xs"
                      key={assignment.id}
                    >
                      <div className="flex items-center gap-2.5">
                        <Badge variant="secondary">{isBn ? "অ্যাসাইনমেন্ট" : "ASSIGNMENT"}</Badge>
                        <strong className="font-medium text-foreground">{assignment.title}</strong>
                      </div>
                      <span className="text-muted-foreground">
                        {assignment.maxScore} {isBn ? "পয়েন্ট" : "points"} ·{" "}
                        {assignment.isRequired
                          ? isBn ? "আবশ্যিক" : "Required"
                          : isBn ? "ঐচ্ছিক" : "Optional"}
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
