import { ButtonLink, EmptyState, ManagementSearch, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; q?: string; courseId?: string }>;
}) {
  await requirePermission("learning.courses.lesson.manage", "/admin/learning/courses/content");
  const query = await searchParams;
  const q = (query.q ?? "").trim().slice(0, 120).toLowerCase();

  const courses = await db.course.findMany({
    where: { status: { not: "ARCHIVED" } },
    select: { id: true, title: true, status: true },
    orderBy: { title: "asc" },
    take: 200,
  });
  const selectedCourseId = courses.some((course) => course.id === query.courseId)
    ? query.courseId ?? ""
    : courses[0]?.id ?? "";
  const course = selectedCourseId
    ? await db.course.findUnique({
        where: { id: selectedCourseId },
        include: {
          modules: {
            include: { lessons: { orderBy: { position: "asc" } } },
            orderBy: { position: "asc" },
          },
        },
      })
    : null;

  const lessons = (course?.modules.flatMap((module) => module.lessons.map((lesson) => ({ lesson, module }))) ?? [])
    .filter(({ lesson, module }) => !q || [lesson.title, lesson.titleBn, lesson.slug, module.title]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(q)));

  return (
    <div className="admin-page management-mode-stack">
      <PageHeader
        eyebrow="Learning content"
        title="Content"
        description="Manage module structure and lesson body/media separately from lesson metadata."
        actions={<ButtonLink href={`/admin/learning/courses/lessons${selectedCourseId ? `?courseId=${selectedCourseId}` : ""}`} variant="secondary">Open lessons</ButtonLink>}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {!courses.length || !course ? (
        <EmptyState
          icon="learning"
          title="No course available"
          description="Create a course before adding modules and lesson content."
          action={<ButtonLink href="/admin/learning/courses/create">Create course</ButtonLink>}
        />
      ) : (
        <>
          <SectionCard title="Content workspace" description="Choose one course. Search is limited to lessons inside that course.">
            <ManagementSearch
              action="/admin/learning/courses/content"
              filterCount={1}
              hasActiveFilters={Boolean(selectedCourseId)}
              placeholder="Search lesson or module"
              query={query.q ?? ""}
              resultLabel={`${lessons.length} lesson${lessons.length === 1 ? "" : "s"}`}
            >
              <select aria-label="Choose course content" className="management-filter-control" defaultValue={selectedCourseId} name="courseId">
                {courses.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </ManagementSearch>
          </SectionCard>

          <SectionCard
            title="Module structure"
            description={`${course.modules.length} module${course.modules.length === 1 ? "" : "s"} in ${course.title}`}
          >
            <div className="managed-record-list">
              {course.modules.map((module) => (
                <details className="managed-record" key={module.id}>
                  <summary>
                    <span><strong>{module.position}. {module.title}{module.titleBn ? ` / ${module.titleBn}` : ""}</strong><small>{module.lessons.length} lesson(s)</small></span>
                    <StatusBadge tone={module.isPublished ? "success" : "neutral"}>{module.isPublished ? "PUBLISHED" : "HIDDEN"}</StatusBadge>
                  </summary>
                  <form action={`/api/admin/learning/modules/${module.id}`} className="panel-form managed-record-form" method="post">
                    <input name="courseId" type="hidden" value={course.id} />
                    <input name="returnTo" type="hidden" value={`/admin/learning/courses/content?courseId=${course.id}`} />
                    <div className="panel-form-grid">
                      <label>Title (English)<input defaultValue={module.title} maxLength={160} name="title" required /></label>
                      <label>শিরোনাম (বাংলা)<input defaultValue={module.titleBn ?? ""} maxLength={160} name="titleBn" /></label>
                      <label>Position<input defaultValue={module.position} min="1" max="1000" name="position" type="number" /></label>
                      <label>Visibility<select defaultValue={module.isPublished ? "true" : "false"} name="isPublished"><option value="true">Published</option><option value="false">Hidden</option></select></label>
                      <label className="form-span-2">Description (English)<textarea defaultValue={module.description ?? ""} maxLength={1000} name="description" rows={2} /></label>
                      <label className="form-span-2">বিবরণ (বাংলা)<textarea defaultValue={module.descriptionBn ?? ""} maxLength={1000} name="descriptionBn" rows={2} /></label>
                    </div>
                    <button className="ui-button ui-button-secondary" type="submit">Save module</button>
                  </form>
                </details>
              ))}
            </div>
            <form action="/api/admin/learning/modules" className="panel-form learning-content-add-module" method="post">
              <input name="courseId" type="hidden" value={course.id} />
              <input name="returnTo" type="hidden" value={`/admin/learning/courses/content?courseId=${course.id}`} />
              <div className="panel-form-grid">
                <label>New module title (English)<input maxLength={160} name="title" required /></label>
                <label>নতুন মডিউলের শিরোনাম (বাংলা)<input maxLength={160} name="titleBn" /></label>
                <label>Position<input defaultValue={course.modules.length + 1} min="1" max="1000" name="position" type="number" /></label>
                <label className="form-span-2">Description (English)<textarea maxLength={1000} name="description" rows={2} /></label>
                <label className="form-span-2">বিবরণ (বাংলা)<textarea maxLength={1000} name="descriptionBn" rows={2} /></label>
              </div>
              <button className="ui-button ui-button-primary" type="submit">Add module</button>
            </form>
          </SectionCard>

          <SectionCard title="Lesson content" description="Edit summaries, written content, video links and documents. Lesson order/type/visibility stays in Lessons.">
            <div className="managed-record-list learning-content-list">
              {lessons.map(({ lesson, module }) => {
                const contentReady = Boolean(lesson.content || lesson.contentBn || lesson.videoUrl || lesson.documentUrl);
                return (
                  <details className="managed-record" key={lesson.id}>
                    <summary>
                      <span><strong>{lesson.title}{lesson.titleBn ? ` / ${lesson.titleBn}` : ""}</strong><small>{module.title} · {lesson.type}</small></span>
                      <StatusBadge tone={contentReady ? "success" : "warning"}>{contentReady ? "CONTENT READY" : "NEEDS CONTENT"}</StatusBadge>
                    </summary>
                    <form action={`/api/admin/learning/lessons/${lesson.id}`} className="panel-form managed-record-form" method="post">
                      <input name="intent" type="hidden" value="content" />
                      <input name="courseId" type="hidden" value={course.id} />
                      <input name="moduleId" type="hidden" value={module.id} />
                      <input name="returnTo" type="hidden" value={`/admin/learning/courses/content?courseId=${course.id}`} />
                      <div className="panel-form-grid">
                        <label className="form-span-2">Summary (English)<textarea defaultValue={lesson.summary ?? ""} maxLength={1000} name="summary" rows={2} /></label>
                        <label className="form-span-2">সারসংক্ষেপ (বাংলা)<textarea defaultValue={lesson.summaryBn ?? ""} maxLength={1000} name="summaryBn" rows={2} /></label>
                        <label className="form-span-2">Content (English)<textarea defaultValue={lesson.content ?? ""} maxLength={20000} name="content" rows={7} /></label>
                        <label className="form-span-2">পাঠের বিষয়বস্তু (বাংলা)<textarea defaultValue={lesson.contentBn ?? ""} maxLength={20000} name="contentBn" rows={7} /></label>
                        <label>Video URL<input defaultValue={lesson.videoUrl ?? ""} maxLength={1000} name="videoUrl" type="url" /></label>
                        <label>Document URL<input defaultValue={lesson.documentUrl ?? ""} maxLength={1000} name="documentUrl" type="url" /></label>
                      </div>
                      <button className="ui-button ui-button-secondary" type="submit">Save content</button>
                    </form>
                  </details>
                );
              })}
              {!lessons.length ? <p>No lesson matches this content search.</p> : null}
            </div>
          </SectionCard>
        </>
      )}
    </div>
  );
}
