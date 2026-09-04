import { ManagementModeTabs, ManagementSearch, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const lessonTypes = ["VIDEO", "ARTICLE", "DOCUMENT", "LIVE"] as const;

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
  await requirePermission("learning.courses.lesson.manage", "/admin/learning/courses/lessons");
  const query = await searchParams;
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120).toLowerCase();
  const selectedType = lessonTypes.includes((query.type ?? "") as (typeof lessonTypes)[number]) ? query.type ?? "" : "";
  const selectedStatus = ["PUBLISHED", "HIDDEN"].includes(query.status ?? "") ? query.status ?? "" : "";

  const [rawLessons, courses] = await Promise.all([
    mode === "data"
      ? db.courseLesson.findMany({
          include: { module: { include: { course: { select: { id: true, title: true, status: true } } } } },
          orderBy: { updatedAt: "desc" },
          take: 300,
        })
      : Promise.resolve([]),
    db.course.findMany({
      where: { status: { not: "ARCHIVED" } },
      select: {
        id: true,
        title: true,
        modules: { select: { id: true, title: true, position: true }, orderBy: { position: "asc" } },
      },
      orderBy: { title: "asc" },
      take: 200,
    }),
  ]);

  const lessons = rawLessons.filter((lesson) => {
    const matchesQuery = !q || [lesson.title, lesson.titleBn, lesson.slug, lesson.module.title, lesson.module.course.title]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(q));
    const matchesCourse = !query.courseId || lesson.module.course.id === query.courseId;
    const matchesType = !selectedType || lesson.type === selectedType;
    const matchesStatus = !selectedStatus || (selectedStatus === "PUBLISHED" ? lesson.isPublished : !lesson.isPublished);
    return matchesQuery && matchesCourse && matchesType && matchesStatus;
  });

  const publishedCount = rawLessons.filter((lesson) => lesson.isPublished).length;
  const previewCount = rawLessons.filter((lesson) => lesson.isPreview).length;
  const contentReadyCount = rawLessons.filter((lesson) => Boolean(lesson.content || lesson.contentBn || lesson.videoUrl || lesson.documentUrl)).length;

  return (
    <div className="admin-page management-mode-stack">
      <PageHeader
        eyebrow="Learning curriculum"
        title="Lessons"
        description="Manage lesson identity, type, duration, order, visibility and preview access. Long-form lesson content is managed in Content."
      />
      <ManagementModeTabs
        addLabel="Add lesson"
        baseHref="/admin/learning/courses/lessons"
        dataLabel="Lessons"
        mode={mode}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <>
          <div className="metric-grid">
            <MetricCard icon="learning" label="Lessons" value={String(rawLessons.length)} helper="Loaded curriculum" tone="learning" />
            <MetricCard icon="globe" label="Published" value={String(publishedCount)} helper="Visible to learners" tone="success" />
            <MetricCard icon="eye" label="Public previews" value={String(previewCount)} helper="Preview enabled" tone="neutral" />
            <MetricCard icon="file" label="Content ready" value={String(contentReadyCount)} helper="Body or media added" tone="warning" />
          </div>
          <SectionCard title="Lesson directory" description={`${lessons.length} lesson record${lessons.length === 1 ? "" : "s"}`}>
            <ManagementSearch
              action="/admin/learning/courses/lessons"
              filterCount={3}
              hasActiveFilters={Boolean(query.courseId || selectedType || selectedStatus)}
              placeholder="Search lesson, module or course"
              query={query.q ?? ""}
              resultLabel={`${lessons.length} shown`}
            >
              <select aria-label="Filter lessons by course" className="management-filter-control" defaultValue={query.courseId ?? ""} name="courseId">
                <option value="">All courses</option>
                {courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
              </select>
              <select aria-label="Filter lessons by type" className="management-filter-control" defaultValue={selectedType} name="type">
                <option value="">All types</option>
                {lessonTypes.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
              <select aria-label="Filter lessons by visibility" className="management-filter-control" defaultValue={selectedStatus} name="status">
                <option value="">All visibility</option>
                <option value="PUBLISHED">Published</option>
                <option value="HIDDEN">Hidden</option>
              </select>
            </ManagementSearch>
            <div className="managed-record-list learning-lesson-directory">
              {lessons.map((lesson) => {
                const contentReady = Boolean(lesson.content || lesson.contentBn || lesson.videoUrl || lesson.documentUrl);
                return (
                  <details className="managed-record" key={lesson.id}>
                    <summary>
                      <span>
                        <strong>{lesson.title}{lesson.titleBn ? ` / ${lesson.titleBn}` : ""}</strong>
                        <small>{lesson.module.course.title} · {lesson.module.title} · {lesson.type} · {lesson.durationMinutes} min</small>
                      </span>
                      <span className="managed-record-status-group">
                        <StatusBadge tone={contentReady ? "info" : "warning"}>{contentReady ? "CONTENT READY" : "NEEDS CONTENT"}</StatusBadge>
                        <StatusBadge tone={lesson.isPublished ? "success" : "neutral"}>{lesson.isPublished ? "PUBLISHED" : "HIDDEN"}</StatusBadge>
                      </span>
                    </summary>
                    <form action={`/api/admin/learning/lessons/${lesson.id}`} className="panel-form managed-record-form" method="post">
                      <input name="intent" type="hidden" value="metadata" />
                      <input name="courseId" type="hidden" value={lesson.module.course.id} />
                      <input name="moduleId" type="hidden" value={lesson.moduleId} />
                      <input name="returnTo" type="hidden" value="/admin/learning/courses/lessons" />
                      <div className="panel-form-grid">
                        <label>Title (English)<input defaultValue={lesson.title} maxLength={180} name="title" required /></label>
                        <label>শিরোনাম (বাংলা)<input defaultValue={lesson.titleBn ?? ""} maxLength={180} name="titleBn" /></label>
                        <label>Type<select defaultValue={lesson.type} name="type">{lessonTypes.map((type) => <option key={type} value={type}>{type}</option>)}</select></label>
                        <label>Duration minutes<input defaultValue={lesson.durationMinutes} min="0" max="10000" name="durationMinutes" type="number" /></label>
                        <label>Position<input defaultValue={lesson.position} min="1" max="1000" name="position" type="number" /></label>
                        <label>Visibility<select defaultValue={lesson.isPublished ? "true" : "false"} name="isPublished"><option value="true">Published</option><option value="false">Hidden</option></select></label>
                        <label>Preview<select defaultValue={lesson.isPreview ? "true" : "false"} name="isPreview"><option value="false">Member only</option><option value="true">Public preview</option></select></label>
                      </div>
                      <button className="ui-button ui-button-secondary" type="submit">Save lesson metadata</button>
                    </form>
                  </details>
                );
              })}
              {!lessons.length ? <p>No lesson matches the current filters.</p> : null}
            </div>
          </SectionCard>
        </>
      ) : (
        <SectionCard title="Add lesson" description="Choose the target course module, then create lesson metadata. Add the lesson body or media later in Content.">
          <form action="/api/admin/learning/lessons" className="panel-form" method="post">
            <input name="returnTo" type="hidden" value="/admin/learning/courses/lessons" />
            <div className="panel-form-grid">
              <label className="form-span-2">Course / module
                <select name="moduleRef" required defaultValue="">
                  <option disabled value="">Select a module</option>
                  {courses.map((course) => (
                    <optgroup key={course.id} label={course.title}>
                      {course.modules.map((module) => <option key={module.id} value={`${course.id}::${module.id}`}>{module.position}. {module.title}</option>)}
                    </optgroup>
                  ))}
                </select>
              </label>
              <label>Lesson title (English)<input maxLength={180} name="title" required /></label>
              <label>পাঠের শিরোনাম (বাংলা)<input maxLength={180} name="titleBn" /></label>
              <label>Type<select defaultValue="VIDEO" name="type">{lessonTypes.map((type) => <option key={type} value={type}>{type}</option>)}</select></label>
              <label>Duration minutes<input defaultValue="10" min="0" max="10000" name="durationMinutes" type="number" /></label>
              <label>Position<input defaultValue="1" min="1" max="1000" name="position" type="number" /></label>
              <label>Visibility<select defaultValue="true" name="isPublished"><option value="true">Published</option><option value="false">Hidden</option></select></label>
              <label>Preview<select defaultValue="false" name="isPreview"><option value="false">Member only</option><option value="true">Public preview</option></select></label>
            </div>
            <button className="ui-button ui-button-primary" type="submit">Create lesson</button>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
