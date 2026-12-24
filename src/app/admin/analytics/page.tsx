import Link from "next/link";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { MetricCard, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
            <Table className="data-table">
              <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Doctor</TableHead><TableHead>Appointments</TableHead><TableHead>Completed</TableHead><TableHead>No-show</TableHead><TableHead>Completion</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.doctorPerformance.length ? data.doctorPerformance.map((doctor) => (
                  <TableRow key={doctor.id}>
                    <TableCell><strong>{doctor.name}</strong><span>{doctor.specialization}</span></TableCell>
                    <TableCell className="tabular-nums">{doctor.appointments}</TableCell>
                    <TableCell className="tabular-nums">{doctor.completed}</TableCell>
                    <TableCell className="tabular-nums">{doctor.noShows}</TableCell>
                    <TableCell className="tabular-nums">{doctor.completionRate.toFixed(1)}%</TableCell>
                  </TableRow>
                )) : <TableRow className="hover:bg-transparent"><TableCell colSpan={5}>No doctor activity in this range.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </SectionCard>

        <SectionCard title="Program-wise performance" description="Wellness enrollment, progress, completion, and verified net payment activity.">
          <div className="data-table-wrap">
            <Table className="data-table">
              <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Program</TableHead><TableHead>Enrollments</TableHead><TableHead>Avg progress</TableHead><TableHead>Completed</TableHead><TableHead>Revenue</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.programPerformance.length ? data.programPerformance.map((program) => (
                  <TableRow key={program.id}>
                    <TableCell><strong>{program.name}</strong><span>{program.active} active · {program.cancelled} cancelled</span></TableCell>
                    <TableCell className="tabular-nums">{program.enrollments}</TableCell>
                    <TableCell className="tabular-nums">{program.averageProgress}%</TableCell>
                    <TableCell className="tabular-nums">{program.completed}</TableCell>
                    <TableCell className="tabular-nums">{formatMoney(program.revenue)}</TableCell>
                  </TableRow>
                )) : <TableRow className="hover:bg-transparent"><TableCell colSpan={5}>No program activity in this range.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </SectionCard>
      </div>

      <div className="two-column-grid">
        <SectionCard title="Product sales" description="Non-cancelled/non-refunded order-line volume and captured order value.">
          <div className="data-table-wrap">
            <Table className="data-table">
              <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Product</TableHead><TableHead>Units</TableHead><TableHead>Order value</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.productSales.length ? data.productSales.map((product) => (
                  <TableRow key={product.id}><TableCell><strong>{product.name}</strong></TableCell><TableCell className="tabular-nums">{product.quantity}</TableCell><TableCell className="tabular-nums">{formatMoney(product.orderValue)}</TableCell></TableRow>
                )) : <TableRow className="hover:bg-transparent"><TableCell colSpan={3}>No product sales activity in this range.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </SectionCard>

        <SectionCard title="Course sales" description="Enrollment lifecycle plus verified net payment revenue by course.">
          <div className="data-table-wrap">
            <Table className="data-table">
              <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Course</TableHead><TableHead>Enrollments</TableHead><TableHead>Completed</TableHead><TableHead>Completion</TableHead><TableHead>Revenue</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.courseSales.length ? data.courseSales.map((course) => (
                  <TableRow key={course.id}>
                    <TableCell><strong>{course.title}</strong><span>{course.active} active · {course.cancelled} cancelled{course.superAdminApproved > 0 ? ` · ${course.superAdminApproved} Approved by Super Admin` : ""}</span></TableCell>
                    <TableCell className="tabular-nums">{course.enrollments}</TableCell>
                    <TableCell className="tabular-nums">{course.completed}</TableCell>
                    <TableCell className="tabular-nums">{course.completionRate.toFixed(1)}%</TableCell>
                    <TableCell className="tabular-nums">{formatMoney(course.revenue)}</TableCell>
                  </TableRow>
                )) : <TableRow className="hover:bg-transparent"><TableCell colSpan={5}>No course activity in this range.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Monthly performance dashboard" description="Up to the latest 13 calendar months inside the selected period; otherwise the latest 12 months.">
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Month</TableHead><TableHead>Verified revenue</TableHead><TableHead>Appointments</TableHead><TableHead>New patients</TableHead><TableHead>Orders</TableHead><TableHead>Course enrollments</TableHead><TableHead>Program enrollments</TableHead></TableRow></TableHeader>
            <TableBody>
              {data.monthlyPerformance.map((month) => (
                <TableRow key={month.key}>
                  <TableCell><strong>{month.label}</strong></TableCell>
                  <TableCell className="tabular-nums">{formatMoney(month.revenue)}</TableCell>
                  <TableCell className="tabular-nums">{month.appointments}</TableCell>
                  <TableCell className="tabular-nums">{month.newPatients}</TableCell>
                  <TableCell className="tabular-nums">{month.orders}</TableCell>
                  <TableCell className="tabular-nums">{month.courseEnrollments}</TableCell>
                  <TableCell className="tabular-nums">{month.programEnrollments}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
