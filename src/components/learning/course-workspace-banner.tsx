import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  ClipboardList,
  ExternalLink,
  FolderTree,
  GraduationCap,
  PlaySquare,
  Settings2,
  Users,
  Video,
} from "lucide-react";
import {
  CourseJumpBar,
  type CourseJumpOption,
  type CourseJumpTarget,
} from "@/components/learning/course-jump-bar";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/panel-ui";
import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

export type CourseWorkspaceTab =
  | "settings"
  | "content"
  | "lessons"
  | "students"
  | "categories"
  | "instructors";

export type CourseWorkspaceInfo = {
  id: string;
  title: string;
  slug: string;
  status: string;
  thumbnailUrl?: string | null;
  categoryName?: string | null;
  instructorName?: string | null;
  moduleCount?: number;
  lessonCount?: number;
  enrollmentCount?: number;
  isFinished?: boolean;
};

const ACTIVE_TAB_STYLE = {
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

function mapTabToJumpTarget(tab: CourseWorkspaceTab): CourseJumpTarget {
  if (tab === "students") return "enrollments";
  return tab;
}

export function CourseWorkspaceBanner({
  course,
  activeTab,
  locale,
  showAssignmentsTab = false,
  allCoursesHref,
  switchCourses,
  settingsLabel,
  contentLabel,
  lessonsLabel,
  studentsLabel,
  categoriesLabel,
  instructorsLabel,
}: {
  course: CourseWorkspaceInfo;
  activeTab: CourseWorkspaceTab;
  locale: Locale;
  showAssignmentsTab?: boolean;
  allCoursesHref?: string;
  switchCourses?: CourseJumpOption[];
  settingsLabel?: string;
  contentLabel?: string;
  lessonsLabel?: string;
  studentsLabel?: string;
  categoriesLabel?: string;
  instructorsLabel?: string;
}) {
  const isBn = locale === "bn";

  const metaParts: string[] = [];
  if (course.categoryName) metaParts.push(course.categoryName);
  if (course.instructorName) metaParts.push(course.instructorName);
  if (typeof course.moduleCount === "number") {
    metaParts.push(
      isBn
        ? `${course.moduleCount} মডিউল`
        : `${course.moduleCount} module${course.moduleCount === 1 ? "" : "s"}`,
    );
  }
  if (typeof course.lessonCount === "number") {
    metaParts.push(
      isBn
        ? `${course.lessonCount} পাঠ`
        : `${course.lessonCount} lesson${course.lessonCount === 1 ? "" : "s"}`,
    );
  }
  if (typeof course.enrollmentCount === "number") {
    metaParts.push(
      isBn
        ? `${course.enrollmentCount} শিক্ষার্থী`
        : `${course.enrollmentCount} student${course.enrollmentCount === 1 ? "" : "s"}`,
    );
  }

  const tabs: Array<{
    key: CourseWorkspaceTab;
    label: string;
    href: string;
    icon: typeof Settings2;
  }> = [
    {
      key: "settings",
      label: settingsLabel ?? (isBn ? "কোর্স সেটিংস" : "Course settings"),
      href: `/admin/learning/courses/${course.id}`,
      icon: Settings2,
    },
    {
      key: "content",
      label: contentLabel ?? (isBn ? "কনটেন্ট ম্যানেজ করুন" : "Manage content"),
      href: `/admin/learning/courses/content?courseId=${course.id}`,
      icon: Video,
    },
    {
      key: "lessons",
      label: lessonsLabel ?? (isBn ? "পাঠসমূহ ম্যানেজ করুন" : "Manage lessons"),
      href: `/admin/learning/courses/lessons?courseId=${course.id}`,
      icon: PlaySquare,
    },
    {
      key: "students",
      label: studentsLabel ?? (isBn ? "শিক্ষার্থীরা" : "Students"),
      href: `/admin/learning/enrollments?courseId=${course.id}`,
      icon: Users,
    },
    {
      key: "categories",
      label: categoriesLabel ?? (isBn ? "ক্যাটাগরি" : "Categories"),
      href: `/admin/learning/courses/categories?courseId=${course.id}`,
      icon: FolderTree,
    },
    {
      key: "instructors",
      label: instructorsLabel ?? (isBn ? "প্রশিক্ষক" : "Instructors"),
      href: `/admin/learning/courses/instructors?courseId=${course.id}`,
      icon: GraduationCap,
    },
  ];

  return (
    <section
      aria-label={isBn ? "বর্তমানে সম্পাদনাধীন কোর্স" : "Currently editing course"}
      className="overflow-hidden rounded-2xl border border-emerald-200/85 bg-card shadow-xs dark:border-emerald-900/60"
    >
      {/* Active Course Identity Strip */}
      <div className="flex flex-col gap-4 border-b border-emerald-200/70 bg-gradient-to-r from-[#edf9f3] via-card to-card p-4 lg:flex-row lg:items-center lg:justify-between dark:border-emerald-900/50 dark:from-emerald-950/35">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="aspect-video w-20 shrink-0 overflow-hidden rounded-xl border border-emerald-200/80 bg-secondary sm:w-24 dark:border-emerald-900/60">
            {course.thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                alt={course.title}
                className="h-full w-full object-cover"
                src={course.thumbnailUrl}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[#0c2e28]/90 text-emerald-100">
                <BookOpen className="size-5" />
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0c2e28] px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-white dark:bg-emerald-700">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-300" />
                {isBn ? "বর্তমানে সম্পাদনা করছেন" : "Currently editing"}
              </span>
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
              {course.isFinished ? (
                <Badge variant="success">{isBn ? "কোর্স সমাপ্ত" : "Course finished"}</Badge>
              ) : null}
            </div>

            <h2 className="truncate font-[family-name:var(--font-display-stack)] text-[17px] font-bold tracking-tight text-foreground sm:text-[18.5px]">
              {course.title}
            </h2>

            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-muted-foreground">
              {metaParts.length > 0 ? <span>{metaParts.join(" · ")}</span> : null}
              <code className="rounded bg-secondary/80 px-1.5 py-0.5 font-mono text-[11px] text-foreground/80">
                /courses/{course.slug}
              </code>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {switchCourses && switchCourses.length > 1 ? (
            <CourseJumpBar
              compact
              courses={switchCourses}
              locale={locale}
              selectedCourseId={course.id}
              targetRoute={mapTabToJumpTarget(activeTab)}
            />
          ) : null}
          {course.status === "PUBLISHED" ? (
            <Link
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-[12px] font-semibold text-foreground transition-colors hover:bg-secondary"
              href={`/courses/${course.slug}`}
              target="_blank"
            >
              <ExternalLink className="size-3.5" />
              <span>{isBn ? "পাবলিক পেজ" : "Live page"}</span>
            </Link>
          ) : null}
          {allCoursesHref ? (
            <Link
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              href={allCoursesHref}
            >
              <ArrowLeft className="size-3.5" />
              <span>{isBn ? "সব কোর্স দেখুন" : "View all"}</span>
            </Link>
          ) : null}
        </div>
      </div>

      {/* Persistent Course Workspace Tab Bar */}
      <nav
        aria-label={isBn ? "কোর্স ওয়ার্কস্পেস নেভিগেশন" : "Course workspace navigation"}
        className="flex flex-wrap items-center gap-1.5 bg-card p-2"
      >
        {tabs.map((tab) => {
          const IconComponent = tab.icon;
          const isActive = tab.key === activeTab;
          return (
            <Link
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "inline-flex h-8.5 items-center gap-1.5 rounded-lg px-3.5 text-[12.5px] transition-colors",
                isActive
                  ? "font-semibold shadow-xs"
                  : "font-medium text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
              href={tab.href}
              key={tab.key}
              style={isActive ? ACTIVE_TAB_STYLE : undefined}
            >
              <IconComponent className="size-3.5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}

        {showAssignmentsTab ? (
          <Link
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg px-3.5 text-[12.5px] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            href={`/admin/learning/assignments?courseId=${course.id}`}
          >
            <ClipboardList className="size-3.5" />
            <span>{isBn ? "অ্যাসাইনমেন্ট" : "Assignments"}</span>
          </Link>
        ) : null}
      </nav>
    </section>
  );
}
