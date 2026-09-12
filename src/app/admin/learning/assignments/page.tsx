import Link from "next/link";
import { ManagementModeTabs, ManagementSearch, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const assignmentStatuses = new Set(["DRAFT", "PUBLISHED", "ARCHIVED"]);

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; q?: string; view?: string; status?: string; courseId?: string }>;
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
            ...(status ? { status: status as "DRAFT" | "PUBLISHED" | "ARCHIVED" } : { status: { not: "ARCHIVED" } }),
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
    db.course.findMany({ where: { status: { not: "ARCHIVED" } }, select: { id: true, title: true }, orderBy: { title: "asc" }, take: 200 }),
    mode === "add"
      ? db.courseModule.findMany({ where: { course: { status: { not: "ARCHIVED" } } }, include: { course: { select: { title: true } } }, orderBy: [{ position: "asc" }, { title: "asc" }], take: 500 })
      : Promise.resolve([]),
    mode === "add"
      ? db.courseLesson.findMany({ where: { module: { course: { status: { not: "ARCHIVED" } } } }, include: { module: { include: { course: { select: { title: true } } } } }, orderBy: [{ position: "asc" }, { title: "asc" }], take: 1000 })
      : Promise.resolve([]),
  ]);

  return (
    <div className="admin-page management-mode-stack">
      <PageHeader eyebrow="Learning" title="Assignments" description="Create practical work, receive student submissions, and review scores and feedback." />
      <ManagementModeTabs addLabel="Add assignment" baseHref="/admin/learning/assignments" dataLabel="Assignments" mode={mode} />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <SectionCard title="Assignment data">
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
              {courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
            </select>
          </ManagementSearch>
          <div className="compact-list">
            {assignments.map((assignment) => (
              <div key={assignment.id}>
                <strong><Link href={`/admin/learning/assignments/${assignment.id}`}>{assignment.title}</Link></strong>
                <span>
                  {assignment.course.title}
                  {assignment.module ? ` · ${assignment.module.title}` : ""}
                  {assignment.lesson ? ` · ${assignment.lesson.title}` : ""}
                  {` · ${assignment._count.submissions} submission(s)`}
                </span>
                <StatusBadge tone={assignment.status === "PUBLISHED" ? "success" : assignment.status === "ARCHIVED" ? "neutral" : "warning"}>{assignment.status}</StatusBadge>
              </div>
            ))}
            {!assignments.length ? <p>No assignment matches this search.</p> : null}
          </div>
        </SectionCard>
      ) : (
        <SectionCard title="Add assignment" description="A module or lesson link is optional. Course ownership is validated when the assignment is saved.">
          <form action="/api/admin/learning/assignments" className="panel-form" method="post">
            <div className="form-grid two">
              <label>Course<select name="courseId" required><option value="">Choose course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
              <label>Module (optional)<select name="moduleId"><option value="">Course-wide assignment</option>{modules.map((module) => <option key={module.id} value={module.id}>{module.course.title} · {module.title}</option>)}</select></label>
              <label className="span-2">Lesson (optional)<select name="lessonId"><option value="">No lesson link</option>{lessons.map((lesson) => <option key={lesson.id} value={lesson.id}>{lesson.module.course.title} · {lesson.module.title} · {lesson.title}</option>)}</select></label>
              <label className="span-2">Title<input maxLength={180} name="title" required /></label>
              <label className="span-2">Instructions<textarea maxLength={12000} name="description" required rows={8} /></label>
              <label>Due date<input name="dueAt" type="datetime-local" /></label>
              <label>Position<input defaultValue="10" min="0" name="position" type="number" /></label>
              <label>Maximum score<input defaultValue="100" min="1" max="1000" name="maxScore" type="number" /></label>
              <label>Passing score<input defaultValue="60" min="0" max="1000" name="passingScore" type="number" /></label>
              <label>Maximum attempts<input defaultValue="3" min="1" max="20" name="maxAttempts" type="number" /></label>
              <label>Required<select defaultValue="true" name="isRequired"><option value="true">Required</option><option value="false">Optional</option></select></label>
              <label>Text submission<select defaultValue="true" name="allowText"><option value="true">Allowed</option><option value="false">Disabled</option></select></label>
              <label>File submission<select defaultValue="true" name="allowFile"><option value="true">Allowed</option><option value="false">Disabled</option></select></label>
            </div>
            <button className="ui-button ui-button-primary" type="submit">Create assignment</button>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
