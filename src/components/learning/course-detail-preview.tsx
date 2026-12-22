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
  backgroundColor: "#0D9488",
  borderColor: "#0D9488",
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
        <Card className="overflow-hidden rounded-xl border-[#E3DFD4] bg-white shadow-none dark:border-slate-800 dark:bg-card">
          <div className="relative aspect-video w-full overflow-hidden bg-[#0C2E28]">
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
                <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#0C2E28] via-[#0F3F36] to-[#0B231E] p-6 text-white sm:p-8">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-300/30 bg-teal-500/20 px-3 py-1 text-[11px] font-semibold text-teal-100">
                      <FileText className="size-3.5" />
                      <span>{isBn ? "ফ্রি প্রিভিউ পাঠ" : "Free preview lesson"}</span>
                    </span>
                    <button
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
                      onClick={() => setSelection({ kind: "poster" })}
                      type="button"
                    >
                      <ImageIcon className="size-3.5" />
                      <span>{isBn ? "কভার দেখুন" : "Show cover"}</span>
                    </button>
                  </div>
                  <div className="my-auto space-y-3 py-4">
                    <h3 className="font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium leading-snug sm:text-3xl">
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
                  <div className="flex h-full w-full flex-col items-center justify-center bg-[#EFECE3] text-[#0C2E28] dark:bg-slate-900 dark:text-teal-200">
                    <BookOpen className="size-12 text-[#0D9488] opacity-75" />
                    <span className="mt-3 text-sm font-medium opacity-80">{courseTitle}</span>
                  </div>
                )}

                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C2E28]/65 via-[#0C2E28]/15 to-transparent" />

                {totalPreviewCount > 0 ? (
                  <div className="absolute right-4 top-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#0C2E28]/85 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                      <Eye className="size-3.5 text-teal-300" />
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
                  </div>
                ) : null}

                {totalPreviewCount > 0 ? (
                  <button
                    aria-label={isBn ? "ফ্রি প্রিভিউ চালান" : "Watch free preview"}
                    className="group absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-3 bg-transparent transition-colors hover:bg-[#0C2E28]/20"
                    onClick={openFirstPreview}
                    type="button"
                  >
                    <span
                      className="flex size-16 items-center justify-center rounded-full border-2 border-white/95 shadow-lg transition-transform group-hover:scale-105 sm:size-20"
                      style={TEAL_BUTTON_STYLE}
                    >
                      <Play className="ml-1 size-7 fill-white text-white sm:size-8" />
                    </span>
                    <span className="rounded-full border border-white/25 bg-[#0C2E28]/85 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur-xs sm:text-sm">
                      {isBn ? "এনরোল ছাড়াই ফ্রি প্রিভিউ দেখুন" : "Watch free preview"}
                    </span>
                  </button>
                ) : null}
              </>
            )}
          </div>

          {/* Warm-Stone Free Preview Playlist Strip */}
          {totalPreviewCount > 0 ? (
            <div className="space-y-3 border-t border-[#E3DFD4] bg-[#FAF9F5] p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex size-7 items-center justify-center rounded-lg border border-[#E3DFD4] bg-white text-[#0D9488] dark:border-slate-700 dark:bg-slate-900">
                    <PlayCircle className="size-4" />
                  </span>
                  <div>
                    <strong className="block text-xs font-semibold text-[#111A18] dark:text-white">
                      {isBn ? "ফ্রি প্রিভিউ প্লেলিস্ট" : "Free preview playlist"}
                    </strong>
                    <span className="block text-[11px] text-[#5B6A65] dark:text-slate-400">
                      {isFreeCourse
                        ? isBn
                          ? "ভর্তির আগেই নির্বাচিত পাঠ ও ভিডিওগুলো দেখুন।"
                          : "Sample these lessons and videos directly before enrolling."
                        : isBn
                          ? "কেনার আগেই নির্বাচিত ফ্রি প্রিভিউ ভিডিওগুলো দেখুন।"
                          : "Sample preview videos free before buying this course."}
                    </span>
                  </div>
                </div>
                {selection.kind !== "poster" ? (
                  <button
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#D7D2C5] bg-white px-3 text-xs font-medium text-[#111A18] transition-colors hover:border-[#0C2E28] hover:bg-[#F7F5EF] dark:border-slate-700 dark:bg-card dark:text-slate-200"
                    onClick={() => setSelection({ kind: "poster" })}
                    type="button"
                  >
                    <ImageIcon className="size-3.5" />
                    <span>{isBn ? "কভার দেখুন" : "Show cover"}</span>
                  </button>
                ) : null}
              </div>

              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {trailerUrl ? (
                  <button
                    className={cn(
                      "flex shrink-0 cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs transition-all",
                      selection.kind === "trailer"
                        ? "border-[#0D9488] bg-teal-50/75 text-[#0C2E28] dark:bg-teal-950/40 dark:text-teal-100"
                        : "border-[#E3DFD4] bg-white text-[#111A18] hover:border-[#0C2E28]/50 hover:bg-[#F7F5EF] dark:border-slate-700 dark:bg-card dark:text-slate-200",
                    )}
                    onClick={() => setSelection({ kind: "trailer" })}
                    type="button"
                  >
                    <span
                      className={cn(
                        "inline-flex size-7 shrink-0 items-center justify-center rounded-md",
                        selection.kind === "trailer"
                          ? "bg-[#0D9488] text-white"
                          : "bg-[#EFECE3] text-[#0C2E28] dark:bg-slate-800 dark:text-teal-300",
                      )}
                      style={selection.kind === "trailer" ? TEAL_BUTTON_STYLE : undefined}
                    >
                      <Video className="size-3.5" />
                    </span>
                    <div className="min-w-0">
                      <span className="block font-mono text-[10px] font-semibold uppercase tracking-wide text-[#0D9488]">
                        00
                      </span>
                      <strong className="block truncate font-semibold">
                        {isBn ? "কোর্স ট্রেইলার" : "Course trailer"}
                      </strong>
                    </div>
                  </button>
                ) : null}

                {previewLessons.map((item, idx) => {
                  const isActive = selection.kind === "lesson" && selection.lessonId === item.id;
                  const num = String(idx + 1).padStart(2, "0");
                  return (
                    <button
                      className={cn(
                        "flex max-w-[260px] shrink-0 cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs transition-all",
                        isActive
                          ? "border-[#0D9488] bg-teal-50/75 text-[#0C2E28] dark:bg-teal-950/40 dark:text-teal-100"
                          : "border-[#E3DFD4] bg-white text-[#111A18] hover:border-[#0C2E28]/50 hover:bg-[#F7F5EF] dark:border-slate-700 dark:bg-card dark:text-slate-200",
                      )}
                      key={item.id}
                      onClick={() => setSelection({ kind: "lesson", lessonId: item.id })}
                      type="button"
                    >
                      <span
                        className={cn(
                          "inline-flex size-7 shrink-0 items-center justify-center rounded-md",
                          isActive
                            ? "bg-[#0D9488] text-white"
                            : "bg-[#EFECE3] text-[#0C2E28] dark:bg-slate-800 dark:text-teal-300",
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
                        <span className="block font-mono text-[10px] font-semibold uppercase tracking-wide text-[#0D9488]">
                          {num}
                          {item.durationMinutes > 0 ? ` · ${formatDuration(item.durationMinutes)}` : ""}
                        </span>
                        <strong className="block truncate font-semibold text-[#111A18] dark:text-white">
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

      {/* What You Will Learn */}
      {learningOutcomes.length > 0 ? (
        <section className="rounded-xl border border-[#E3DFD4] bg-[#FAF9F5] p-6 dark:border-slate-800 dark:bg-card">
          <h2 className="font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#111A18] dark:text-[#F5F3EE]">
            {isBn ? "আপনি যা শিখবেন" : "What you will learn"}
          </h2>
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {learningOutcomes.map((item) => (
              <li
                className="flex items-start gap-2.5 text-sm leading-relaxed text-[#2F3C37] dark:text-slate-200"
                key={item}
              >
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#0D9488]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Full Description */}
      {fullDescription ? (
        <section className="rounded-xl border border-[#E3DFD4] bg-white p-6 dark:border-slate-800 dark:bg-card">
          <h2 className="font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#111A18] dark:text-[#F5F3EE]">
            {isBn ? "কোর্স সম্পর্কে বিস্তারিত" : "About this course"}
          </h2>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#4F5D58] dark:text-slate-300">
            {fullDescription}
          </p>
        </section>
      ) : null}

      {/* Course Curriculum */}
      <section className="rounded-xl border border-[#E3DFD4] bg-white p-6 dark:border-slate-800 dark:bg-card">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-[#ECE8DE] pb-4 dark:border-slate-800">
          <div>
            <h2 className="font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#111A18] dark:text-[#F5F3EE]">
              {isBn ? "কোর্স কারিকুলাম" : "Course curriculum"}
            </h2>
            <p className="mt-1 text-xs text-[#5B6A65] dark:text-slate-400">
              {isBn
                ? `${modules.length} টি মডিউল · প্রিভিউ চিহ্নিত পাঠগুলো এনরোল ছাড়াই দেখতে পারবেন।`
                : `${modules.length} module${modules.length === 1 ? "" : "s"} · Lessons marked Free preview can be watched immediately.`}
            </p>
          </div>
          {totalPreviewCount > 0 ? (
            <Badge
              className="border-emerald-200 bg-emerald-50/90 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
              variant="outline"
            >
              {isBn
                ? `${totalPreviewCount} টি ফ্রি প্রিভিউ`
                : `${totalPreviewCount} free preview${totalPreviewCount === 1 ? "" : "s"}`}
            </Badge>
          ) : null}
        </div>

        <div className="space-y-3">
          {courseAssignments.length > 0 ? (
            <details
              className="group overflow-hidden rounded-xl border border-[#E3DFD4] bg-white dark:border-slate-800 dark:bg-card"
              open
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 bg-[#FAF9F5] px-4 py-3 text-sm font-semibold text-[#111A18] dark:bg-slate-900/50 dark:text-white">
                <span className="flex items-center gap-2">
                  <ClipboardList className="size-4 text-[#0D9488]" />
                  <span>{isBn ? "কোর্স অ্যাসাইনমেন্টসমূহ" : "Course assignments"}</span>
                </span>
                <span className="font-mono text-xs font-medium text-[#5B6A65] dark:text-slate-400">
                  {courseAssignments.length} {isBn ? "টি অ্যাসাইনমেন্ট" : "assignments"}
                </span>
              </summary>
              <div className="divide-y divide-[#ECE8DE] dark:divide-slate-800">
                {courseAssignments.map((assignment) => (
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                    key={assignment.id}
                  >
                    <div className="flex items-center gap-2.5">
                      <Badge
                        className="border-[#E3DFD4] bg-[#FAF9F5] text-[#5B6A65] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        variant="outline"
                      >
                        {isBn ? "অ্যাসাইনমেন্ট" : "ASSIGNMENT"}
                      </Badge>
                      <strong className="font-medium text-[#111A18] dark:text-white">
                        {assignment.title}
                      </strong>
                    </div>
                    <span className="text-[#5B6A65] dark:text-slate-400">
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
            const modNum = String(modIdx + 1).padStart(2, "0");
            return (
              <details
                className="group overflow-hidden rounded-xl border border-[#E3DFD4] bg-white dark:border-slate-800 dark:bg-card"
                key={mod.id}
                open={modIdx < 2 || mod.lessons.some((l) => l.isPreviewable)}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 bg-[#FAF9F5] px-4 py-3.5 transition-colors hover:bg-[#F7F5EF] dark:bg-slate-900/50 dark:hover:bg-slate-900">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-[#0C2E28] font-mono text-[11px] font-semibold text-white">
                      {modNum}
                    </span>
                    <strong className="truncate text-sm font-semibold text-[#111A18] dark:text-white">
                      {mod.title}
                    </strong>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-xs text-[#5B6A65] dark:text-slate-400">
                    <span>
                      {isBn
                        ? `${mod.lessons.length} টি পাঠ`
                        : `${mod.lessons.length} lesson${mod.lessons.length === 1 ? "" : "s"}`}
                      {modMinutes > 0 ? ` · ${formatDuration(modMinutes)}` : ""}
                    </span>
                    <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
                  </div>
                </summary>

                <div className="divide-y divide-[#ECE8DE] dark:divide-slate-800">
                  {mod.lessons.map((lesson) => {
                    const isPlaying =
                      selection.kind === "lesson" && selection.lessonId === lesson.id;
                    return (
                      <div
                        className={cn(
                          "flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-xs transition-colors",
                          isPlaying
                            ? "bg-teal-50/70 dark:bg-teal-950/35"
                            : "hover:bg-[#FAF9F5] dark:hover:bg-slate-900/40",
                        )}
                        key={lesson.id}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          {hasFullAccess || lesson.isPreviewable ? (
                            <PlayCircle className="size-4 shrink-0 text-[#0D9488]" />
                          ) : (
                            <Lock className="size-3.5 shrink-0 text-[#86928D]" />
                          )}
                          <div className="min-w-0">
                            {hasFullAccess ? (
                              <Link
                                className="block truncate text-sm font-medium text-[#111A18] hover:text-[#0D9488] hover:underline dark:text-white"
                                href={`/courses/${courseSlug}/learn/${lesson.id}`}
                              >
                                {lesson.title}
                              </Link>
                            ) : (
                              <strong className="block truncate text-sm font-medium text-[#111A18] dark:text-white">
                                {lesson.title}
                              </strong>
                            )}
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#5B6A65] dark:text-slate-400">
                              <span className="uppercase tracking-wide">{lesson.type}</span>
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
                                "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors",
                                isPlaying
                                  ? "border-[#0D9488] bg-[#0D9488] text-white"
                                  : "border-teal-200 bg-teal-50/75 text-[#0F766E] hover:bg-teal-100/80 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200",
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
                              className="inline-flex h-8 items-center rounded-lg border border-[#D7D2C5] bg-white px-3 text-xs font-medium text-[#111A18] transition hover:border-[#0C2E28] hover:bg-[#F7F5EF] dark:border-slate-700 dark:bg-card dark:text-slate-200"
                              href={`/courses/${courseSlug}/learn/${lesson.id}`}
                            >
                              {isBn ? "পাঠ খুলুন" : "Open lesson"}
                            </Link>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7A8782] dark:text-slate-400">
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
                      className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF9F5]/60 px-4 py-3 text-xs dark:bg-slate-900/30"
                      key={assignment.id}
                    >
                      <div className="flex items-center gap-2.5">
                        <Badge
                          className="border-[#E3DFD4] bg-white text-[#5B6A65] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          variant="outline"
                        >
                          {isBn ? "অ্যাসাইনমেন্ট" : "ASSIGNMENT"}
                        </Badge>
                        <strong className="font-medium text-[#111A18] dark:text-white">
                          {assignment.title}
                        </strong>
                      </div>
                      <span className="text-[#5B6A65] dark:text-slate-400">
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
      </section>
    </div>
  );
}
