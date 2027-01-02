"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

export type CourseJumpTarget =
  | "settings"
  | "content"
  | "lessons"
  | "enrollments"
  | "categories"
  | "instructors";

export type CourseJumpOption = {
  id: string;
  title: string;
  status: string;
};

function buildCourseRoute(target: CourseJumpTarget, courseId: string): string {
  if (!courseId) {
    if (target === "settings") return "/admin/learning/courses";
    if (target === "content") return "/admin/learning/courses/content";
    if (target === "lessons") return "/admin/learning/courses/lessons";
    if (target === "enrollments") return "/admin/learning/enrollments";
    if (target === "categories") return "/admin/learning/courses/categories";
    return "/admin/learning/courses/instructors";
  }

  if (target === "settings") return `/admin/learning/courses/${courseId}`;
  if (target === "content") return `/admin/learning/courses/content?courseId=${courseId}`;
  if (target === "lessons") return `/admin/learning/courses/lessons?courseId=${courseId}`;
  if (target === "enrollments") return `/admin/learning/enrollments?courseId=${courseId}`;
  if (target === "categories") return `/admin/learning/courses/categories?courseId=${courseId}`;
  return `/admin/learning/courses/instructors?courseId=${courseId}`;
}

export function CourseJumpBar({
  courses,
  selectedCourseId = "",
  targetRoute,
  locale,
  compact = false,
}: {
  courses: CourseJumpOption[];
  selectedCourseId?: string;
  targetRoute: CourseJumpTarget;
  locale: Locale;
  compact?: boolean;
}) {
  const router = useRouter();
  const isBn = locale === "bn";

  if (courses.length === 0) return null;

  const handleChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextId = event.target.value;
    router.push(buildCourseRoute(targetRoute, nextId));
  };

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <select
          aria-label={isBn ? "অন্য কোর্সে যান" : "Switch course"}
          className="h-8 max-w-[210px] rounded-lg border border-border bg-background px-2.5 text-[12px] font-medium text-foreground shadow-2xs transition focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          onChange={handleChange}
          value={selectedCourseId}
        >
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.title}
              {course.status === "DRAFT" ? (isBn ? " (খসড়া)" : " (Draft)") : ""}
            </option>
          ))}
        </select>
      </div>
    );
  }

  const quickCourses = courses.slice(0, 5);

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-[#edf9f3]/80 via-card to-card p-4 shadow-2xs lg:flex-row lg:items-center lg:justify-between dark:border-emerald-900/50 dark:from-emerald-950/30">
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#0c2e28] text-emerald-100 shadow-xs dark:bg-emerald-800">
          <BookOpen className="size-4" />
        </span>
        <div className="min-w-0">
          <strong className="block text-[13px] font-bold text-foreground">
            {isBn ? "কোর্স ওয়ার্কস্পেসের সাথে যুক্ত করুন" : "Filter or open a course workspace"}
          </strong>
          <span className="block text-[12px] text-muted-foreground">
            {isBn
              ? "একটি কোর্স বেছে নিলে সব ট্যাব সেই কোর্সের সাথে যুক্ত থাকবে।"
              : "Pick a course to keep all tabs scoped to that course workspace."}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={isBn ? "কোর্স নির্বাচন করুন" : "Select course workspace"}
          className="h-9 min-w-[220px] rounded-lg border border-input bg-background px-3 text-[13px] font-medium text-foreground shadow-2xs transition focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          onChange={handleChange}
          value={selectedCourseId}
        >
          <option value="">{isBn ? "সব কোর্স (All courses)" : "All courses"}</option>
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.title}
              {course.status === "DRAFT" ? (isBn ? " (খসড়া)" : " (Draft)") : ""}
            </option>
          ))}
        </select>

        {selectedCourseId ? (
          <Link
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0f766e] px-3 text-[12.5px] font-semibold text-white shadow-xs transition hover:opacity-95"
            href={`/admin/learning/courses/${selectedCourseId}`}
          >
            <span>{isBn ? "কোর্স পেজ" : "Open course"}</span>
            <ArrowRight className="size-3.5" />
          </Link>
        ) : (
          <div className="hidden flex-wrap items-center gap-1.5 xl:flex">
            {quickCourses.map((course) => (
              <Link
                className={cn(
                  "inline-flex h-8 max-w-[170px] items-center gap-1 truncate rounded-lg border border-border bg-background px-2.5 text-[11.5px] font-medium text-foreground transition hover:border-emerald-400 hover:bg-emerald-50/70 hover:text-emerald-800 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-200",
                )}
                href={`/admin/learning/courses/${course.id}`}
                key={course.id}
                title={course.title}
              >
                <span className="truncate">{course.title}</span>
                <ArrowRight className="size-3 shrink-0 opacity-60" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
