import Link from "next/link";
import { Download, ShieldCheck } from "lucide-react";
import { ButtonLink, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function LearningReportsPage() {
  const session = await requirePermission("learning.courses.course.view", "/admin/learning/reports");
  const canViewFinance = hasPermission(session.user, "system.finance.payment.view");

  const [courses, enrollments, superAdminApprovedRows, reviews, certificates, accounts] = await Promise.all([
    db.course.findMany({
      where: { status: { not: "ARCHIVED" } },
      include: {
        enrollments: { select: { id: true, status: true, progressPercent: true, superAdminApprovedAt: true } },
        reviews: { where: { status: "PUBLISHED" }, select: { rating: true } },
        _count: { select: { modules: true, quizzes: true, assignments: true } },
      },
      orderBy: [{ status: "asc" }, { title: "asc" }],
    }),
    db.courseEnrollment.findMany({
      select: { id: true, courseId: true, status: true, progressPercent: true, superAdminApprovedAt: true },
    }),
    db.courseEnrollment.findMany({
      where: { superAdminApprovedAt: { not: null } },
      include: {
        user: { select: { name: true, email: true, phone: true } },
        course: { select: { title: true, price: true, currency: true } },
        superAdminApprovedBy: { select: { name: true } },
      },
      orderBy: { superAdminApprovedAt: "desc" },
      take: 200,
    }),
    db.courseReview.count({ where: { status: "PENDING" } }),
    db.courseCertificate.count({ where: { status: "ISSUED" } }),
    canViewFinance
      ? db.paymentAccount.findMany({
          where: { domain: "LEARNING" },
          select: { referenceId: true, amountDue: true, paidAmount: true, refundedAmount: true, status: true },
        })
      : Promise.resolve([]),
  ]);

  const approvedEnrollmentIds = new Set(
    enrollments.filter((item) => Boolean(item.superAdminApprovedAt)).map((item) => item.id),
  );
  const enrollmentCourse = new Map(enrollments.map((item) => [item.id, item.courseId]));
  const moneyByCourse = new Map<
    string,
    { due: number; paid: number; refunded: number; outstanding: number }
  >();
  for (const account of accounts) {
    const courseId = enrollmentCourse.get(account.referenceId);
    if (!courseId) continue;
    const current = moneyByCourse.get(courseId) ?? { due: 0, paid: 0, refunded: 0, outstanding: 0 };
    const due = Number(account.amountDue);
    const paid = Number(account.paidAmount);
    const refunded = Number(account.refundedAmount);
    current.due += due;
    current.paid += paid;
    current.refunded += refunded;
    if (!approvedEnrollmentIds.has(account.referenceId)) {
      current.outstanding += Math.max(0, due - Math.max(0, paid - refunded));
    }
    moneyByCourse.set(courseId, current);
  }

  const active = enrollments.filter((item) => item.status === "ACTIVE").length;
  const completed = enrollments.filter((item) => item.status === "COMPLETED").length;
  const avgProgress = enrollments.length
    ? Math.round(enrollments.reduce((sum, item) => sum + item.progressPercent, 0) / enrollments.length)
    : 0;
  const totalPaid = accounts.reduce((sum, account) => sum + Number(account.paidAmount), 0);
  const totalRefunded = accounts.reduce((sum, account) => sum + Number(account.refundedAmount), 0);
  const totalWaived = superAdminApprovedRows.reduce((sum, row) => sum + Number(row.course.price), 0);

  return (
    <div className="admin-page space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Course management", href: "/admin/learning" },
          { label: "Reports" },
        ]}
        eyebrow="Learning analytics"
        title="Course department reports"
        description="Course performance, learner completion rates, ratings, certificates, Super Admin approvals, and verified learning revenue in one report."
        actions={
          <ButtonLink href="/admin/learning" variant="secondary">
            Control center
          </ButtonLink>
        }
      />

      <div className="metric-grid metric-grid-four">
        <MetricCard
          icon="learning"
          label="Current courses"
          value={String(courses.length)}
          helper={`${courses.filter((course) => course.status === "PUBLISHED").length} published`}
          tone="learning"
        />
        <MetricCard
          icon="users"
          label="Active enrollments"
          value={String(active)}
          helper={`${completed} completed · ${superAdminApprovedRows.length} Approved by Super Admin`}
          tone="neutral"
        />
        <MetricCard
          icon="clipboard"
          label="Average progress"
          value={`${avgProgress}%`}
          helper="Across all enrollments"
          tone="success"
        />
        <MetricCard
          icon="file"
          label="Certificates"
          value={String(certificates)}
          helper={`${reviews} reviews pending moderation`}
          tone={reviews ? "warning" : "neutral"}
        />
      </div>

      {canViewFinance ? (
        <SectionCard
          title="Learning revenue"
          description="Verified finance ledger values for course enrollment accounts. Super Admin waivers are tracked separately from collected cash."
        >
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <span className="block text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                Verified paid
              </span>
              <strong className="mt-1 block text-lg font-bold tabular-nums text-emerald-900 dark:text-emerald-100">
                {formatMoney(totalPaid, "BDT")}
              </strong>
            </div>
            <div className="rounded-xl border border-border bg-secondary/30 p-3.5">
              <span className="block text-[11px] font-medium text-muted-foreground">Refunded</span>
              <strong className="mt-1 block text-lg font-bold tabular-nums text-foreground">
                {formatMoney(totalRefunded, "BDT")}
              </strong>
            </div>
            <div className="rounded-xl border border-teal-200/80 bg-teal-50/60 p-3.5 dark:border-teal-900/50 dark:bg-teal-950/30">
              <span className="block text-[11px] font-medium text-teal-800 dark:text-teal-300">
                Net verified
              </span>
              <strong className="mt-1 block text-lg font-bold tabular-nums text-teal-900 dark:text-teal-100">
                {formatMoney(Math.max(0, totalPaid - totalRefunded), "BDT")}
              </strong>
            </div>
            <div className="rounded-xl border border-emerald-300/80 bg-emerald-50/80 p-3.5">
              <span className="block text-[11px] font-medium text-emerald-900">
                Approved by Super Admin
              </span>
              <strong className="mt-1 block text-lg font-bold tabular-nums text-emerald-950">
                {superAdminApprovedRows.length}
              </strong>
              <span className="text-[11px] text-emerald-800">
                {formatMoney(totalWaived, "BDT")} waived
              </span>
            </div>
            <div className="rounded-xl border border-border bg-secondary/30 p-3.5">
              <span className="block text-[11px] font-medium text-muted-foreground">
                Payment accounts
              </span>
              <strong className="mt-1 block text-lg font-bold tabular-nums text-foreground">
                {accounts.length}
              </strong>
            </div>
          </div>
        </SectionCard>
      ) : null}

      <SectionCard
        action={
          <Link
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted"
            href="/api/admin/learning/reports/super-admin-approvals.csv"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </Link>
        }
        description="Course enrollments granted access without payment by Super Admin (scholarships, VIP, offline adjustment, or special exception)."
        title="Approved by Super Admin"
      >
        {superAdminApprovedRows.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/45 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Waived fee</th>
                  <th className="px-4 py-3">Approval status</th>
                  <th className="px-4 py-3">Approved by</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 bg-card">
                {superAdminApprovedRows.map((row) => (
                  <tr className="transition-colors hover:bg-secondary/25" key={row.id}>
                    <td className="px-4 py-3">
                      <strong className="block text-xs font-semibold text-foreground">{row.user.name}</strong>
                      <span className="text-[11px] text-muted-foreground">{row.user.phone ?? row.user.email}</span>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-foreground">{row.course.title}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold tabular-nums text-foreground">
                      {formatMoney(row.course.price, row.course.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge tone="success">Approved by Super Admin</StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-xs text-foreground">
                      {row.superAdminApprovedBy?.name ?? "Super Admin"}
                    </td>
                    <td className="max-w-[240px] px-4 py-3 text-xs text-muted-foreground">
                      {row.superAdminApprovalReason ?? "Approved by Super Admin"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                      {row.superAdminApprovedAt
                        ? row.superAdminApprovedAt.toLocaleDateString("en-GB", {
                            timeZone: "Asia/Dhaka",
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums text-foreground">
                      {row.progressPercent}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-border bg-muted/20 px-4 py-6 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            <span>No unpaid course enrollments have been approved by Super Admin yet.</span>
          </div>
        )}
      </SectionCard>

      <SectionCard title="Course performance" description="Operational course-by-course breakdown.">
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-secondary/45 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Students</th>
                <th className="px-4 py-3">Completion</th>
                <th className="px-4 py-3">Rating</th>
                <th className="px-4 py-3">Finance</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 bg-card">
              {courses.map((course) => {
                const total = course.enrollments.length;
                const done = course.enrollments.filter((item) => item.status === "COMPLETED").length;
                const approvedCount = course.enrollments.filter((item) => Boolean(item.superAdminApprovedAt)).length;
                const pct = total ? Math.round((done / total) * 100) : 0;
                const rating = course.reviews.length
                  ? (
                      course.reviews.reduce((sum, item) => sum + item.rating, 0) /
                      course.reviews.length
                    ).toFixed(1)
                  : "—";
                const finance = moneyByCourse.get(course.id);
                return (
                  <tr className="transition-colors hover:bg-secondary/25" key={course.id}>
                    <td className="px-4 py-3">
                      <strong className="block text-xs font-semibold text-foreground">{course.title}</strong>
                      <span className="text-[11px] text-muted-foreground">
                        {course._count.modules} modules · {course._count.quizzes} quizzes ·{" "}
                        {course._count.assignments} assignments
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold tabular-nums text-foreground">
                      {Number(course.price) > 0 ? formatMoney(course.price, course.currency) : "Free"}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums text-foreground">
                      <span>{total}</span>
                      {approvedCount > 0 ? (
                        <span className="block text-[11px] font-medium text-emerald-700">
                          {approvedCount} Approved by Super Admin
                        </span>
                      ) : null}
                    </td>
                    <td className="min-w-[120px] px-4 py-3">
                      {total ? (
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                            <div className="h-full rounded-full bg-teal-600" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-[11px] font-semibold tabular-nums text-foreground">{pct}%</span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums text-foreground">
                      {rating === "—" ? rating : `${rating}/5`}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {canViewFinance && finance ? (
                        <div>
                          <strong className="block text-xs font-semibold tabular-nums text-foreground">
                            {formatMoney(finance.paid, course.currency)}
                          </strong>
                          <span className="text-[11px] text-muted-foreground">
                            {formatMoney(finance.outstanding, course.currency)} outstanding
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        tone={
                          course.status === "PUBLISHED"
                            ? "success"
                            : course.status === "DRAFT"
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {course.status}
                      </StatusBadge>
                    </td>
                  </tr>
                );
              })}
              {!courses.length ? (
                <tr>
                  <td className="px-4 py-8 text-center text-xs text-muted-foreground" colSpan={7}>
                    No current course data.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
