import Image from "next/image";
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
    "/admin/learning/courses/instructors",
  );
  const locale = await getLocale();
  const isBn = locale === "bn";
  const query = await searchParams;
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = ["ACTIVE", "INACTIVE"].includes(query.status ?? "") ? query.status ?? "" : "";
  const courseId = (query.courseId ?? "").trim();

  const [rawInstructors, courses, selectedCourse] = await Promise.all([
    mode === "data"
      ? db.instructorProfile.findMany({
          where: q
            ? {
                OR: [
                  { name: { contains: q, mode: "insensitive" } },
                  { nameBn: { contains: q, mode: "insensitive" } },
                  { slug: { contains: q, mode: "insensitive" } },
                  { title: { contains: q, mode: "insensitive" } },
                  { titleBn: { contains: q, mode: "insensitive" } },
                  { email: { contains: q, mode: "insensitive" } },
                  { phone: { contains: q, mode: "insensitive" } },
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
          orderBy: { name: "asc" },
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

  const instructors = rawInstructors.filter(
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
    ? `/admin/learning/courses/instructors?courseId=${selectedCourse.id}`
    : "/admin/learning/courses/instructors";
  const addHref = selectedCourse
    ? `/admin/learning/courses/instructors?courseId=${selectedCourse.id}&view=add`
    : "/admin/learning/courses/instructors?view=add";

  return (
    <div className="admin-page management-mode-stack space-y-6">
      <PageHeader
        breadcrumbs={
          selectedCourse
            ? [
                { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
                { label: isBn ? "কোর্সসমূহ" : "Courses", href: "/admin/learning/courses" },
                { label: selectedCourseTitle, href: `/admin/learning/courses/${selectedCourse.id}` },
                { label: isBn ? "প্রশিক্ষক" : "Instructors" },
              ]
            : [
                { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
                { label: isBn ? "কোর্সসমূহ" : "Courses", href: "/admin/learning/courses" },
                { label: isBn ? "প্রশিক্ষক" : "Instructors" },
              ]
        }
        eyebrow={isBn ? "লার্নিং ফ্যাকাল্টি" : "Learning faculty"}
        title={
          selectedCourse
            ? isBn
              ? `${selectedCourseTitle} — প্রশিক্ষক`
              : `${selectedCourseTitle} — Instructors`
            : isBn
              ? "প্রশিক্ষকবৃন্দ"
              : "Instructors"
        }
        description={
          isBn
            ? "প্রশিক্ষকদের পরিচিতি, দক্ষতা ও প্রোফাইল ছবি পরিচালনা করুন এবং সরাসরি সংশ্লিষ্ট কোর্সে যান।"
            : "Manage instructor profiles and jump directly to each instructor's course workspaces."
        }
      />

      {selectedCourse ? (
        <CourseWorkspaceBanner
          activeTab="instructors"
          allCoursesHref="/admin/learning/courses/instructors"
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
        <CourseJumpBar courses={switchCourses} locale={locale} targetRoute="instructors" />
      )}

      <ManagementModeTabs
        addHref={addHref}
        addLabel={isBn ? "প্রশিক্ষক যোগ করুন" : "Add instructor"}
        baseHref="/admin/learning/courses/instructors"
        dataHref={dataHref}
        dataLabel={isBn ? "প্রশিক্ষক" : "Instructors"}
        mode={mode}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <SectionCard
          title={isBn ? "প্রশিক্ষক তালিকা" : "Instructor data"}
          description={
            isBn
              ? `${instructors.length} জন প্রশিক্ষক রেকর্ড`
              : `${instructors.length} instructor record${instructors.length === 1 ? "" : "s"}`
          }
        >
          <ManagementSearch
            action="/admin/learning/courses/instructors"
            filterCount={1}
            hasActiveFilters={Boolean(status)}
            placeholder={
              isBn
                ? "প্রশিক্ষকের নাম, পদবি, ইমেইল বা ফোন খুঁজুন"
                : "Search instructor, title, email or phone"
            }
            query={q}
            resultLabel={isBn ? `${instructors.length} জন দেখানো হচ্ছে` : `${instructors.length} shown`}
          >
            <select
              aria-label={isBn ? "স্ট্যাটাস দিয়ে ফিল্টার" : "Filter instructors by status"}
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
            {instructors.map((item) => {
              const displayName = localizedText(locale, item.name, item.nameBn);
              const displayTitle = localizedText(
                locale,
                item.title,
                item.titleBn,
                isBn ? "প্রশিক্ষক" : "Instructor",
              );
              const isAssigned = selectedCourse?.instructorId === item.id;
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
                        {displayTitle} ·{" "}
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
                            {isBn ? "সম্পর্কিত কোর্সসমূহ" : "Assigned courses"}
                          </span>
                          <Link
                            className="text-[11.5px] font-semibold text-teal-700 hover:underline dark:text-teal-300"
                            href={`/admin/learning/courses?instructorId=${item.id}`}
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
                      action={`/api/admin/learning/instructors/${item.id}`}
                      className="panel-form managed-record-form space-y-4"
                      encType="multipart/form-data"
                      key={`inst-edit-${locale}-${item.id}`}
                      method="post"
                    >
                      {item.photoUrl ? (
                        <Image
                          alt={displayName}
                          className="admin-media-preview admin-media-preview-avatar"
                          height={92}
                          src={item.photoUrl}
                          unoptimized
                          width={92}
                        />
                      ) : null}
                      <div className="panel-form-grid">
                        {isBn ? (
                          <label>
                            নাম *
                            <input defaultValue={item.nameBn ?? ""} maxLength={120} name="nameBn" required />
                          </label>
                        ) : (
                          <label>
                            Name *
                            <input defaultValue={item.name} maxLength={120} name="name" required />
                          </label>
                        )}
                        <label>
                          {isBn ? "স্লাগ" : "Slug"}
                          <input defaultValue={item.slug} maxLength={120} name="slug" required />
                        </label>
                        {isBn ? (
                          <label>
                            পদবি
                            <input defaultValue={item.titleBn ?? ""} maxLength={160} name="titleBn" />
                          </label>
                        ) : (
                          <label>
                            Title
                            <input defaultValue={item.title ?? ""} maxLength={160} name="title" />
                          </label>
                        )}
                        <label>
                          {isBn ? "ইমেইল" : "Email"}
                          <input defaultValue={item.email ?? ""} maxLength={200} name="email" type="email" />
                        </label>
                        <label>
                          {isBn ? "ফোন" : "Phone"}
                          <input defaultValue={item.phone ?? ""} maxLength={30} name="phone" />
                        </label>
                        <label className="form-span-2">
                          {isBn ? "নতুন ছবির লিংক (URL)" : "Replacement photo URL"}
                          <input maxLength={2000} name="photoUrl" placeholder="https://..." type="text" />
                        </label>
                        <label className="form-span-2">
                          {isBn ? "নতুন ছবি আপলোড করুন" : "Upload replacement photo"}
                          <input accept="image/jpeg,image/png,image/webp" name="photoFile" type="file" />
                          <small>
                            {isBn
                              ? "বর্তমান ছবি রাখতে দুটিই খালি রাখুন।"
                              : "Leave both blank to keep the current photo."}
                          </small>
                        </label>
                        {item.photoUrl ? (
                          <label className="form-checkbox form-span-2">
                            <input name="removePhoto" type="checkbox" />
                            <span>{isBn ? "বর্তমান ছবি মুছুন" : "Remove current photo"}</span>
                          </label>
                        ) : null}
                        {isBn ? (
                          <>
                            <label className="form-span-2">
                              দক্ষতা
                              <textarea defaultValue={item.expertiseBn.join("\n")} maxLength={500} name="expertiseBn" rows={3} />
                            </label>
                            <label className="form-span-2">
                              পরিচিতি
                              <textarea defaultValue={item.bioBn ?? ""} maxLength={2000} name="bioBn" rows={4} />
                            </label>
                          </>
                        ) : (
                          <>
                            <label className="form-span-2">
                              Expertise
                              <textarea defaultValue={item.expertise.join("\n")} maxLength={500} name="expertise" rows={3} />
                            </label>
                            <label className="form-span-2">
                              Bio
                              <textarea defaultValue={item.bio ?? ""} maxLength={2000} name="bio" rows={4} />
                            </label>
                          </>
                        )}
                      </div>
                      <label className="form-checkbox">
                        <input defaultChecked={item.isActive} name="isActive" type="checkbox" value="true" />
                        <span>{isBn ? "সক্রিয় রাখুন" : "Active"}</span>
                      </label>
                      <button className="ui-button ui-button-secondary" type="submit">
                        {isBn ? "প্রশিক্ষক আপডেট করুন" : "Update instructor"}
                      </button>
                    </form>
                  </div>
                </details>
              );
            })}
            {!instructors.length ? (
              <p className="text-xs text-muted-foreground">
                {isBn ? "এই অনুসন্ধানে কোনো প্রশিক্ষক পাওয়া যায়নি।" : "No instructor matches this search."}
              </p>
            ) : null}
          </div>
        </SectionCard>
      ) : (
        <SectionCard
          title={isBn ? "নতুন প্রশিক্ষক যোগ করুন" : "Add instructor"}
          description={
            isBn
              ? "কোর্সে যুক্ত করার জন্য একজন প্রশিক্ষকের প্রোফাইল তৈরি করুন।"
              : "Create one instructor profile for course assignment."
          }
        >
          <form
            action="/api/admin/learning/instructors"
            className="panel-form space-y-4"
            encType="multipart/form-data"
            key={`inst-create-${locale}`}
            method="post"
          >
            <div className="panel-form-grid">
              {isBn ? (
                <label>
                  নাম *
                  <input maxLength={120} name="nameBn" required />
                </label>
              ) : (
                <label>
                  Name *
                  <input maxLength={120} name="name" required />
                </label>
              )}
              <label>
                {isBn ? "স্লাগ" : "Slug"}
                <input maxLength={120} name="slug" placeholder="dr-jane-doe" />
              </label>
              {isBn ? (
                <label>
                  পদবি
                  <input maxLength={160} name="titleBn" />
                </label>
              ) : (
                <label>
                  Title
                  <input maxLength={160} name="title" />
                </label>
              )}
              <label>
                {isBn ? "ইমেইল" : "Email"}
                <input maxLength={200} name="email" type="email" />
              </label>
              <label>
                {isBn ? "ফোন" : "Phone"}
                <input maxLength={30} name="phone" />
              </label>
              <label className="form-span-2">
                {isBn ? "ছবির লিংক (URL)" : "Photo URL"}
                <input maxLength={2000} name="photoUrl" placeholder="https://..." type="text" />
              </label>
              <label className="form-span-2">
                {isBn ? "ছবি আপলোড করুন" : "Upload photo"}
                <input accept="image/jpeg,image/png,image/webp" name="photoFile" type="file" />
                <small>
                  {isBn
                    ? "JPG, PNG বা WEBP · সর্বোচ্চ ৫ MB"
                    : "JPG, PNG or WEBP · Max 5 MB. Use either URL or upload."}
                </small>
              </label>
              {isBn ? (
                <>
                  <label className="form-span-2">
                    দক্ষতা
                    <textarea maxLength={500} name="expertiseBn" rows={3} />
                  </label>
                  <label className="form-span-2">
                    পরিচিতি
                    <textarea maxLength={2000} name="bioBn" rows={4} />
                  </label>
                </>
              ) : (
                <>
                  <label className="form-span-2">
                    Expertise
                    <textarea maxLength={500} name="expertise" rows={3} />
                  </label>
                  <label className="form-span-2">
                    Bio
                    <textarea maxLength={2000} name="bio" rows={4} />
                  </label>
                </>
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
              {isBn ? "প্রশিক্ষক তৈরি করুন" : "Create instructor"}
            </button>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
