import { ButtonLink, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/commerce/money";

export const dynamic = "force-dynamic";

export default async function SuperAdminLearningDepartmentPage() {
  await requireSuperAdminSession("/super-admin/departments/learning");

  const [publishedCourses, activeEnrollments, publishedQuizzes, issuedCertificates, recentCourses, learningPayments, assignmentCount, pendingReviews] = await Promise.all([
    db.course.count({ where: { status: "PUBLISHED" } }),
    db.courseEnrollment.count({ where: { status: "ACTIVE" } }),
    db.quiz.count({ where: { status: "PUBLISHED" } }),
    db.courseCertificate.count({ where: { status: "ISSUED" } }),
    db.course.findMany({
      orderBy: { updatedAt: "desc" },
      take: 8,
      select: { id: true, title: true, titleBn: true, status: true, level: true, price: true, currency: true, _count: { select: { enrollments: true, modules: true, quizzes: true, assignments: true } } },
    }),
    db.paymentAccount.findMany({ where: { domain: "LEARNING" }, select: { paidAmount: true, refundedAmount: true } }),
    db.courseAssignment.count({ where: { status: { not: "ARCHIVED" } } }),
    db.courseReview.count({ where: { status: "PENDING" } }),
  ]);
  const learningNetRevenue = learningPayments.reduce((sum, item) => sum + Number(item.paidAmount) - Number(item.refundedAmount), 0);

  return (
    <div className="admin-page department-control-page department-control-learning">
      <PageHeader
        breadcrumbs={[{ label: "Super Admin", href: "/super-admin" }, { label: "Department control", href: "/super-admin/control/departments" }, { label: "Course & learning" }]}
        eyebrow="Owner department overview"
        title="Course & learning control"
        description="Owner-level visibility into the complete course department: catalog, learners, assessments, assignments, payments, progress, reviews, certificates, and reporting."
        actions={<ButtonLink href="/admin/learning" icon="learning">Open course control center</ButtonLink>}
      />

      <div className="metric-grid metric-grid-four department-control-metrics">
        <MetricCard icon="learning" label="Published courses" value={String(publishedCourses)} helper="Visible catalog" tone="learning" />
        <MetricCard icon="users" label="Active enrollments" value={String(activeEnrollments)} helper="Current learners" tone="learning" />
        <MetricCard icon="clipboard" label="Published quizzes" value={String(publishedQuizzes)} helper="Available assessments" tone="learning" />
        <MetricCard icon="file" label="Certificates issued" value={String(issuedCertificates)} helper={`${assignmentCount} assignments · ${pendingReviews} reviews pending`} tone="success" />
      </div>

      <SectionCard className="department-operational-card" title="Learning finance" description="Verified course payment ledger after refunds."><div className="finance-balance-grid"><div><span>Net verified course revenue</span><strong>{formatMoney(learningNetRevenue, "BDT")}</strong></div><div><span>Learning payment accounts</span><strong>{learningPayments.length}</strong></div></div></SectionCard>

      <SectionCard className="department-operational-card" title="Operational access" description="Open the learning workspace you need.">
        <div className="platform-control-grid department-action-grid department-action-grid-wide">
          <ButtonLink href="/admin/learning" variant="secondary">Control center</ButtonLink>
          <ButtonLink href="/admin/learning/courses" variant="secondary">Courses</ButtonLink>
          <ButtonLink href="/admin/learning/enrollments" variant="secondary">Enrollments</ButtonLink>
          <ButtonLink href="/admin/learning/assessments" variant="secondary">Assessments</ButtonLink>
          <ButtonLink href="/admin/learning/assignments" variant="secondary">Assignments</ButtonLink>
          <ButtonLink href="/admin/learning/certificates" variant="secondary">Certificates</ButtonLink>
          <ButtonLink href="/admin/learning/reviews" variant="secondary">Reviews</ButtonLink>
          <ButtonLink href="/admin/learning/payments/manual" variant="secondary">Payments</ButtonLink>
          <ButtonLink href="/admin/learning/reports" variant="secondary">Reports</ButtonLink>
        </div>
      </SectionCard>

      <SectionCard className="department-data-card" title="Recently updated courses" description={`${recentCourses.length} recently updated courses`} action={<ButtonLink href="/admin/learning/courses" variant="quiet">Manage courses</ButtonLink>}>
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Course</TableHead><TableHead>Level</TableHead><TableHead>Content</TableHead><TableHead>Enrollments</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {recentCourses.map((course) => (
                <TableRow key={course.id}>
                  <TableCell><strong>{course.title}</strong>{course.titleBn ? <span>{course.titleBn}</span> : null}</TableCell>
                  <TableCell>{course.level}</TableCell>
                  <TableCell>{course._count.modules} modules · {course._count.quizzes} quizzes · {course._count.assignments} assignments</TableCell>
                  <TableCell className="tabular-nums">{course._count.enrollments}</TableCell>
                  <TableCell><StatusBadge tone={course.status === "PUBLISHED" ? "success" : course.status === "ARCHIVED" ? "neutral" : "warning"}>{course.status}</StatusBadge></TableCell>
                </TableRow>
              ))}
              {!recentCourses.length ? <TableRow className="hover:bg-transparent"><TableCell colSpan={5}>No courses have been created yet.</TableCell></TableRow> : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
