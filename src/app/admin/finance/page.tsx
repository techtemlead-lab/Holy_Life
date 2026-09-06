import Link from "next/link";
import { MetricCard, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { canFinanceDomainAction, paymentWorkspacePath } from "@/lib/finance/department-access";
import { financeReportSummary, listFinanceTransactions } from "@/lib/finance/queries";

export const dynamic = "force-dynamic";

export default async function FinanceOverviewPage() {
  const session = await requirePermission("system.reports.financial-report.view", "/admin/finance");
  const [summary, transactions] = await Promise.all([
    financeReportSummary(),
    listFinanceTransactions(undefined, 12),
  ]);

  const departmentLinks = [
    { domain: "HEALTHCARE" as const, label: "Appointment payments", helper: "Doctor & appointment" },
    { domain: "COMMERCE" as const, label: "E-commerce payments", helper: "Orders & refunds" },
    { domain: "LEARNING" as const, label: "Course payments", helper: "Enrollments & learning" },
  ].filter((item) => canFinanceDomainAction(session.user, item.domain, "view"));

  return (
    <div className="admin-page finance-overview-page">
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Finance & reports" }]}
        eyebrow="Cross-department finance"
        title="Financial overview"
        description="Read-only overall payment health, verified revenue, refunds, outstanding balances, and recent ledger activity. Operational payment actions stay inside the owning department."
        actions={<Link className="ui-button ui-button-secondary" href="/admin/reports">Revenue reports</Link>}
      />

      <div className="metric-grid metric-grid-four">
        <MetricCard icon="reports" label="Net verified revenue" value={formatMoney(summary.netRevenue)} helper="All departments" tone="success" />
        <MetricCard icon="file" label="Verified payments" value={formatMoney(summary.verifiedPayments)} helper="Audited ledger" tone="commerce" />
        <MetricCard icon="activity" label="Verified refunds" value={formatMoney(summary.verifiedRefunds)} helper="Audited ledger" tone="warning" />
        <MetricCard icon="cart" label="Current outstanding" value={formatMoney(summary.outstandingApprox)} helper={`${summary.pendingVerification} pending verification`} tone="neutral" />
      </div>

      <div className="three-column-grid finance-domain-summary-grid">
        <SectionCard title="Healthcare revenue"><strong className="finance-report-number">{formatMoney(summary.revenueByDomain.HEALTHCARE)}</strong><span className="muted-copy">Appointment payments</span></SectionCard>
        <SectionCard title="Commerce revenue"><strong className="finance-report-number">{formatMoney(summary.revenueByDomain.COMMERCE)}</strong><span className="muted-copy">Order payments</span></SectionCard>
        <SectionCard title="Learning revenue"><strong className="finance-report-number">{formatMoney(summary.revenueByDomain.LEARNING)}</strong><span className="muted-copy">Course payments</span></SectionCard>
      </div>

      {departmentLinks.length ? (
        <SectionCard title="Department payment workspaces" description="Payment confirmation and operational actions are owned by the department that created the charge.">
          <div className="finance-department-link-grid">
            {departmentLinks.map((item) => (
              <Link className="finance-department-link-card" href={paymentWorkspacePath(item.domain, "manual")} key={item.domain}>
                <strong>{item.label}</strong>
                <span>{item.helper}</span>
                <small>Open payment workspace →</small>
              </Link>
            ))}
          </div>
        </SectionCard>
      ) : null}

      <SectionCard
        action={canFinanceDomainAction(session.user, "HEALTHCARE", "view") || canFinanceDomainAction(session.user, "COMMERCE", "view") || canFinanceDomainAction(session.user, "LEARNING", "view") ? undefined : <Link className="ui-button ui-button-secondary" href="/admin/reports">Open reports</Link>}
        title="Recent overall payment activity"
        description="Cross-department ledger summary. This page is read-only."
      >
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Receipt</th><th>Department</th><th>Reference</th><th>Type</th><th>Status</th><th>Amount</th></tr></thead>
            <tbody>
              {transactions.map((transaction) => (
                <tr key={transaction.id}>
                  <td><strong>{transaction.code}</strong><span>{transaction.createdAt.toLocaleString("en-BD", { timeZone: "Asia/Dhaka" })}</span></td>
                  <td>{transaction.account.domain}</td>
                  <td><strong>{transaction.account.referenceCode}</strong><span>{transaction.account.description}</span></td>
                  <td>{transaction.type}</td>
                  <td>{transaction.status}</td>
                  <td>{formatMoney(transaction.amount, transaction.account.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
