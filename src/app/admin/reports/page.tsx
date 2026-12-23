import Link from "next/link";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { MetricCard, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { paymentMethodBucketLabel } from "@/lib/finance/clinic-rules";
import { getClinicFinancialReport } from "@/lib/finance/clinic-service";
import { financeReportSummary, listFinanceTransactions } from "@/lib/finance/queries";
import { reportDate } from "@/lib/finance/validation";

export const dynamic = "force-dynamic";

function resolvePresetRange(preset?: string, fromRaw?: string, toRaw?: string) {
  if (fromRaw || toRaw) {
    return {
      from: reportDate(fromRaw),
      to: reportDate(toRaw, true),
      fromStr: fromRaw ?? "",
      toStr: toRaw ?? "",
      label: fromRaw && toRaw ? `${fromRaw} → ${toRaw}` : fromRaw ? `From ${fromRaw}` : `Until ${toRaw}`,
    };
  }
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const today = new Date(`${todayStr}T00:00:00.000+06:00`);
  if (preset === "daily") {
    return { from: today, to: reportDate(todayStr, true), fromStr: todayStr, toStr: todayStr, label: `Daily (${todayStr})` };
  }
  if (preset === "weekly") {
    const start = new Date(today.getTime() - 6 * 86400000);
    const startStr = start.toISOString().slice(0, 10);
    return { from: start, to: reportDate(todayStr, true), fromStr: startStr, toStr: todayStr, label: `Weekly (${startStr} → ${todayStr})` };
  }
  if (preset === "monthly") {
    const monthStartStr = `${todayStr.slice(0, 7)}-01`;
    return { from: reportDate(monthStartStr), to: reportDate(todayStr, true), fromStr: monthStartStr, toStr: todayStr, label: `Monthly (${monthStartStr} → ${todayStr})` };
  }
  return { from: null, to: null, fromStr: "", toStr: "", label: "All time" };
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; preset?: string }>;
}) {
  await requirePermission("system.reports.financial-report.view", "/admin/reports");
  const query = await searchParams;
  const resolved = resolvePresetRange(query.preset, query.from, query.to);
  const range = { from: resolved.from, to: resolved.to };

  const [summary, transactions, clinicReport] = await Promise.all([
    financeReportSummary(range),
    listFinanceTransactions(range, 20),
    getClinicFinancialReport({ from: range.from, to: range.to, periodLabel: resolved.label }),
  ]);

  const approvedCourseRows = clinicReport.superAdminApprovedCourses ?? [];
  const totalWaivedCourseFees = approvedCourseRows.reduce((sum, item) => sum + item.waivedAmount, 0);

  const exportQuery = new URLSearchParams();
  if (resolved.fromStr) exportQuery.set("from", resolved.fromStr);
  if (resolved.toStr) exportQuery.set("to", resolved.toStr);
  const qs = exportQuery.toString();

  return (
    <div className="admin-page space-y-6">
      <PageHeader
        eyebrow="6. Financial Reporting & Exports"
        title="Finance & revenue reports"
        description="Cross-department verified payments, refunds, outstanding balances, and revenue reporting. Department payment confirmation and gateway operations are managed inside the owning department."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link className="ui-button ui-button-secondary !text-xs" href={`/api/admin/finance/reports/export?format=csv${qs ? `&${qs}` : ""}`}>
              <Download className="mr-1.5 size-3.5" /> CSV
            </Link>
            <Link className="ui-button ui-button-secondary !text-xs" href={`/api/admin/finance/reports/export?format=excel${qs ? `&${qs}` : ""}`}>
              <FileSpreadsheet className="mr-1.5 size-3.5" /> Excel (.xls)
            </Link>
            <Link className="ui-button ui-button-primary !text-xs" href={`/api/admin/finance/reports/export?format=pdf${qs ? `&${qs}` : ""}`}>
              <FileText className="mr-1.5 size-3.5" /> PDF Report
            </Link>
          </div>
        }
      />

      <SectionCard title="Report period" description={`Active window: ${resolved.label}`}>
        <div className="mb-3 flex flex-wrap gap-2">
          <Link className={`rounded-full border px-3 py-1 text-xs font-semibold ${query.preset === "daily" ? "border-teal-600 bg-teal-600 text-white" : "border-border bg-secondary/40"}`} href="/admin/reports?preset=daily">Daily</Link>
          <Link className={`rounded-full border px-3 py-1 text-xs font-semibold ${query.preset === "weekly" ? "border-teal-600 bg-teal-600 text-white" : "border-border bg-secondary/40"}`} href="/admin/reports?preset=weekly">Weekly</Link>
          <Link className={`rounded-full border px-3 py-1 text-xs font-semibold ${query.preset === "monthly" ? "border-teal-600 bg-teal-600 text-white" : "border-border bg-secondary/40"}`} href="/admin/reports?preset=monthly">Monthly</Link>
          <Link className={`rounded-full border px-3 py-1 text-xs font-semibold ${!query.preset && !query.from && !query.to ? "border-teal-600 bg-teal-600 text-white" : "border-border bg-secondary/40"}`} href="/admin/reports">All time</Link>
        </div>
        <AutoFilterForm className="finance-filter-form">
          <label className="form-field"><span>From</span><input defaultValue={resolved.fromStr} name="from" type="date" /></label>
          <label className="form-field"><span>To</span><input defaultValue={resolved.toStr} name="to" type="date" /></label>
        </AutoFilterForm>
      </SectionCard>

      {/* Revenue & Profit Summary */}
      <div className="metric-grid metric-grid-four">
        <MetricCard icon="reports" label="Net verified revenue" value={formatMoney(summary.netRevenue)} helper="Opening balances + verified ledger" tone="success" />
        <MetricCard icon="file" label="Verified payments" value={formatMoney(summary.verifiedPayments)} helper="Selected transaction period" tone="commerce" />
        <MetricCard icon="activity" label="Verified refunds" value={formatMoney(summary.verifiedRefunds)} helper="Selected transaction period" tone="warning" />
        <MetricCard icon="cart" label="Current outstanding" value={formatMoney(summary.outstandingApprox)} helper={`All accounts · ${summary.unpaid} unpaid · ${summary.partial} partial`} tone="neutral" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <span className="text-xs text-muted-foreground">Clinic Commission</span>
          <strong className="mt-1 block text-lg font-bold tabular-nums text-teal-700">{formatMoney(clinicReport.summary.clinicCommission)}</strong>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-muted-foreground">Doctor Payable (Earned)</span>
          <strong className="mt-1 block text-lg font-bold tabular-nums">{formatMoney(clinicReport.summary.doctorPayable)}</strong>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-muted-foreground">Total Expenses</span>
          <strong className="mt-1 block text-lg font-bold tabular-nums text-rose-700">{formatMoney(clinicReport.summary.totalExpenses)}</strong>
        </Card>
        <Card className="border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
          <span className="text-xs text-emerald-800 dark:text-emerald-300">Net Profit</span>
          <strong className="mt-1 block text-lg font-bold tabular-nums text-emerald-900 dark:text-emerald-200">{formatMoney(clinicReport.summary.netProfit)}</strong>
        </Card>
      </div>

      {/* Payment Method Breakdown + Department Revenue */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="Payment method breakdown" description="Cash, POS/Card, bKash, Nagad, Rocket, Bank & Online Gateway totals">
          <div className="data-table-wrap">
            <table className="data-table">
              <thead><tr><th>Method</th><th>Tx</th><th>Collected</th><th>Refunded</th><th>Net</th></tr></thead>
              <tbody>
                {clinicReport.paymentMethods.map((pm) => (
                  <tr key={pm.bucket}>
                    <td><strong>{paymentMethodBucketLabel(pm.bucket)}</strong></td>
                    <td className="tabular-nums">{pm.count}</td>
                    <td className="tabular-nums">{formatMoney(pm.collected)}</td>
                    <td className="tabular-nums text-rose-700">{formatMoney(pm.refunded)}</td>
                    <td className="tabular-nums font-bold">{formatMoney(pm.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Revenue by department & expense categories">
          <div className="mb-4 grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-border p-3">
              <span className="text-[11px] text-muted-foreground">Healthcare</span>
              <strong className="mt-0.5 block text-sm font-bold tabular-nums">{formatMoney(summary.revenueByDomain.HEALTHCARE)}</strong>
            </div>
            <div className="rounded-lg border border-border p-3">
              <span className="text-[11px] text-muted-foreground">Commerce</span>
              <strong className="mt-0.5 block text-sm font-bold tabular-nums">{formatMoney(summary.revenueByDomain.COMMERCE)}</strong>
            </div>
            <div className="rounded-lg border border-border p-3">
              <span className="text-[11px] text-muted-foreground">Learning</span>
              <strong className="mt-0.5 block text-sm font-bold tabular-nums">{formatMoney(summary.revenueByDomain.LEARNING)}</strong>
            </div>
          </div>
          <div className="space-y-1.5 text-xs">
            {clinicReport.expenseByCategory.map((e) => (
              <div className="flex items-center justify-between rounded border border-border/60 px-3 py-1.5" key={e.category}>
                <span>{e.label} ({e.count})</span>
                <strong className="tabular-nums text-rose-700">{formatMoney(e.amount)}</strong>
              </div>
            ))}
            {!clinicReport.expenseByCategory.length ? (
              <p className="text-muted-foreground">No expenses recorded in this period.</p>
            ) : null}
          </div>
        </SectionCard>
      </div>

      {/* Doctor-wise Earning & Commission Report */}
      <SectionCard title="Doctor-wise report" description="Appointments, gross fees, clinic commission, doctor payable, withdrawn & pending balances.">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Doctor</th>
                <th>Visits</th>
                <th>Gross Fee</th>
                <th>Collected</th>
                <th>Clinic Comm.</th>
                <th>Doctor Payable</th>
                <th>Pending Payout</th>
              </tr>
            </thead>
            <tbody>
              {clinicReport.doctorRows.map((d) => (
                <tr key={d.doctorName}>
                  <td><strong>{d.doctorName}</strong><span>{d.department}</span></td>
                  <td className="tabular-nums">{d.appointments}</td>
                  <td className="tabular-nums">{formatMoney(d.grossFee)}</td>
                  <td className="tabular-nums">{formatMoney(d.collected)}</td>
                  <td className="tabular-nums text-teal-700">{formatMoney(d.clinicCommission)}</td>
                  <td className="tabular-nums font-semibold">{formatMoney(d.doctorEarning)}</td>
                  <td className="tabular-nums font-bold text-amber-700">{formatMoney(d.pendingPayout)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Approved by Super Admin (Course Enrollments) */}
      <SectionCard
        title="Approved by Super Admin (Course Enrollments)"
        description={`${approvedCourseRows.length} course enrollment${approvedCourseRows.length === 1 ? "" : "s"} approved without payment · Total waived: ${formatMoney(totalWaivedCourseFees)}`}
      >
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Course</th>
                <th>Waived Fee</th>
                <th>Status</th>
                <th>Approved By</th>
                <th>Reason</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {approvedCourseRows.map((item) => (
                <tr key={item.enrollmentId}>
                  <td><strong>{item.studentName}</strong><span>{item.studentContact}</span></td>
                  <td>{item.courseTitle}</td>
                  <td className="tabular-nums font-semibold">{formatMoney(item.waivedAmount, item.currency)}</td>
                  <td><Badge variant="success">Approved by Super Admin</Badge></td>
                  <td>{item.approvedByName}</td>
                  <td>{item.reason}</td>
                  <td>{item.approvedAt ? item.approvedAt.toLocaleDateString("en-BD") : "—"}</td>
                </tr>
              ))}
              {!approvedCourseRows.length ? (
                <tr>
                  <td className="py-6 text-center text-muted-foreground" colSpan={7}>
                    No Super Admin course approvals in this period.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Due & Pending Report */}
      <SectionCard
        title="Due & pending report"
        description={`Patient/customer due: ${formatMoney(clinicReport.summary.totalDueOutstanding)} · Pending doctor payouts: ${formatMoney(clinicReport.summary.pendingDoctorPayouts)}`}
      >
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Reference</th><th>Department</th><th>Customer</th><th>Total Bill</th><th>Paid</th><th>Due</th><th>Status</th></tr></thead>
            <tbody>
              {clinicReport.dueAccounts.slice(0, 25).map((acc) => (
                <tr key={acc.referenceCode}>
                  <td className="font-mono font-semibold">{acc.referenceCode}</td>
                  <td>{acc.domain}</td>
                  <td>{acc.customerName}</td>
                  <td className="tabular-nums">{formatMoney(acc.amountDue)}</td>
                  <td className="tabular-nums text-emerald-700">{formatMoney(acc.netPaid)}</td>
                  <td className="tabular-nums font-bold text-amber-700">{formatMoney(acc.outstanding)}</td>
                  <td><Badge variant="warning">{acc.status}</Badge></td>
                </tr>
              ))}
              {!clinicReport.dueAccounts.length ? (
                <tr><td className="py-6 text-center text-muted-foreground" colSpan={7}>No outstanding unpaid balances.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Recent finance activity" description={`${summary.pendingVerification} account${summary.pendingVerification === 1 ? "" : "s"} awaiting verification.`}>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Receipt</th><th>Department</th><th>Reference</th><th>Type</th><th>Status</th><th>Amount</th></tr></thead>
            <tbody>
              {transactions.map((transaction) => (
                <tr key={transaction.id}>
                  <td><strong>{transaction.code}</strong><span>{transaction.createdAt.toLocaleDateString("en-BD")}</span></td>
                  <td>{transaction.account.domain}</td>
                  <td>{transaction.account.referenceCode}</td>
                  <td>{transaction.type}</td>
                  <td>{transaction.status}</td>
                  <td className="tabular-nums">{formatMoney(transaction.amount, transaction.account.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
