import Link from "next/link";
import { BookOpen, GraduationCap, Settings2, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ButtonLink,
  EmptyState,
  ManagementSearch,
  MetricCard,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { getCurrentSession, isDoctorUser } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { courseLevelLabel, localizedText } from "@/lib/i18n/content";
import { getLocale } from "@/lib/i18n/server";
import { learningSummary } from "@/lib/learning/queries";

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

function courseStatusText(status: string, isBn: boolean): string {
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

export async function AdminCourseList({
  error,
  success,
  query = "",
  status = "",
  categoryId = "",
  instructorId = "",
}: {
  error?: string;
  success?: string;
  query?: string;
  status?: string;
  categoryId?: string;
  instructorId?: string;
}) {
  const [session, locale] = await Promise.all([getCurrentSession(), getLocale()]);
  const isBn = locale === "bn";
  const isOwner = Boolean(session?.user.isSuperAdmin);
  const isDoctor = session ? isDoctorUser(session.user) : false;
  const q = query.trim().slice(0, 120);
  const selectedStatus = ["DRAFT", "PUBLISHED", "UNPUBLISHED"].includes(status) ? status : "";

  const [summary, rawCourses, categories, instructors, ownDoctorInstructor] = await Promise.all([
    learningSummary(),
    db.course.findMany({
      where: {
        status: { not: "ARCHIVED" },
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { titleBn: { contains: q, mode: "insensitive" } },
                { slug: { contains: q, mode: "insensitive" } },
                { category: { name: { contains: q, mode: "insensitive" } } },
                { category: { nameBn: { contains: q, mode: "insensitive" } } },
                { instructor: { name: { contains: q, mode: "insensitive" } } },
                { instructor: { nameBn: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      include: {
        category: true,
        instructor: true,
        _count: { select: { modules: true, enrollments: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 200,
    }),
    db.courseCategory.findMany({
      where: { isActive: true },
      select: { id: true, name: true, nameBn: true },
      orderBy: { name: "asc" },
      take: 200,
    }),
    db.instructorProfile.findMany({
      where: { isActive: true },
      select: { id: true, name: true, nameBn: true },
      orderBy: { name: "asc" },
      take: 200,
    }),
    isDoctor && session
      ? db.instructorProfile.findUnique({
          where: { userId: session.user.id },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);

  const courses = rawCourses.filter(
    (course) =>
      (!selectedStatus || course.status === selectedStatus) &&
      (!categoryId || course.categoryId === categoryId) &&
      (!instructorId || course.instructorId === instructorId),
  );

  return (
    <div className="admin-page space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
          { label: isBn ? "কোর্স ব্যবস্থাপনা" : "Course management" },
        ]}
        eyebrow={isBn ? "লার্নিং" : "Learning"}
        title={isBn ? "কোর্স ব্যবস্থাপনা" : "Course management"}
        description={
          isBn
            ? "থাম্বনেইল, মূল্য, মডিউল, ইউটিউব বা লোকাল ভিডিও আপলোড, কুইজ ও সার্টিফিকেটসহ কোর্স তৈরি ও পরিচালনা করুন।"
            : "Build and sell courses with custom thumbnails, pricing, modules, YouTube or local uploaded videos, quizzes, and certificates."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isDoctor && ownDoctorInstructor ? (
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
                href={
                  instructorId === ownDoctorInstructor.id
                    ? "/admin/learning/courses"
                    : `/admin/learning/courses?instructorId=${ownDoctorInstructor.id}`
                }
              >
                <span>
                  {instructorId === ownDoctorInstructor.id
                    ? isBn ? "সব কোর্স" : "All courses"
                    : isBn ? "আমার কোর্স" : "My courses"}
                </span>
              </Link>
            ) : null}
            {!isOwner ? (
              <ButtonLink href="/admin/learning" variant="secondary">
                {isBn ? "কন্ট্রোল সেন্টার" : "Control center"}
              </ButtonLink>
            ) : null}
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
              href="/admin/learning/courses/create"
              style={TEAL_BUTTON_STYLE}
            >
              <GraduationCap className="size-3.5" />
              <span>{isBn ? "নতুন কোর্স" : "New course"}</span>
            </Link>
          </div>
        }
      />

      <div className="metric-grid">
        <MetricCard
          icon="learning"
          label={isBn ? "মোট কোর্স" : "Courses"}
          value={String(summary.courses)}
          helper={isBn ? "আর্কাইভ বাদে" : "Not archived"}
          tone="learning"
        />
        <MetricCard
          icon="globe"
          label={isBn ? "প্রকাশিত" : "Published"}
          value={String(summary.published)}
          helper={isBn ? "পাবলিক ক্যাটালগে" : "Public catalog"}
          tone="success"
        />
        <MetricCard
          icon="users"
          label={isBn ? "শিক্ষার্থী" : "Students"}
          value={String(summary.students)}
          helper={isBn ? "মোট শিক্ষার্থী" : "Unique learners"}
          tone="neutral"
        />
        <MetricCard
          icon="clipboard"
          label={isBn ? "চলমান এনরোলমেন্ট" : "Active enrollments"}
          value={String(summary.active)}
          helper={isBn ? "অধ্যয়নরত" : "In progress"}
          tone="warning"
        />
      </div>

      {error ? <div className="form-alert error">{error}</div> : null}
      {success ? <div className="form-alert success">{success}</div> : null}

      <SectionCard
        title={isBn ? "কোর্স ক্যাটালগ" : "Course catalog"}
        description={
          isBn
            ? `${courses.length} টি কোর্স রেকর্ড`
            : `${courses.length} course record${courses.length === 1 ? "" : "s"}`
        }
      >
        <ManagementSearch
          action="/admin/learning/courses"
          filterCount={3}
          hasActiveFilters={Boolean(selectedStatus || categoryId || instructorId)}
          placeholder={isBn ? "কোর্স বা ক্যাটাগরি খুঁজুন" : "Search course or category..."}
          query={q}
          resultLabel={isBn ? `${courses.length} টি দেখানো হচ্ছে` : `${courses.length} shown`}
        >
          <select
            aria-label={isBn ? "স্ট্যাটাস দিয়ে ফিল্টার করুন" : "Filter courses by status"}
            className="management-filter-control"
            defaultValue={selectedStatus}
            name="status"
          >
            <option value="">{isBn ? "সব স্ট্যাটাস" : "All statuses"}</option>
            <option value="DRAFT">{courseStatusText("DRAFT", isBn)}</option>
            <option value="PUBLISHED">{courseStatusText("PUBLISHED", isBn)}</option>
            <option value="UNPUBLISHED">{courseStatusText("UNPUBLISHED", isBn)}</option>
          </select>
          <select
            aria-label={isBn ? "ক্যাটাগরি দিয়ে ফিল্টার করুন" : "Filter courses by category"}
            className="management-filter-control"
            defaultValue={categoryId}
            name="categoryId"
          >
            <option value="">{isBn ? "সব ক্যাটাগরি" : "All categories"}</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {localizedText(locale, item.name, item.nameBn)}
              </option>
            ))}
          </select>
          <select
            aria-label={isBn ? "প্রশিক্ষক দিয়ে ফিল্টার করুন" : "Filter courses by instructor"}
            className="management-filter-control"
            defaultValue={instructorId}
            name="instructorId"
          >
            <option value="">{isBn ? "সব প্রশিক্ষক" : "All instructors"}</option>
            {instructors.map((item) => (
              <option key={item.id} value={item.id}>
                {localizedText(locale, item.name, item.nameBn)}
              </option>
            ))}
          </select>
        </ManagementSearch>

        {courses.length === 0 ? (
          <EmptyState
            icon="learning"
            title={isBn ? "কোনো কোর্স পাওয়া যায়নি" : "No matching courses"}
            description={
              isBn
                ? "অনুসন্ধান বা ফিল্টার পরিবর্তন করুন, অথবা নতুন কোর্স তৈরি করুন।"
                : "Change the search or filters, or create your first course."
            }
            action={
              <ButtonLink href="/admin/learning/courses/create">
                {isBn ? "কোর্স তৈরি করুন" : "Create course"}
              </ButtonLink>
            }
          />
        ) : (
          <div className="data-table-wrap mt-4">
            <Table className="data-table">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{isBn ? "কোর্স" : "Course"}</TableHead>
                  <TableHead>{isBn ? "ক্যাটাগরি" : "Category"}</TableHead>
                  <TableHead>{isBn ? "মূল্য" : "Price"}</TableHead>
                  <TableHead>{isBn ? "কারিকুলাম" : "Modules"}</TableHead>
                  <TableHead className="text-center">{isBn ? "শিক্ষার্থী" : "Students"}</TableHead>
                  <TableHead>{isBn ? "স্ট্যাটাস" : "Status"}</TableHead>
                  <TableHead className="text-right">{isBn ? "পদক্ষেপ" : "Actions"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {courses.map((course) => {
                  const isPaid = Number(course.price) > 0;
                  const title = localizedText(locale, course.title, course.titleBn);
                  const categoryName = localizedText(locale, course.category.name, course.category.nameBn);
                  const instructorName = course.instructor
                    ? localizedText(locale, course.instructor.name, course.instructor.nameBn)
                    : isBn
                      ? "হলি লাইফ একাডেমি"
                      : "Holy Life Academy";

                  return (
                    <TableRow key={course.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex aspect-video w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-secondary">
                            {course.thumbnailUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                alt={title}
                                className="h-full w-full object-cover"
                                src={course.thumbnailUrl}
                              />
                            ) : (
                              <BookOpen className="size-4 text-muted-foreground" />
                            )}
                          </div>
                          <div className="min-w-0 max-w-[230px] space-y-0.5">
                            <strong className="block truncate text-[13px] font-semibold text-foreground">
                              {title}
                            </strong>
                            <span className="block truncate text-[11px] text-muted-foreground">
                              {instructorName} · {courseLevelLabel(locale, course.level)}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant="secondary">{categoryName}</Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {isPaid ? (
                          <div>
                            <strong className="block text-xs font-bold tabular-nums text-foreground">
                              {formatMoney(course.price, course.currency)}
                            </strong>
                            {course.compareAtPrice && Number(course.compareAtPrice) > Number(course.price) ? (
                              <span className="text-[11px] text-muted-foreground line-through">
                                {formatMoney(course.compareAtPrice, course.currency)}
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <Badge variant="success">{isBn ? "ফ্রি" : "Free"}</Badge>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                        {course._count.modules}
                      </TableCell>
                      <TableCell className="text-center text-xs font-semibold tabular-nums text-foreground">
                        {course._count.enrollments}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <StatusBadge
                            tone={
                              course.status === "PUBLISHED"
                                ? "success"
                                : course.status === "DRAFT"
                                  ? "warning"
                                  : "neutral"
                            }
                          >
                            {courseStatusText(course.status, isBn)}
                          </StatusBadge>
                          {course.isFinished ? (
                            <Badge variant="success">{isBn ? "সমাপ্ত" : "Finished"}</Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
                            href={`/admin/learning/courses/content?courseId=${course.id}`}
                          >
                            <Video className="size-3.5 text-teal-600" />
                            <span>{isBn ? "মডিউল" : "Modules"}</span>
                          </Link>
                          <Link
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200"
                            href={`/admin/learning/courses/${course.id}`}
                          >
                            <Settings2 className="size-3.5" />
                            <span>{isBn ? "ম্যানেজ" : "Manage"}</span>
                          </Link>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
