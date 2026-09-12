import { ButtonLink, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function LearningReportsPage() {
  const session = await requirePermission("learning.courses.course.view", "/admin/learning/reports");
  const canViewFinance = hasPermission(session.user, "system.finance.payment.view");

  const [courses, enrollments, reviews, certificates, accounts] = await Promise.all([
    db.course.findMany({
      where: { status: { not: "ARCHIVED" } },
      include: {
        enrollments: { select: { id: true, status: true, progressPercent: true } },
        reviews: { where: { status: "PUBLISHED" }, select: { rating: true } },
        _count: { select: { modules: true, quizzes: true, assignments: true } },
      },
      orderBy: [{ status: "asc" }, { title: "asc" }],
    }),
    db.courseEnrollment.findMany({ select: { id: true, courseId: true, status: true, progressPercent: true } }),
    db.courseReview.count({ where: { status: "PENDING" } }),
    db.courseCertificate.count({ where: { status: "ISSUED" } }),
    canViewFinance
      ? db.paymentAccount.findMany({ where: { domain: "LEARNING" }, select: { referenceId: true, amountDue: true, paidAmount: true, refundedAmount: true, status: true } })
      : Promise.resolve([]),
  ]);

  const enrollmentCourse = new Map(enrollments.map((item) => [item.id, item.courseId]));
  const moneyByCourse = new Map<string, { due: number; paid: number; refunded: number; outstanding: number }>();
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
    current.outstanding += Math.max(0, due - Math.max(0, paid - refunded));
    moneyByCourse.set(courseId, current);
  }

  const active = enrollments.filter((item) => item.status === "ACTIVE").length;
  const completed = enrollments.filter((item) => item.status === "COMPLETED").length;
  const avgProgress = enrollments.length ? Math.round(enrollments.reduce((sum, item) => sum + item.progressPercent, 0) / enrollments.length) : 0;
  const totalPaid = accounts.reduce((sum, account) => sum + Number(account.paidAmount), 0);
  const totalRefunded = accounts.reduce((sum, account) => sum + Number(account.refundedAmount), 0);

  return (
    <div className="admin-page">
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Course management", href: "/admin/learning" }, { label: "Reports" }]}
        eyebrow="Learning analytics"
        title="Course department reports"
        description="Course performance, learner completion, reviews, certificates, and learning-only payment performance in one operational report."
        actions={<ButtonLink href="/admin/learning" variant="secondary">Control center</ButtonLink>}
      />

      <div className="metric-grid metric-grid-four">
        <MetricCard icon="learning" label="Current courses" value={String(courses.length)} helper={`${courses.filter((course) => course.status === "PUBLISHED").length} published`} tone="learning" />
        <MetricCard icon="users" label="Active enrollments" value={String(active)} helper={`${completed} completed`} tone="neutral" />
        <MetricCard icon="clipboard" label="Average progress" value={`${avgProgress}%`} helper="Across all enrollments" tone="success" />
        <MetricCard icon="file" label="Certificates" value={String(certificates)} helper={`${reviews} reviews pending moderation`} tone={reviews ? "warning" : "neutral"} />
      </div>

      {canViewFinance ? (
        <SectionCard title="Learning revenue" description="Verified finance ledger values for course enrollment accounts.">
          <div className="finance-balance-grid">
            <div><span>Verified paid</span><strong>{formatMoney(totalPaid, "BDT")}</strong></div>
            <div><span>Refunded</span><strong>{formatMoney(totalRefunded, "BDT")}</strong></div>
            <div><span>Net verified</span><strong>{formatMoney(Math.max(0, totalPaid - totalRefunded), "BDT")}</strong></div>
            <div><span>Payment accounts</span><strong>{accounts.length}</strong></div>
          </div>
        </SectionCard>
      ) : null}

      <SectionCard title="Course performance" description="Operational course-by-course view.">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Course</th><th>Price</th><th>Students</th><th>Completion</th><th>Rating</th><th>Finance</th><th>Status</th></tr></thead>
            <tbody>
              {courses.map((course) => {
                const total = course.enrollments.length;
                const done = course.enrollments.filter((item) => item.status === "COMPLETED").length;
                const rating = course.reviews.length ? (course.reviews.reduce((sum, item) => sum + item.rating, 0) / course.reviews.length).toFixed(1) : "—";
                const finance = moneyByCourse.get(course.id);
                return (
                  <tr key={course.id}>
                    <td><strong>{course.title}</strong><span>{course._count.modules} modules · {course._count.quizzes} quizzes · {course._count.assignments} assignments</span></td>
                    <td>{Number(course.price) > 0 ? formatMoney(course.price, course.currency) : "Free"}</td>
                    <td>{total}</td>
                    <td>{total ? `${Math.round((done / total) * 100)}%` : "—"}</td>
                    <td>{rating === "—" ? rating : `${rating}/5`}</td>
                    <td>{canViewFinance && finance ? <><strong>{formatMoney(finance.paid, course.currency)}</strong><span>{formatMoney(finance.outstanding, course.currency)} outstanding</span></> : "—"}</td>
                    <td><StatusBadge tone={course.status === "PUBLISHED" ? "success" : course.status === "DRAFT" ? "warning" : "neutral"}>{course.status}</StatusBadge></td>
                  </tr>
                );
              })}
              {!courses.length ? <tr><td colSpan={7}>No current course data.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
