import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CourseJumpBar } from "@/components/learning/course-jump-bar";
import { CourseWorkspaceBanner } from "@/components/learning/course-workspace-banner";
import {
  ManagementModeTabs,
  ManagementSearch,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { localizedText } from "@/lib/i18n/content";
import { getLocale } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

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
  const session = await requirePermission(
    "learning.courses.course.edit",
    "/admin/learning/courses/categories",
  );
  const locale = await getLocale();
  const isBn = locale === "bn";
  const query = await searchParams;
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = ["ACTIVE", "INACTIVE"].includes(query.status ?? "") ? query.status ?? "" : "";
  const courseId = (query.courseId ?? "").trim();

  const [rawCategories, courses, selectedCourse] = await Promise.all([
    mode === "data"
      ? db.courseCategory.findMany({
          where: q
            ? {
                OR: [
                  { name: { contains: q, mode: "insensitive" } },
                  { nameBn: { contains: q, mode: "insensitive" } },
                  { slug: { contains: q, mode: "insensitive" } },
                ],
              }
            : undefined,
          include: {
            _count: { select: { courses: true } },
            courses: {
              where: { status: { not: "ARCHIVED" } },
              select: { id: true, title: true, titleBn: true, status: true },
              orderBy: { updatedAt: "desc" },
              take: 6,
            },
          },
          orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
          take: 200,
        })
      : Promise.resolve([]),
    db.course.findMany({
      where: { status: { not: "ARCHIVED" } },
      select: { id: true, title: true, titleBn: true, status: true },
      orderBy: { updatedAt: "desc" },
      take: 200,
    }),
    courseId
      ? db.course.findUnique({
          where: { id: courseId },
          include: {
            category: true,
            instructor: true,
            modules: { select: { id: true, _count: { select: { lessons: true } } } },
            _count: { select: { enrollments: true } },
          },
        })
      : Promise.resolve(null),
  ]);

  const categories = rawCategories.filter(
    (item) => !status || (status === "ACTIVE" ? item.isActive : !item.isActive),
  );

  const switchCourses = courses.map((item) => ({
    id: item.id,
    title: localizedText(locale, item.title, item.titleBn),
    status: item.status,
  }));

  const selectedCourseTitle = selectedCourse
    ? localizedText(locale, selectedCourse.title, selectedCourse.titleBn)
    : "";
  const selectedCourseLessonCount = selectedCourse
    ? selectedCourse.modules.reduce((sum, mod) => sum + mod._count.lessons, 0)
    : 0;
  const dataHref = selectedCourse
    ? `/admin/learning/courses/categories?courseId=${selectedCourse.id}`
    : "/admin/learning/courses/categories";
  const addHref = selectedCourse
    ? `/admin/learning/courses/categories?courseId=${selectedCourse.id}&view=add`
    : "/admin/learning/courses/categories?view=add";

  return (
    <div className="admin-page management-mode-stack space-y-6">
      <PageHeader
        breadcrumbs={
          selectedCourse
            ? [
                { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
                { label: isBn ? "কোর্সসমূহ" : "Courses", href: "/admin/learning/courses" },
                { label: selectedCourseTitle, href: `/admin/learning/courses/${selectedCourse.id}` },
                { label: isBn ? "ক্যাটাগরি" : "Categories" },
              ]
            : [
                { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
                { label: isBn ? "কোর্সসমূহ" : "Courses", href: "/admin/learning/courses" },
                { label: isBn ? "ক্যাটাগরি" : "Categories" },
              ]
        }
        eyebrow={isBn ? "লার্নিং ক্যাটালগ" : "Learning catalog"}
        title={
          selectedCourse
            ? isBn
              ? `${selectedCourseTitle} — ক্যাটাগরি`
              : `${selectedCourseTitle} — Categories`
            : isBn
              ? "কোর্স ক্যাটাগরি"
              : "Course categories"
        }
        description={
          isBn
            ? "কোর্সের ক্যাটাগরি পরিচালনা করুন এবং সরাসরি যেকোনো কোর্স ওয়ার্কস্পেসে যান।"
            : "Keep course taxonomy organized and jump directly to each related course workspace."
        }
      />

      {selectedCourse ? (
        <CourseWorkspaceBanner
          activeTab="categories"
          allCoursesHref="/admin/learning/courses/categories"
          course={{
            id: selectedCourse.id,
            title: selectedCourseTitle,
            slug: selectedCourse.slug,
            status: selectedCourse.status,
            thumbnailUrl: selectedCourse.thumbnailUrl,
            categoryName: localizedText(locale, selectedCourse.category.name, selectedCourse.category.nameBn),
            instructorName: selectedCourse.instructor
              ? localizedText(locale, selectedCourse.instructor.name, selectedCourse.instructor.nameBn)
              : isBn
                ? "হলি লাইফ একাডেমি"
                : "Holy Life Academy",
            moduleCount: selectedCourse.modules.length,
            lessonCount: selectedCourseLessonCount,
            enrollmentCount: selectedCourse._count.enrollments,
            isFinished: selectedCourse.isFinished,
          }}
          locale={locale}
          showAssignmentsTab={!session.user.isSuperAdmin}
          switchCourses={switchCourses}
        />
      ) : (
        <CourseJumpBar courses={switchCourses} locale={locale} targetRoute="categories" />
      )}

      <ManagementModeTabs
        addHref={addHref}
        addLabel={isBn ? "ক্যাটাগরি যোগ করুন" : "Add category"}
        baseHref="/admin/learning/courses/categories"
        dataHref={dataHref}
        dataLabel={isBn ? "ক্যাটাগরি" : "Categories"}
        mode={mode}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <SectionCard
          title={isBn ? "ক্যাটাগরি তালিকা" : "Category data"}
          description={
            isBn
              ? `${categories.length} টি ক্যাটাগরি রেকর্ড`
              : `${categories.length} category record${categories.length === 1 ? "" : "s"}`
          }
        >
          <ManagementSearch
            action="/admin/learning/courses/categories"
            filterCount={1}
            hasActiveFilters={Boolean(status)}
            placeholder={isBn ? "ক্যাটাগরির নাম বা স্লাগ খুঁজুন" : "Search category name or slug"}
            query={q}
            resultLabel={isBn ? `${categories.length} টি দেখানো হচ্ছে` : `${categories.length} shown`}
          >
            <select
              aria-label={isBn ? "স্ট্যাটাস দিয়ে ফিল্টার" : "Filter categories by status"}
              className="management-filter-control"
              defaultValue={status}
              name="status"
            >
              <option value="">{isBn ? "সব স্ট্যাটাস" : "All statuses"}</option>
              <option value="ACTIVE">{isBn ? "সক্রিয়" : "Active"}</option>
              <option value="INACTIVE">{isBn ? "নিষ্ক্রিয়" : "Inactive"}</option>
            </select>
          </ManagementSearch>
          <div className="managed-record-list mt-3 space-y-2">
            {categories.map((item) => {
              const displayName = localizedText(locale, item.name, item.nameBn);
              const isAssigned = selectedCourse?.categoryId === item.id;
              return (
                <details
                  className={
                    isAssigned
                      ? "managed-record rounded-xl border border-emerald-400 bg-emerald-50/30 dark:border-emerald-700 dark:bg-emerald-950/20"
                      : "managed-record rounded-xl border border-border bg-card"
                  }
                  key={item.id}
                >
                  <summary className="px-4 py-3">
                    <span>
                      <strong>{displayName}</strong>
                      <small>
                        /{item.slug} ·{" "}
                        {isBn
                          ? `${item._count.courses} টি কোর্স`
                          : `${item._count.courses} course${item._count.courses === 1 ? "" : "s"}`}
                      </small>
                    </span>
                    <span className="managed-record-status-group">
                      {isAssigned ? (
                        <StatusBadge tone="success">
                          {isBn ? "এই কোর্সে যুক্ত" : "ASSIGNED TO COURSE"}
                        </StatusBadge>
                      ) : null}
                      <StatusBadge tone={item.isActive ? "success" : "neutral"}>
                        {item.isActive
                          ? isBn ? "সক্রিয়" : "ACTIVE"
                          : isBn ? "নিষ্ক্রিয়" : "INACTIVE"}
                      </StatusBadge>
                    </span>
                  </summary>

                  <div className="space-y-4 border-t border-border p-4">
                    {/* Related Courses Strip */}
                    {item.courses.length > 0 ? (
                      <div className="rounded-xl border border-border/80 bg-muted/30 p-3">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                            {isBn ? "সম্পর্কিত কোর্সসমূহ" : "Related courses"}
                          </span>
                          <Link
                            className="text-[11.5px] font-semibold text-teal-700 hover:underline dark:text-teal-300"
                            href={`/admin/learning/courses?categoryId=${item.id}`}
                          >
                            {isBn ? "সব কোর্স দেখুন →" : "Filter in courses →"}
                          </Link>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {item.courses.map((course) => (
                            <Link
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-[12px] font-medium text-foreground transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-800 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-200"
                              href={`/admin/learning/courses/${course.id}`}
                              key={course.id}
                            >
                              <span>{localizedText(locale, course.title, course.titleBn)}</span>
                              <ArrowRight className="size-3 opacity-60" />
                            </Link>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    <form
                      action={`/api/admin/learning/categories/${item.id}`}
                      className="panel-form managed-record-form space-y-4"
                      key={`cat-edit-${locale}-${item.id}`}
                      method="post"
                    >
                      <div className="panel-form-grid">
                        {isBn ? (
                          <label>
                            নাম
                            <input defaultValue={item.nameBn ?? ""} maxLength={100} name="nameBn" required />
                          </label>
                        ) : (
                          <label>
                            Name
                            <input defaultValue={item.name} maxLength={100} name="name" required />
                          </label>
                        )}
                        <label>
                          {isBn ? "স্লাগ" : "Slug"}
                          <input defaultValue={item.slug} maxLength={120} name="slug" required />
                        </label>
                        <label>
                          {isBn ? "প্রদর্শন ক্রম" : "Display order"}
                          <input defaultValue={item.displayOrder} max={100000} min={0} name="displayOrder" type="number" />
                        </label>
                        {isBn ? (
                          <label className="form-span-2">
                            বর্ণনা
                            <textarea defaultValue={item.descriptionBn ?? ""} maxLength={500} name="descriptionBn" rows={3} />
                          </label>
                        ) : (
                          <label className="form-span-2">
                            Description
                            <textarea defaultValue={item.description ?? ""} maxLength={500} name="description" rows={3} />
                          </label>
                        )}
                      </div>
                      <label className="form-checkbox">
                        <input defaultChecked={item.isActive} name="isActive" type="checkbox" value="true" />
                        <span>{isBn ? "সক্রিয় রাখুন" : "Active"}</span>
                      </label>
                      <button className="ui-button ui-button-secondary" type="submit">
                        {isBn ? "ক্যাটাগরি আপডেট করুন" : "Update category"}
                      </button>
                    </form>
                  </div>
                </details>
              );
            })}
            {!categories.length ? (
              <p className="text-xs text-muted-foreground">
                {isBn ? "এই অনুসন্ধানে কোনো ক্যাটাগরি পাওয়া যায়নি।" : "No category matches this search."}
              </p>
            ) : null}
          </div>
        </SectionCard>
      ) : (
        <SectionCard
          title={isBn ? "নতুন ক্যাটাগরি যোগ করুন" : "Add category"}
          description={
            isBn ? "কোর্সের জন্য একটি পুনর্ব্যবহারযোগ্য ক্যাটাগরি তৈরি করুন।" : "Create one reusable course category."
          }
        >
          <form
            action="/api/admin/learning/categories"
            className="panel-form space-y-4"
            key={`cat-create-${locale}`}
            method="post"
          >
            <div className="panel-form-grid">
              {isBn ? (
                <label>
                  নাম *
                  <input maxLength={100} name="nameBn" required />
                </label>
              ) : (
                <label>
                  Name *
                  <input maxLength={100} name="name" required />
                </label>
              )}
              <label>
                {isBn ? "স্লাগ" : "Slug"}
                <input maxLength={120} name="slug" placeholder="healthy-living" />
              </label>
              <label>
                {isBn ? "প্রদর্শন ক্রম" : "Display order"}
                <input defaultValue={0} max={100000} min={0} name="displayOrder" type="number" />
              </label>
              {isBn ? (
                <label className="form-span-2">
                  বর্ণনা
                  <textarea maxLength={500} name="descriptionBn" rows={3} />
                </label>
              ) : (
                <label className="form-span-2">
                  Description
                  <textarea maxLength={500} name="description" rows={3} />
                </label>
              )}
            </div>
            <label className="form-checkbox">
              <input defaultChecked name="isActive" type="checkbox" value="true" />
              <span>{isBn ? "সক্রিয় রাখুন" : "Keep active"}</span>
            </label>
            <button
              className="inline-flex h-10 items-center justify-center rounded-xl border px-5 text-sm font-semibold shadow-xs hover:opacity-95"
              style={TEAL_BUTTON_STYLE}
              type="submit"
            >
              {isBn ? "ক্যাটাগরি তৈরি করুন" : "Create category"}
            </button>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
