import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { Card } from "@/components/ui/card";
import {
  ManagementModeTabs,
  ManagementSearch,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const assignmentStatuses = new Set(["DRAFT", "PUBLISHED", "ARCHIVED"]);

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    success?: string;
    q?: string;
    view?: string;
    status?: string;
    courseId?: string;
  }>;
}) {
  await requirePermission("learning.assessments.assignment.manage", "/admin/learning/assignments");
  const query = await searchParams;
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = assignmentStatuses.has(query.status ?? "") ? query.status ?? "" : "";
  const courseId = query.courseId ?? "";

  const [assignments, courses, modules, lessons] = await Promise.all([
    mode === "data"
      ? db.courseAssignment.findMany({
          where: {
            ...(status
              ? { status: status as "DRAFT" | "PUBLISHED" | "ARCHIVED" }
              : { status: { not: "ARCHIVED" } }),
            ...(courseId ? { courseId } : {}),
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: "insensitive" } },
                    { description: { contains: q, mode: "insensitive" } },
                    { course: { title: { contains: q, mode: "insensitive" } } },
                  ],
                }
              : {}),
          },
          include: {
            course: { select: { title: true } },
            module: { select: { title: true } },
            lesson: { select: { title: true } },
            _count: { select: { submissions: true } },
          },
          orderBy: [{ updatedAt: "desc" }, { position: "asc" }],
          take: 200,
        })
      : Promise.resolve([]),
    db.course.findMany({
      where: { status: { not: "ARCHIVED" } },
      select: { id: true, title: true },
      orderBy: { title: "asc" },
      take: 200,
    }),
    mode === "add"
      ? db.courseModule.findMany({
          where: { course: { status: { not: "ARCHIVED" } } },
          include: { course: { select: { title: true } } },
          orderBy: [{ position: "asc" }, { title: "asc" }],
          take: 500,
        })
      : Promise.resolve([]),
    mode === "add"
      ? db.courseLesson.findMany({
          where: { module: { course: { status: { not: "ARCHIVED" } } } },
          include: { module: { include: { course: { select: { title: true } } } } },
          orderBy: [{ position: "asc" }, { title: "asc" }],
          take: 1000,
        })
      : Promise.resolve([]),
  ]);

  return (
    <div className="admin-page management-mode-stack space-y-6">
      <PageHeader
        eyebrow="Learning"
        title="Assignments"
        description="Create practical work, receive student submissions, and review scores and feedback."
      />
      <ManagementModeTabs
        addLabel="Add assignment"
        baseHref="/admin/learning/assignments"
        dataLabel="Assignments"
        mode={mode}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <SectionCard
          title="Assignment data"
          description={`${assignments.length} assignment record${assignments.length === 1 ? "" : "s"}`}
        >
          <ManagementSearch
            action="/admin/learning/assignments"
            filterCount={2}
            hasActiveFilters={Boolean(status || courseId)}
            placeholder="Search assignment or course"
            query={q}
            resultLabel={`${assignments.length} shown`}
          >
            <select aria-label="Filter assignments by status" className="management-filter-control" defaultValue={status} name="status">
              <option value="">Active assignment statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </select>
            <select aria-label="Filter assignments by course" className="management-filter-control" defaultValue={courseId} name="courseId">
              <option value="">All courses</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </ManagementSearch>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {assignments.map((assignment) => (
              <Card
                className="flex items-start justify-between gap-3 border-border bg-card p-4 transition-colors hover:border-teal-500/60"
                key={assignment.id}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                    <ClipboardList className="size-4" />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <Link
                      className="block truncate text-sm font-semibold text-foreground hover:text-teal-700 dark:hover:text-teal-300"
                      href={`/admin/learning/assignments/${assignment.id}`}
                    >
                      {assignment.title}
                    </Link>
                    <span className="block truncate text-xs text-muted-foreground">
                      {assignment.course.title}
                      {assignment.module ? ` · ${assignment.module.title}` : ""}
                      {assignment.lesson ? ` · ${assignment.lesson.title}` : ""}
                    </span>
                    <span className="inline-block rounded bg-secondary px-2 py-0.5 text-[11px] font-medium text-foreground">
                      {assignment._count.submissions} submission{assignment._count.submissions === 1 ? "" : "s"}
                    </span>
                  </div>
                </div>
                <StatusBadge
                  tone={
                    assignment.status === "PUBLISHED"
                      ? "success"
                      : assignment.status === "ARCHIVED"
                        ? "neutral"
                        : "warning"
                  }
                >
                  {assignment.status}
                </StatusBadge>
              </Card>
            ))}
            {!assignments.length ? (
              <p className="col-span-full py-6 text-center text-xs text-muted-foreground">
                No assignment matches this search.
              </p>
            ) : null}
          </div>
        </SectionCard>
      ) : (
        <SectionCard
          title="Add assignment"
          description="A module or lesson link is optional. Course ownership is validated when the assignment is saved."
        >
          <form action="/api/admin/learning/assignments" className="panel-form" method="post">
            <div className="form-grid two">
              <label>
                Course
                <select name="courseId" required>
                  <option value="">Choose course</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Module (optional)
                <select name="moduleId">
                  <option value="">Course-wide assignment</option>
                  {modules.map((module) => (
                    <option key={module.id} value={module.id}>
                      {module.course.title} · {module.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="span-2">
                Lesson (optional)
                <select name="lessonId">
                  <option value="">No lesson link</option>
                  {lessons.map((lesson) => (
                    <option key={lesson.id} value={lesson.id}>
                      {lesson.module.course.title} · {lesson.module.title} · {lesson.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="span-2">
                Title
                <input maxLength={180} name="title" required />
              </label>
              <label className="span-2">
                Instructions
                <textarea maxLength={12000} name="description" required rows={6} />
              </label>
              <label>
                Due date
                <input name="dueAt" type="datetime-local" />
              </label>
              <label>
                Position
                <input defaultValue="10" min="0" name="position" type="number" />
              </label>
              <label>
                Maximum score
                <input defaultValue="100" max="1000" min="1" name="maxScore" type="number" />
              </label>
              <label>
                Passing score
                <input defaultValue="60" max="1000" min="0" name="passingScore" type="number" />
              </label>
              <label>
                Maximum attempts
                <input defaultValue="3" max="20" min="1" name="maxAttempts" type="number" />
              </label>
              <label>
                Required
                <select defaultValue="true" name="isRequired">
                  <option value="true">Required</option>
                  <option value="false">Optional</option>
                </select>
              </label>
              <label>
                Text submission
                <select defaultValue="true" name="allowText">
                  <option value="true">Allowed</option>
                  <option value="false">Disabled</option>
                </select>
              </label>
              <label>
                File submission
                <select defaultValue="true" name="allowFile">
                  <option value="true">Allowed</option>
                  <option value="false">Disabled</option>
                </select>
              </label>
            </div>
            <button
              className="inline-flex h-10 items-center justify-center rounded-xl border px-6 text-sm font-semibold shadow-xs hover:opacity-95"
              style={TEAL_BUTTON_STYLE}
              type="submit"
            >
              Create assignment
            </button>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
