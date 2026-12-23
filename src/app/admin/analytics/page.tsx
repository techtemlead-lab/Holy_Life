import Link from "next/link";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { MetricCard, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requireGlobalPermission } from "@/lib/auth/authorization";
import { hasGlobalPermission } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { platformAnalytics } from "@/lib/analytics/queries";
import { analyticsRange } from "@/lib/analytics/validation";

export const dynamic = "force-dynamic";

function percentLabel(value: number | null): string {
  if (value === null) return "Select both dates for comparison";
  const prefix = value > 0 ? "+" : "";
  return `${prefix}${value.toFixed(1)}% vs previous period`;
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const session = await requireGlobalPermission("system.analytics.platform.view", "/admin/analytics");
  const query = await searchParams;
  const range = analyticsRange(query.from, query.to);
  const data = await platformAnalytics(range);

  const exportQuery = new URLSearchParams();
  if (query.from) exportQuery.set("from", query.from);
  if (query.to) exportQuery.set("to", query.to);

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="Platform insights"
        title="Platform analytics"
        description="Revenue, healthcare, program, learning, commerce, patient-growth, and monthly performance analytics from operational records."
        actions={hasGlobalPermission(session.user, "system.analytics.platform.export") ? (
          <Link className="ui-button ui-button-primary" href={`/api/admin/analytics/export.csv?${exportQuery.toString()}`}>
            Export analytics CSV
          </Link>
        ) : undefined}
      />

      <SectionCard title="Analytics period" description="Date filters auto-apply in Asia/Dhaka. A fully bounded range is limited to 366 days.">
        <AutoFilterForm className="finance-filter-form">
          <label className="form-field"><span>From</span><input defaultValue={query.from ?? ""} name="from" type="date" /></label>
          <label className="form-field"><span>To</span><input defaultValue={query.to ?? ""} name="to" type="date" /></label>
        </AutoFilterForm>
      </SectionCard>

      <div className="metric-grid metric-grid-four">
        <MetricCard icon="reports" label="Verified net revenue" value={formatMoney(data.revenue.total)} helper="Ledger-backed" tone="success" />
        <MetricCard icon="appointment" label="Appointments" value={String(data.appointments)} helper={`${data.appointmentAnalytics.completionRate.toFixed(1)}% completion`} tone="health" />
        <MetricCard icon="cart" label="Orders" value={String(data.orders)} helper={`${data.deliveredOrders} delivered`} tone="commerce" />
        <MetricCard icon="learning" label="Course enrollments" value={String(data.enrollments)} helper={`${data.completions} completed`} tone="learning" />
      </div>

      <div className="metric-grid metric-grid-four">
        <MetricCard icon="users" label="New patient records" value={String(data.patientGrowth.newPatients)} helper={percentLabel(data.patientGrowth.growthRate)} />
        <MetricCard icon="users" label="Total patient records" value={String(data.patientGrowth.totalPatients)} helper="Current database total" tone="health" />
        <MetricCard icon="file" label="Signed prescriptions" value={String(data.signedPrescriptions)} helper="Authenticated sign-and-lock" tone="health" />
        <MetricCard icon="shield" label="Sensitive views" value={String(data.sensitiveViews)} helper={`${data.auditEvents} audit events`} tone="warning" />
      </div>

      <div className="three-column-grid">
        <SectionCard title="Healthcare revenue"><strong className="finance-report-number">{formatMoney(data.revenue.healthcare)}</strong></SectionCard>
        <SectionCard title="Commerce revenue"><strong className="finance-report-number">{formatMoney(data.revenue.commerce)}</strong></SectionCard>
        <SectionCard title="Learning revenue"><strong className="finance-report-number">{formatMoney(data.revenue.learning)}</strong></SectionCard>
      </div>

      <SectionCard title="Appointment analytics" description="Operational status mix for the selected appointment-date period.">
        <div className="metric-grid metric-grid-four">
          <MetricCard icon="appointment" label="Completed" value={String(data.appointmentAnalytics.completed)} helper={`${data.appointmentAnalytics.completionRate.toFixed(1)}% completion`} tone="success" />
          <MetricCard icon="activity" label="No-show" value={String(data.appointmentAnalytics.noShows)} helper={`${data.appointmentAnalytics.noShowRate.toFixed(1)}% no-show rate`} tone="warning" />
          <MetricCard icon="file" label="Cancelled" value={String(data.appointmentAnalytics.cancelled)} helper={`${data.appointmentAnalytics.cancellationRate.toFixed(1)}% cancellation rate`} tone="warning" />
          <MetricCard icon="appointment" label="Active workflow" value={String(data.appointmentAnalytics.confirmed + data.appointmentAnalytics.checkedIn + data.appointmentAnalytics.inConsultation)} helper={`${data.appointmentAnalytics.pending} pending`} tone="health" />
        </div>
      </SectionCard>

      <div className="two-column-grid">
        <SectionCard title="Doctor-wise performance" description="Appointments, completion, no-show, and cancellation outcomes.">
          <div className="data-table-wrap">
            <table className="data-table">
              <thead><tr><th>Doctor</th><th>Appointments</th><th>Completed</th><th>No-show</th><th>Completion</th></tr></thead>
              <tbody>
                {data.doctorPerformance.length ? data.doctorPerformance.map((doctor) => (
                  <tr key={doctor.id}>
                    <td><strong>{doctor.name}</strong><span>{doctor.specialization}</span></td>
                    <td>{doctor.appointments}</td>
                    <td>{doctor.completed}</td>
                    <td>{doctor.noShows}</td>
                    <td>{doctor.completionRate.toFixed(1)}%</td>
                  </tr>
                )) : <tr><td colSpan={5}>No doctor activity in this range.</td></tr>}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Program-wise performance" description="Wellness enrollment, progress, completion, and verified net payment activity.">
          <div className="data-table-wrap">
            <table className="data-table">
              <thead><tr><th>Program</th><th>Enrollments</th><th>Avg progress</th><th>Completed</th><th>Revenue</th></tr></thead>
              <tbody>
                {data.programPerformance.length ? data.programPerformance.map((program) => (
                  <tr key={program.id}>
                    <td><strong>{program.name}</strong><span>{program.active} active · {program.cancelled} cancelled</span></td>
                    <td>{program.enrollments}</td>
                    <td>{program.averageProgress}%</td>
                    <td>{program.completed}</td>
                    <td>{formatMoney(program.revenue)}</td>
                  </tr>
                )) : <tr><td colSpan={5}>No program activity in this range.</td></tr>}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>

      <div className="two-column-grid">
        <SectionCard title="Product sales" description="Non-cancelled/non-refunded order-line volume and captured order value.">
          <div className="data-table-wrap">
            <table className="data-table">
              <thead><tr><th>Product</th><th>Units</th><th>Order value</th></tr></thead>
              <tbody>
                {data.productSales.length ? data.productSales.map((product) => (
                  <tr key={product.id}><td><strong>{product.name}</strong></td><td>{product.quantity}</td><td>{formatMoney(product.orderValue)}</td></tr>
                )) : <tr><td colSpan={3}>No product sales activity in this range.</td></tr>}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Course sales" description="Enrollment lifecycle plus verified net payment revenue by course.">
          <div className="data-table-wrap">
            <table className="data-table">
              <thead><tr><th>Course</th><th>Enrollments</th><th>Completed</th><th>Completion</th><th>Revenue</th></tr></thead>
              <tbody>
                {data.courseSales.length ? data.courseSales.map((course) => (
                  <tr key={course.id}>
                    <td><strong>{course.title}</strong><span>{course.active} active · {course.cancelled} cancelled{course.superAdminApproved > 0 ? ` · ${course.superAdminApproved} Approved by Super Admin` : ""}</span></td>
                    <td>{course.enrollments}</td>
                    <td>{course.completed}</td>
                    <td>{course.completionRate.toFixed(1)}%</td>
                    <td>{formatMoney(course.revenue)}</td>
                  </tr>
                )) : <tr><td colSpan={5}>No course activity in this range.</td></tr>}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Monthly performance dashboard" description="Up to the latest 13 calendar months inside the selected period; otherwise the latest 12 months.">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Month</th><th>Verified revenue</th><th>Appointments</th><th>New patients</th><th>Orders</th><th>Course enrollments</th><th>Program enrollments</th></tr></thead>
            <tbody>
              {data.monthlyPerformance.map((month) => (
                <tr key={month.key}>
                  <td><strong>{month.label}</strong></td>
                  <td>{formatMoney(month.revenue)}</td>
                  <td>{month.appointments}</td>
                  <td>{month.newPatients}</td>
                  <td>{month.orders}</td>
                  <td>{month.courseEnrollments}</td>
                  <td>{month.programEnrollments}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
