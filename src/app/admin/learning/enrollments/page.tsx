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
import { getCourseEnrollmentPaymentAccessMap } from "@/lib/learning/access";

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
    progress?: string;
  }>;
}) {
  await requirePermission("learning.enrollments.enrollment.view", "/admin/learning/enrollments");
  const query = await searchParams;
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = query.status ?? "";
  const courseId = query.courseId ?? "";
  const progress = ["NOT_STARTED", "IN_PROGRESS", "COMPLETE"].includes(query.progress ?? "")
    ? query.progress ?? ""
    : "";

  const [rawEnrollments, courses, users] = await Promise.all([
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
          },
          orderBy: { updatedAt: "desc" },
          take: 200,
        })
      : Promise.resolve([]),
    db.course.findMany({
      where: { status: { in: ["PUBLISHED", "UNPUBLISHED"] } },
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
  ]);

  const enrollments = rawEnrollments.filter(
    (item) =>
      (!status || item.status === status) &&
      (!courseId || item.courseId === courseId) &&
      (!progress ||
        (progress === "NOT_STARTED"
          ? item.progressPercent === 0
          : progress === "COMPLETE"
            ? item.progressPercent >= 100
            : item.progressPercent > 0 && item.progressPercent < 100)),
  );
  const paymentAccess =
    mode === "data" ? await getCourseEnrollmentPaymentAccessMap(enrollments) : new Map();

  const activeCount = rawEnrollments.filter((e) => e.status === "ACTIVE").length;
  const completedCount = rawEnrollments.filter((e) => e.status === "COMPLETED").length;
  const avgProgress = rawEnrollments.length
    ? Math.round(rawEnrollments.reduce((sum, e) => sum + e.progressPercent, 0) / rawEnrollments.length)
    : 0;

  return (
    <div className="admin-page management-mode-stack space-y-6">
      <PageHeader
        eyebrow="Learning"
        title="Enrollments"
        description="Enroll students, monitor payment access and progress bars, issue certificates, or manage active enrollment status."
      />
      <ManagementModeTabs
        addLabel="Add enrollment"
        baseHref="/admin/learning/enrollments"
        dataLabel="Enrollments"
        mode={mode}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <>
          <div className="metric-grid">
            <MetricCard icon="users" label="Total enrollments" value={String(rawEnrollments.length)} helper="Loaded records" tone="learning" />
            <MetricCard icon="activity" label="Active learners" value={String(activeCount)} helper="Currently enrolled" tone="neutral" />
            <MetricCard icon="check" label="Completed" value={String(completedCount)} helper="Eligible for certificate" tone="success" />
            <MetricCard icon="clipboard" label="Average progress" value={`${avgProgress}%`} helper="Across view" tone="warning" />
          </div>

          <SectionCard
            title="Enrollment data"
            description={`${enrollments.length} learner enrollment${enrollments.length === 1 ? "" : "s"}`}
          >
            <ManagementSearch
              action="/admin/learning/enrollments"
              filterCount={3}
              hasActiveFilters={Boolean(status || courseId || progress)}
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

            <div className="mt-4 overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-secondary/45 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Course</th>
                    <th className="px-4 py-3">Progress</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Certificate</th>
                    <th className="px-4 py-3">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70 bg-card">
                  {enrollments.map((item) => {
                    const payment = paymentAccess.get(item.id);
                    return (
                      <tr className="transition-colors hover:bg-secondary/25" key={item.id}>
                        <td className="px-4 py-3">
                          <strong className="block text-xs font-semibold text-foreground">{item.user.name}</strong>
                          <span className="text-[11px] text-muted-foreground">{item.user.email ?? item.user.phone}</span>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-foreground">{item.course.title}</td>
                        <td className="min-w-[130px] px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                              <div className="h-full rounded-full bg-teal-600" style={{ width: `${Math.min(100, item.progressPercent)}%` }} />
                            </div>
                            <span className="text-[11px] font-semibold tabular-nums text-foreground">{item.progressPercent}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {payment?.requiresPayment ? (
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
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge tone={item.status === "COMPLETED" ? "success" : item.status === "ACTIVE" ? "info" : "neutral"}>
                            {item.status}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-3 text-xs">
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
                        </td>
                        <td className="px-4 py-3">
                          {item.status === "COMPLETED" ? (
                            <span className="text-[11px] text-muted-foreground">History locked</span>
                          ) : (
                            <form action={`/api/admin/learning/enrollments/${item.id}`} className="flex items-center gap-1.5" method="post">
                              <select className="h-8 rounded-lg border border-border bg-card px-2 text-xs" defaultValue={item.status} name="status">
                                <option value="ACTIVE">Active</option>
                                <option value="SUSPENDED">Suspended</option>
                                <option value="CANCELLED">Cancelled</option>
                              </select>
                              <button className="h-8 rounded-lg border border-border bg-secondary px-2.5 text-xs font-medium hover:bg-secondary/80" type="submit">
                                Update
                              </button>
                            </form>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {!enrollments.length ? (
                    <tr>
                      <td className="px-4 py-8 text-center text-xs text-muted-foreground" colSpan={7}>
                        No enrollment matches this search.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </>
      ) : (
        <SectionCard
          title="Add enrollment"
          description="Admin enrollment creates the same learning record and paid-course finance account used by self-enrollment."
        >
          <form action="/api/admin/learning/enrollments" className="panel-form" method="post">
            <div className="form-grid two">
              <label>
                Course
                <select name="courseId" required>
                  <option value="">Choose course</option>
                  {courses.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                      {Number(item.price) > 0 ? ` · ${item.currency} ${Number(item.price).toFixed(2)}` : " · Free"}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Student
                <select name="userId" required>
                  <option value="">Choose student</option>
                  {users.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.email ?? item.phone}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              className="inline-flex h-10 items-center justify-center rounded-xl border px-6 text-sm font-semibold shadow-xs hover:opacity-95"
              style={TEAL_BUTTON_STYLE}
              type="submit"
            >
              Enroll
            </button>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
