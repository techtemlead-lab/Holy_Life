import Link from "next/link";
import { BookOpen, Info, Mail, ShieldCheck, UserCheck, UserPlus } from "lucide-react";
import { CourseJumpBar } from "@/components/learning/course-jump-bar";
import { CourseWorkspaceBanner } from "@/components/learning/course-workspace-banner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ManagementModeTabs,
  ManagementSearch,
  MetricCard,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { localizedText } from "@/lib/i18n/content";
import { getLocale } from "@/lib/i18n/server";
import { getCourseEnrollmentPaymentAccessMap } from "@/lib/learning/access";

export const dynamic = "force-dynamic";

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0C2E28",
  borderColor: "#0C2E28",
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
    progress?: string;
    payment?: string;
  }>;
}) {
  const session = await requirePermission(
    "learning.enrollments.enrollment.view",
    "/admin/learning/enrollments",
  );
  const locale = await getLocale();
  const isBn = locale === "bn";
  const isSuperAdmin = session.user.isSuperAdmin;
  const query = await searchParams;
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = query.status ?? "";
  const courseId = query.courseId ?? "";
  const progress = ["NOT_STARTED", "IN_PROGRESS", "COMPLETE"].includes(query.progress ?? "")
    ? query.progress ?? ""
    : "";
  const paymentFilter = ["PAID", "UNPAID", "SUPER_ADMIN_APPROVED", "FREE"].includes(
    query.payment ?? "",
  )
    ? query.payment ?? ""
    : "";

  const [rawEnrollments, pendingEnrollments, courses, users, selectedCourse] = await Promise.all([
    mode === "data"
      ? db.courseEnrollment.findMany({
          where: q
            ? {
                OR: [
                  { course: { title: { contains: q, mode: "insensitive" } } },
                  { user: { name: { contains: q, mode: "insensitive" } } },
                  { user: { email: { contains: q, mode: "insensitive" } } },
                  { user: { phone: { contains: q, mode: "insensitive" } } },
                ],
              }
            : undefined,
          include: {
            course: true,
            user: { select: { name: true, email: true, phone: true } },
            certificate: true,
            superAdminApprovedBy: { select: { name: true } },
          },
          orderBy: { updatedAt: "desc" },
          take: 200,
        })
      : Promise.resolve([]),
    mode === "data"
      ? db.pendingCourseEnrollment.findMany({
          where: {
            status: "PENDING",
            ...(courseId ? { courseId } : {}),
          },
          include: {
            course: { select: { title: true, price: true, currency: true } },
            createdBy: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        })
      : Promise.resolve([]),
    db.course.findMany({
      where: { status: { not: "ARCHIVED" } },
      orderBy: { title: "asc" },
      take: 200,
    }),
    mode === "add"
      ? db.user.findMany({
          where: { status: "ACTIVE" },
          select: { id: true, name: true, email: true, phone: true },
          orderBy: { name: "asc" },
          take: 200,
        })
      : Promise.resolve([]),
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

  const selectedCourseTitle = selectedCourse
    ? localizedText(locale, selectedCourse.title, selectedCourse.titleBn)
    : "";
  const selectedCourseLessonCount = selectedCourse
    ? selectedCourse.modules.reduce((sum, mod) => sum + mod._count.lessons, 0)
    : 0;
  const enrollmentsBaseDataHref = selectedCourse
    ? `/admin/learning/enrollments?courseId=${selectedCourse.id}`
    : "/admin/learning/enrollments";
  const enrollmentsAddHref = selectedCourse
    ? `/admin/learning/enrollments?courseId=${selectedCourse.id}&view=add`
    : "/admin/learning/enrollments?view=add";

  const paymentAccess =
    mode === "data" ? await getCourseEnrollmentPaymentAccessMap(rawEnrollments) : new Map();

  const enrollments = rawEnrollments.filter((item) => {
    const payment = paymentAccess.get(item.id);
    const matchesPayment =
      !paymentFilter ||
      (paymentFilter === "SUPER_ADMIN_APPROVED"
        ? Boolean(payment?.approvedBySuperAdmin)
        : paymentFilter === "FREE"
          ? !payment?.requiresPayment
          : paymentFilter === "PAID"
            ? Boolean(payment?.requiresPayment && payment?.allowed && !payment?.approvedBySuperAdmin)
            : Boolean(payment?.requiresPayment && !payment?.allowed));

    return (
      (!status || item.status === status) &&
      (!courseId || item.courseId === courseId) &&
      matchesPayment &&
      (!progress ||
        (progress === "NOT_STARTED"
          ? item.progressPercent === 0
          : progress === "COMPLETE"
            ? item.progressPercent >= 100
            : item.progressPercent > 0 && item.progressPercent < 100))
    );
  });

  const scopedEnrollments = selectedCourse
    ? rawEnrollments.filter((e) => e.courseId === selectedCourse.id)
    : rawEnrollments;
  const activeCount = scopedEnrollments.filter((e) => e.status === "ACTIVE").length;
  const completedCount = scopedEnrollments.filter((e) => e.status === "COMPLETED").length;
  const superAdminApprovedCount = scopedEnrollments.filter((e) => Boolean(e.superAdminApprovedAt)).length;
  const avgProgress = scopedEnrollments.length
    ? Math.round(scopedEnrollments.reduce((sum, e) => sum + e.progressPercent, 0) / scopedEnrollments.length)
    : 0;

  return (
    <div className="admin-page management-mode-stack space-y-6">
      <PageHeader
        breadcrumbs={
          selectedCourse
            ? [
                { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
                { label: isBn ? "কোর্সসমূহ" : "Courses", href: "/admin/learning/courses" },
                { label: selectedCourseTitle, href: `/admin/learning/courses/${selectedCourse.id}` },
                { label: isBn ? "শিক্ষার্থীরা" : "Students" },
              ]
            : undefined
        }
        eyebrow="Learning"
        title={selectedCourse ? `${selectedCourseTitle} — Students` : "Enrollments"}
        description="Enroll students, monitor payment access, approve unpaid enrollments (Super Admin only), issue certificates, or manage enrollment status."
      />
      {selectedCourse ? (
        <CourseWorkspaceBanner
          activeTab="students"
          allCoursesHref="/admin/learning/enrollments"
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
          showAssignmentsTab={!isSuperAdmin}
          switchCourses={courses.map((item) => ({
            id: item.id,
            title: localizedText(locale, item.title, item.titleBn),
            status: item.status,
          }))}
        />
      ) : (
        <CourseJumpBar
          courses={courses.map((item) => ({
            id: item.id,
            title: localizedText(locale, item.title, item.titleBn),
            status: item.status,
          }))}
          locale={locale}
          targetRoute="enrollments"
        />
      )}
      <ManagementModeTabs
        addHref={enrollmentsAddHref}
        addLabel="Add enrollment"
        baseHref="/admin/learning/enrollments"
        dataHref={enrollmentsBaseDataHref}
        dataLabel="Enrollments"
        mode={mode}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <>
          <div className="metric-grid">
            <MetricCard
              icon="users"
              label="Total enrollments"
              value={String(scopedEnrollments.length)}
              helper={`${superAdminApprovedCount} Approved by Super Admin`}
              tone="learning"
            />
            <MetricCard icon="activity" label="Active learners" value={String(activeCount)} helper="Currently enrolled" tone="neutral" />
            <MetricCard icon="check" label="Completed" value={String(completedCount)} helper="Eligible for certificate" tone="success" />
            <MetricCard icon="clipboard" label="Average progress" value={`${avgProgress}%`} helper="Across view" tone="warning" />
          </div>

          {pendingEnrollments.length > 0 ? (
            <SectionCard
              description="These courses will automatically appear when the student registers or signs in with the matching email."
              title="Pending email enrollments"
            >
              <div className="data-table-wrap">
                <Table className="data-table">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Email</TableHead>
                      <TableHead>Student name</TableHead>
                      <TableHead>Course</TableHead>
                      <TableHead>Access rule</TableHead>
                      <TableHead>Added by</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingEnrollments.map((item) => {
                      const isPaid = Number(item.course.price) > 0;
                      return (
                        <TableRow key={item.id}>
                          <TableCell className="text-xs font-semibold text-foreground">{item.email}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{item.studentName ?? "—"}</TableCell>
                          <TableCell className="text-xs font-medium text-foreground">
                            <Link
                              className="hover:text-emerald-700 hover:underline dark:hover:text-emerald-300"
                              href={`/admin/learning/courses/${item.courseId}`}
                            >
                              {item.course.title}
                            </Link>
                          </TableCell>
                          <TableCell>
                            {item.approveWithoutPayment ? (
                              <div className="space-y-0.5">
                                <StatusBadge tone="success">Approved by Super Admin</StatusBadge>
                                {item.approvalReason ? (
                                  <span className="block text-[11px] text-muted-foreground">{item.approvalReason}</span>
                                ) : null}
                              </div>
                            ) : isPaid ? (
                              <StatusBadge tone="warning">Payment required on signup</StatusBadge>
                            ) : (
                              <StatusBadge tone="neutral">Free</StatusBadge>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">{item.createdBy?.name ?? "Admin"}</TableCell>
                          <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                            {item.createdAt.toLocaleDateString("en-GB", {
                              timeZone: "Asia/Dhaka",
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </TableCell>
                          <TableCell className="text-right">
                            <form
                              action={`/api/admin/learning/enrollments/pending/${item.id}/cancel`}
                              method="post"
                            >
                              <button
                                className="inline-flex h-7 items-center rounded-md border border-rose-200 bg-rose-50 px-2.5 !text-[11px] !font-semibold !text-rose-800 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:!text-rose-300"
                                type="submit"
                              >
                                Cancel
                              </button>
                            </form>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </SectionCard>
          ) : null}

          <SectionCard
            title="Enrollment data"
            description={`${enrollments.length} learner enrollment${enrollments.length === 1 ? "" : "s"}`}
          >
            <ManagementSearch
              action="/admin/learning/enrollments"
              filterCount={4}
              hasActiveFilters={Boolean(status || courseId || progress || paymentFilter)}
              placeholder="Search student, email, phone or course"
              query={q}
              resultLabel={`${enrollments.length} shown`}
            >
              <select aria-label="Filter enrollments by status" className="management-filter-control" defaultValue={status} name="status">
                <option value="">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="COMPLETED">Completed</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
              <select aria-label="Filter enrollments by payment" className="management-filter-control" defaultValue={paymentFilter} name="payment">
                <option value="">All payment types</option>
                <option value="PAID">Paid</option>
                <option value="UNPAID">Unpaid / Due</option>
                <option value="SUPER_ADMIN_APPROVED">Approved by Super Admin</option>
                <option value="FREE">Free</option>
              </select>
              <select aria-label="Filter enrollments by course" className="management-filter-control" defaultValue={courseId} name="courseId">
                <option value="">All courses</option>
                {courses.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
              <select aria-label="Filter enrollments by progress" className="management-filter-control" defaultValue={progress} name="progress">
                <option value="">Any progress</option>
                <option value="NOT_STARTED">Not started</option>
                <option value="IN_PROGRESS">In progress</option>
                <option value="COMPLETE">100% complete</option>
              </select>
            </ManagementSearch>

            <div className="data-table-wrap mt-4">
              <Table className="data-table">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Student</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Progress</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Certificate</TableHead>
                    <TableHead>Access</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {enrollments.map((item) => {
                    const payment = paymentAccess.get(item.id);
                    return (
                      <TableRow key={item.id}>
                        <TableCell>
                          <strong className="block text-xs font-semibold text-foreground">{item.user.name}</strong>
                          <span className="text-[11px] text-muted-foreground">{item.user.email ?? item.user.phone}</span>
                        </TableCell>
                        <TableCell className="text-xs font-medium text-foreground">
                          <Link
                            className="hover:text-emerald-700 hover:underline dark:hover:text-emerald-300"
                            href={`/admin/learning/courses/${item.courseId}`}
                          >
                            {item.course.title}
                          </Link>
                        </TableCell>
                        <TableCell className="min-w-[130px]">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                              <div className="h-full rounded-full bg-teal-600" style={{ width: `${Math.min(100, item.progressPercent)}%` }} />
                            </div>
                            <span className="text-[11px] font-semibold tabular-nums text-foreground">{item.progressPercent}%</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {payment?.approvedBySuperAdmin ? (
                            <div className="space-y-1">
                              <StatusBadge tone="success">Approved by Super Admin</StatusBadge>
                              <span className="block text-[11px] text-muted-foreground">
                                By {payment.approvedByName} · {payment.approvalReason}
                              </span>
                            </div>
                          ) : payment?.requiresPayment ? (
                            <div className="space-y-1">
                              <StatusBadge tone={payment.allowed ? "success" : "warning"}>
                                {payment.status ?? "PAYMENT REQUIRED"}
                              </StatusBadge>
                              <span className="block text-[11px] text-muted-foreground">
                                {payment.outstanding > 0
                                  ? `${item.course.currency} ${payment.outstanding.toFixed(2)} due`
                                  : "Paid"}
                              </span>
                            </div>
                          ) : (
                            <StatusBadge tone="neutral">FREE</StatusBadge>
                          )}
                        </TableCell>
                        <TableCell>
                          <StatusBadge tone={item.status === "COMPLETED" ? "success" : item.status === "ACTIVE" ? "info" : "neutral"}>
                            {item.status}
                          </StatusBadge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {item.certificate ? (
                            <span className="font-mono font-semibold text-foreground">{item.certificate.code}</span>
                          ) : item.status === "COMPLETED" ? (
                            <form action="/api/admin/learning/certificates" method="post">
                              <input type="hidden" name="enrollmentId" value={item.id} />
                              <button className="ui-button ui-button-quiet" type="submit">
                                Issue
                              </button>
                            </form>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-2">
                            {item.status === "COMPLETED" ? (
                              <span className="text-[11px] text-muted-foreground">History locked</span>
                            ) : (
                              <form action={`/api/admin/learning/enrollments/${item.id}`} className="flex items-center gap-1.5" method="post">
                                <select className="h-8 rounded-lg border border-input bg-card px-2 text-xs text-foreground" defaultValue={item.status} name="status">
                                  <option value="ACTIVE">Active</option>
                                  <option value="SUSPENDED">Suspended</option>
                                  <option value="CANCELLED">Cancelled</option>
                                </select>
                                <button className="h-8 rounded-lg border border-border bg-secondary px-2.5 !text-xs !font-medium text-foreground hover:bg-secondary/80" type="submit">
                                  Update
                                </button>
                              </form>
                            )}

                            {isSuperAdmin && payment?.requiresPayment && !payment.allowed ? (
                              <details className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                                <summary className="cursor-pointer list-none text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                                  Approve (Super Admin)
                                </summary>
                                <form
                                  action={`/api/admin/learning/enrollments/${item.id}/super-admin-approve`}
                                  className="mt-2 space-y-2"
                                  method="post"
                                >
                                  <input name="action" type="hidden" value="approve" />
                                  <input name="returnTo" type="hidden" value="/admin/learning/enrollments" />
                                  <input
                                    className="h-8 w-full min-w-[200px] rounded-md border border-input bg-card px-2.5 text-xs text-foreground"
                                    maxLength={300}
                                    name="reason"
                                    placeholder="Reason (e.g. Scholarship, VIP, Offline adjustment)"
                                  />
                                  <button
                                    className="inline-flex h-8 w-full items-center justify-center rounded-md px-3 !text-xs !font-semibold !text-white shadow-xs hover:opacity-95"
                                    style={TEAL_BUTTON_STYLE}
                                    type="submit"
                                  >
                                    Confirm approval
                                  </button>
                                </form>
                              </details>
                            ) : null}

                            {isSuperAdmin && payment?.approvedBySuperAdmin && item.status !== "COMPLETED" ? (
                              <form
                                action={`/api/admin/learning/enrollments/${item.id}/super-admin-approve`}
                                method="post"
                              >
                                <input name="action" type="hidden" value="revoke" />
                                <input name="returnTo" type="hidden" value="/admin/learning/enrollments" />
                                <button
                                  className="inline-flex h-7 items-center rounded-md border border-rose-200 bg-rose-50 px-2.5 !text-[11px] !font-semibold !text-rose-800 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:!text-rose-300"
                                  type="submit"
                                >
                                  Revoke approval
                                </button>
                              </form>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {!enrollments.length ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell className="py-8 text-center text-xs text-muted-foreground" colSpan={7}>
                        No enrollment matches this search.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </div>
          </SectionCard>
        </>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <Card className="overflow-hidden border-border/80 bg-card shadow-xs xl:col-span-8">
            <CardHeader className="border-b border-border/60 bg-muted/25 px-6 py-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white shadow-xs">
                  <UserPlus className="h-5 w-5" />
                </span>
                <div>
                  <CardTitle className="text-base font-bold text-foreground">Enroll a student</CardTitle>
                  <CardDescription className="mt-0.5 text-xs">
                    Assign a course to an existing learner or pre-enroll a new student by email. Paid courses sync with the learning finance ledger automatically.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-6">
              <form action="/api/admin/learning/enrollments" className="space-y-6" method="post">
                {/* Step 1: Course */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-900 text-[10px] font-bold text-white">
                      1
                    </span>
                    <label
                      className="text-sm font-semibold text-foreground"
                      htmlFor="enroll-course-id"
                    >
                      Select course
                    </label>
                  </div>
                  <select
                    className="h-10 w-full rounded-lg border border-border bg-background px-3.5 text-sm text-foreground outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                    defaultValue={courseId}
                    id="enroll-course-id"
                    name="courseId"
                    required
                  >
                    <option value="">Choose a course…</option>
                    {courses.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title}
                        {Number(item.price) > 0
                          ? ` · ${item.currency} ${Number(item.price).toFixed(2)}`
                          : " · Free"}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Step 2: Student */}
                <div className="space-y-3.5 border-t border-border/60 pt-5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-900 text-[10px] font-bold text-white">
                      2
                    </span>
                    <label
                      className="text-sm font-semibold text-foreground"
                      htmlFor="enroll-user-id"
                    >
                      Choose student
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-muted-foreground">
                      Existing student (optional)
                    </span>
                    <select
                      className="h-10 w-full rounded-lg border border-border bg-background px-3.5 text-sm text-foreground outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                      id="enroll-user-id"
                      name="userId"
                    >
                      <option value="">Select an existing account…</option>
                      {users.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} · {item.email ?? item.phone}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-3 py-0.5">
                    <div className="h-px flex-1 bg-border/80" />
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      or
                    </span>
                    <div className="h-px flex-1 bg-border/80" />
                  </div>

                  <div className="space-y-3.5 rounded-xl border border-border bg-muted/25 p-4">
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-800">
                        <Mail className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          Or enroll manually by email
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                          If this email already has an account, they are enrolled immediately. If not registered yet, the course unlocks automatically as soon as they register or sign in with this email.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <label className="block space-y-1.5 text-xs">
                        <span className="font-semibold text-foreground">Student email</span>
                        <input
                          className="h-10 w-full rounded-lg border border-border bg-background px-3.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                          maxLength={320}
                          name="studentEmail"
                          placeholder="student@example.com"
                          type="email"
                        />
                      </label>
                      <label className="block space-y-1.5 text-xs">
                        <span className="font-semibold text-foreground">
                          Student name <span className="font-normal text-muted-foreground">(optional)</span>
                        </span>
                        <input
                          className="h-10 w-full rounded-lg border border-border bg-background px-3.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                          maxLength={120}
                          name="studentName"
                          placeholder="Full name for tracking"
                          type="text"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Step 3: Super Admin Approval */}
                {isSuperAdmin ? (
                  <div className="space-y-3.5 border-t border-border/60 pt-5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-900 text-[10px] font-bold text-white">
                        3
                      </span>
                      <span className="text-sm font-semibold text-foreground">
                        Payment override <span className="text-xs font-normal text-muted-foreground">(Super Admin)</span>
                      </span>
                    </div>

                    <div className="space-y-3.5 rounded-xl border border-emerald-200/90 bg-emerald-50/45 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/25">
                      <label className="flex cursor-pointer items-start gap-3">
                        <input
                          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-emerald-400 accent-emerald-800"
                          name="approveWithoutPayment"
                          type="checkbox"
                        />
                        <div className="min-w-0">
                          <span className="flex items-center gap-1.5 text-sm font-semibold text-emerald-950 dark:text-emerald-200">
                            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                            <span>Approve without payment (Super Admin)</span>
                          </span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-emerald-900/80 dark:text-emerald-200/80">
                            Unlock all paid lessons, quizzes, and certificates immediately without marking fake cash revenue. Shown as <strong>Approved by Super Admin</strong> in all reports.
                          </span>
                        </div>
                      </label>

                      <label className="block space-y-1.5 pl-7 text-xs">
                        <span className="font-semibold text-emerald-950 dark:text-emerald-200">
                          Approval reason <span className="font-normal text-emerald-800/80 dark:text-emerald-300/80">(shown in reports)</span>
                        </span>
                        <input
                          className="h-10 w-full rounded-lg border border-emerald-200 bg-card px-3.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 dark:border-emerald-900/60"
                          list="super-admin-approval-reasons"
                          maxLength={300}
                          name="reason"
                          placeholder="e.g. Scholarship, VIP guest, Staff access, Offline cash adjustment"
                        />
                        <datalist id="super-admin-approval-reasons">
                          <option value="Scholarship" />
                          <option value="VIP guest" />
                          <option value="Staff access" />
                          <option value="Offline cash adjustment" />
                          <option value="Partner / Complimentary" />
                        </datalist>
                      </label>
                    </div>
                  </div>
                ) : null}

                {/* Compact Action Footer */}
                <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border/60 pt-5">
                  <Link
                    className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-background px-4 !text-sm !font-medium text-foreground transition hover:bg-muted"
                    href="/admin/learning/enrollments"
                  >
                    Cancel
                  </Link>
                  <button
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg px-5 !text-sm !font-semibold !text-white shadow-xs transition hover:opacity-95"
                    style={TEAL_BUTTON_STYLE}
                    type="submit"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Enroll student</span>
                  </button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Right Guide Sidebar */}
          <aside className="space-y-4 xl:col-span-4">
            <Card className="border-border/80 bg-card shadow-xs">
              <CardHeader className="border-b border-border/60 bg-muted/25 px-5 py-3.5">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Info className="h-4 w-4 text-emerald-700" />
                  <span>How enrollment works</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 p-5 text-xs">
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/70">
                    <UserCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-semibold text-foreground">Existing account</p>
                    <p className="mt-0.5 leading-relaxed text-muted-foreground">
                      Selected students are enrolled right away and notified in their dashboard.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-800 ring-1 ring-sky-200/70">
                    <Mail className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-semibold text-foreground">New email pre-enrollment</p>
                    <p className="mt-0.5 leading-relaxed text-muted-foreground">
                      Unregistered emails are saved as pending and unlock automatically when the student signs up or logs in.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-800 ring-1 ring-amber-200/70">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-semibold text-foreground">Super Admin approval</p>
                    <p className="mt-0.5 leading-relaxed text-muted-foreground">
                      Waives the payment gate honestly without inflating cash revenue. Marked <strong>Approved by Super Admin</strong> in reports.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 border-t border-border/60 pt-4">
                  <div className="rounded-xl border border-border/70 bg-muted/25 p-3">
                    <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                      <BookOpen className="h-3 w-3 text-emerald-700" />
                      Courses
                    </span>
                    <strong className="mt-1 block text-lg font-bold tabular-nums text-foreground">
                      {courses.length}
                    </strong>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-muted/25 p-3">
                    <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                      <UserCheck className="h-3 w-3 text-sky-700" />
                      Active users
                    </span>
                    <strong className="mt-1 block text-lg font-bold tabular-nums text-foreground">
                      {users.length}
                    </strong>
                  </div>
                </div>
              </CardContent>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
