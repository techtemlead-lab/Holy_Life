import { ButtonLink, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { availablePaymentGatewayProviders, paymentGatewayConfig } from "@/lib/payments/gateway/config";

export const dynamic = "force-dynamic";

function paymentTone(status: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "PAID") return "success";
  if (status === "PENDING_VERIFICATION" || status === "PARTIAL") return "warning";
  if (status === "REFUNDED") return "info";
  if (status === "FAILED") return "danger";
  return "neutral";
}

export default async function LearningControlCenter() {
  const session = await requirePermission("learning.courses.course.view", "/admin/learning");
  const canViewFinance = hasPermission(session.user, "system.finance.payment.view");
  const providers = availablePaymentGatewayProviders();

  const [courseCounts, enrollments, assignments, quizzes, certificates, pendingReviews, recentCourses, paymentAccounts] = await Promise.all([
    db.course.groupBy({ by: ["status"], _count: { _all: true } }),
    db.courseEnrollment.findMany({ select: { userId: true, status: true, progressPercent: true } }),
    db.courseAssignment.count({ where: { status: { not: "ARCHIVED" } } }),
    db.quiz.count({ where: { status: "PUBLISHED" } }),
    db.courseCertificate.count({ where: { status: "ISSUED" } }),
    db.courseReview.count({ where: { status: "PENDING" } }),
    db.course.findMany({
      where: { status: { not: "ARCHIVED" } },
      orderBy: { updatedAt: "desc" },
      take: 10,
      include: {
        category: { select: { name: true } },
        _count: { select: { enrollments: true, modules: true, quizzes: true, assignments: true } },
      },
    }),
    canViewFinance
      ? db.paymentAccount.findMany({
          where: { domain: "LEARNING" },
          select: { status: true, amountDue: true, paidAmount: true, refundedAmount: true },
        })
      : Promise.resolve([]),
  ]);

  const courseStatus = new Map(courseCounts.map((item) => [item.status, item._count._all]));
  const activeEnrollments = enrollments.filter((item) => item.status === "ACTIVE").length;
  const completedEnrollments = enrollments.filter((item) => item.status === "COMPLETED").length;
  const uniqueStudents = new Set(enrollments.map((item) => item.userId)).size;
  const averageProgress = enrollments.length
    ? Math.round(enrollments.reduce((sum, item) => sum + item.progressPercent, 0) / enrollments.length)
    : 0;

  const finance = paymentAccounts.reduce(
    (summary, account) => {
      const due = Number(account.amountDue);
      const paid = Number(account.paidAmount);
      const refunded = Number(account.refundedAmount);
      summary.due += due;
      summary.paid += paid;
      summary.refunded += refunded;
      summary.outstanding += Math.max(0, due - Math.max(0, paid - refunded));
      if (account.status === "PENDING_VERIFICATION") summary.pending += 1;
      return summary;
    },
    { due: 0, paid: 0, refunded: 0, outstanding: 0, pending: 0 },
  );

  return (
    <div className="admin-page learning-control-center">
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Course management" }]}
        eyebrow="Learning department"
        title="Course control center"
        description="Control the complete course operation from catalog and curriculum to students, assignments, payments, certificates, reviews, and reporting."
        actions={<ButtonLink href="/admin/learning/courses/create" icon="learning">Create course</ButtonLink>}
      />

      <div className="metric-grid metric-grid-four">
        <MetricCard icon="learning" label="Published courses" value={String(courseStatus.get("PUBLISHED") ?? 0)} helper={`${courseStatus.get("DRAFT") ?? 0} draft · ${courseStatus.get("UNPUBLISHED") ?? 0} unpublished`} tone="learning" />
        <MetricCard icon="users" label="Active learners" value={String(activeEnrollments)} helper={`${uniqueStudents} unique students`} tone="neutral" />
        <MetricCard icon="clipboard" label="Average progress" value={`${averageProgress}%`} helper={`${completedEnrollments} completed enrollments`} tone="success" />
        <MetricCard icon="file" label="Pending reviews" value={String(pendingReviews)} helper={`${certificates} certificates issued`} tone={pendingReviews ? "warning" : "neutral"} />
      </div>

      {canViewFinance ? (
        <SectionCard
          className="learning-control-finance"
          title="Course revenue & payment control"
          description="Learning-only finance data. Manual verification, online gateway attempts, receipts, refunds, and transaction history remain audited in the finance ledger."
          action={<ButtonLink href="/admin/learning/payments/manual" variant="secondary">Open course payments</ButtonLink>}
        >
          <div className="finance-balance-grid">
            <div><span>Course amount due</span><strong>{formatMoney(finance.due, "BDT")}</strong></div>
            <div><span>Verified gross paid</span><strong>{formatMoney(finance.paid, "BDT")}</strong></div>
            <div><span>Refunded</span><strong>{formatMoney(finance.refunded, "BDT")}</strong></div>
            <div><span>Outstanding</span><strong>{formatMoney(finance.outstanding, "BDT")}</strong></div>
          </div>
          <div className="learning-control-provider-row">
            <span>Gateway mode: <strong>{paymentGatewayConfig.mode}</strong></span>
            <span>Available online providers: <strong>{providers.length ? providers.map((item) => item === "BKASH" ? "bKash" : "SSLCOMMERZ").join(" + ") : "None configured"}</strong></span>
            <span>Pending manual verification: <strong>{finance.pending}</strong></span>
          </div>
        </SectionCard>
      ) : null}

      <SectionCard title="Department operations" description="Every learning workspace is reachable from this control center.">
        <div className="platform-control-grid department-action-grid department-action-grid-wide">
          <ButtonLink href="/admin/learning/courses" variant="secondary">Courses</ButtonLink>
          <ButtonLink href="/admin/learning/courses/categories" variant="secondary">Categories</ButtonLink>
          <ButtonLink href="/admin/learning/courses/instructors" variant="secondary">Instructors</ButtonLink>
          <ButtonLink href="/admin/learning/courses/lessons" variant="secondary">Lessons</ButtonLink>
          <ButtonLink href="/admin/learning/courses/content" variant="secondary">Content</ButtonLink>
          <ButtonLink href="/admin/learning/enrollments" variant="secondary">Enrollments</ButtonLink>
          <ButtonLink href="/admin/learning/assignments" variant="secondary">Assignments</ButtonLink>
          <ButtonLink href="/admin/learning/assessments" variant="secondary">Quizzes</ButtonLink>
          <ButtonLink href="/admin/learning/certificates" variant="secondary">Certificates</ButtonLink>
          <ButtonLink href="/admin/learning/reviews" variant="secondary">Reviews</ButtonLink>
          <ButtonLink href="/admin/learning/reports" variant="secondary">Reports</ButtonLink>
          {canViewFinance ? <ButtonLink href="/admin/learning/payments/manual" variant="secondary">Payments</ButtonLink> : null}
        </div>
      </SectionCard>

      <SectionCard
        title="Recently updated courses"
        description={`${recentCourses.length} current course record${recentCourses.length === 1 ? "" : "s"}`}
        action={<ButtonLink href="/admin/learning/courses" variant="quiet">Manage all courses</ButtonLink>}
      >
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Course</th><th>Price</th><th>Curriculum</th><th>Students</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {recentCourses.map((course) => (
                <tr key={course.id}>
                  <td><strong>{course.title}</strong><span>{course.category.name}</span></td>
                  <td>{Number(course.price) > 0 ? formatMoney(course.price, course.currency) : "Free"}</td>
                  <td>{course._count.modules} modules · {course._count.quizzes} quizzes · {course._count.assignments} assignments</td>
                  <td>{course._count.enrollments}</td>
                  <td><StatusBadge tone={course.status === "PUBLISHED" ? "success" : course.status === "DRAFT" ? "warning" : "neutral"}>{course.status}</StatusBadge></td>
                  <td><ButtonLink href={`/admin/learning/courses/${course.id}`} variant="quiet">Control</ButtonLink></td>
                </tr>
              ))}
              {!recentCourses.length ? <tr><td colSpan={6}>No current course records.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Assessment & completion health">
        <div className="finance-balance-grid">
          <div><span>Assignments</span><strong>{assignments}</strong></div>
          <div><span>Published quizzes</span><strong>{quizzes}</strong></div>
          <div><span>Certificates</span><strong>{certificates}</strong></div>
          <div><span>Completed enrollments</span><strong>{completedEnrollments}</strong></div>
        </div>
      </SectionCard>
    </div>
  );
}
