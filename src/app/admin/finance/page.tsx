import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  Calculator,
  ClipboardCheck,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { MetricCard, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAdminSession } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { formatMoney } from "@/lib/commerce/money";
import { getClinicFinancialReport } from "@/lib/finance/clinic-service";
import { paymentMethodBucketLabel } from "@/lib/finance/clinic-rules";
import { canFinanceDomainAction, paymentWorkspacePath } from "@/lib/finance/department-access";
import { financeReportSummary, listFinanceTransactions } from "@/lib/finance/queries";

export const dynamic = "force-dynamic";

export default async function FinanceOverviewPage() {
  const session = await requireAdminSession("/admin/finance");
  const canViewOverview =
    hasPermission(session.user, "system.reports.financial-report.view") ||
    hasPermission(session.user, "system.finance.payment.view");
  if (!canViewOverview) redirect("/admin?error=permission-denied");

  const [summary, transactions, clinicReport] = await Promise.all([
    financeReportSummary(),
    listFinanceTransactions(undefined, 12),
    getClinicFinancialReport({ periodLabel: "All time" }),
  ]);

  const departmentLinks = [
    { domain: "HEALTHCARE" as const, label: "Appointment payments", helper: "Doctor & appointment" },
    { domain: "COMMERCE" as const, label: "E-commerce payments", helper: "Orders & refunds" },
    { domain: "LEARNING" as const, label: "Course payments", helper: "Enrollments & learning" },
  ].filter((item) => canFinanceDomainAction(session.user, item.domain, "view"));

  const suiteModules = [
    {
      href: "/admin/finance/billing",
      title: "Billing & Fee Structure",
      desc: "Doctor visit-type fees, counter Cash/POS/MFS collection, extra charges, discounts & auto-invoices.",
      Icon: ReceiptText,
    },
    {
      href: "/admin/finance/payouts",
      title: "Doctor Commission & Payouts",
      desc: "Revenue split rules, doctor wallets, bank/MFS settlement records & pending balances.",
      Icon: Wallet,
    },
    {
      href: "/admin/finance/refunds",
      title: "Cancellation & Refunds",
      desc: "Refund policy logic and Request → Approved → Refunded / Rejected tracking.",
      Icon: RotateCcw,
    },
    {
      href: "/admin/finance/expenses",
      title: "Expenses & Daily Cash",
      desc: "Reception counter closing, cash handover variance & category-wise clinic expenses.",
      Icon: Banknote,
    },
    {
      href: "/admin/reports",
      title: "Reports & Profit Exports",
      desc: "Daily/weekly/monthly P&L, doctor-wise report, due list & CSV/Excel/PDF downloads.",
      Icon: Calculator,
    },
    {
      href: "/admin/finance/audit",
      title: "Audit Log & RBAC Matrix",
      desc: "Immutable void-only financial trail and role permissions for Admin, Accountant, Receptionist & Doctor.",
      Icon: ShieldCheck,
    },
  ];

  return (
    <div className="admin-page finance-overview-page space-y-6">
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Finance & reports" }]}
        eyebrow="Cross-department finance"
        title="Financial overview"
        description="Read-only overall payment health, verified revenue, refunds, outstanding balances, and recent ledger activity. Operational payment actions stay inside the owning department."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link className="ui-button ui-button-secondary" href="/admin/finance/billing">
              Billing &amp; fees
            </Link>
            <Link className="ui-button ui-button-primary" href="/admin/reports">
              Revenue reports
            </Link>
          </div>
        }
      />

      <div className="metric-grid metric-grid-four">
        <MetricCard icon="reports" label="Net verified revenue" value={formatMoney(summary.netRevenue)} helper="All departments" tone="success" />
        <MetricCard icon="file" label="Verified payments" value={formatMoney(summary.verifiedPayments)} helper="Audited ledger" tone="commerce" />
        <MetricCard icon="activity" label="Verified refunds" value={formatMoney(summary.verifiedRefunds)} helper="Audited ledger" tone="warning" />
        <MetricCard icon="cart" label="Current outstanding" value={formatMoney(summary.outstandingApprox)} helper={`${summary.pendingVerification} pending verification`} tone="neutral" />
      </div>

      {/* Profit & Payable Highlight Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <Card className="border-border p-4">
          <span className="text-xs font-medium text-muted-foreground">Clinic commission</span>
          <strong className="mt-1 block text-xl font-bold tabular-nums text-foreground">
            {formatMoney(clinicReport.summary.clinicCommission)}
          </strong>
          <small className="text-xs text-muted-foreground">From paid consultations</small>
        </Card>
        <Card className="border-border p-4">
          <span className="text-xs font-medium text-muted-foreground">Pending doctor payouts</span>
          <strong className="mt-1 block text-xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
            {formatMoney(clinicReport.summary.pendingDoctorPayouts)}
          </strong>
          <small className="text-xs text-muted-foreground">Unsettled doctor wallet balance</small>
        </Card>
        <Card className="border-border p-4">
          <span className="text-xs font-medium text-muted-foreground">Recorded expenses</span>
          <strong className="mt-1 block text-xl font-bold tabular-nums text-rose-700 dark:text-rose-400">
            {formatMoney(clinicReport.summary.totalExpenses)}
          </strong>
          <small className="text-xs text-muted-foreground">Active non-voided clinic costs</small>
        </Card>
        <Card className="border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
          <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300">Estimated net profit</span>
          <strong className="mt-1 block text-xl font-bold tabular-nums text-emerald-900 dark:text-emerald-200">
            {formatMoney(clinicReport.summary.netProfit)}
          </strong>
          <small className="text-xs text-emerald-700/80 dark:text-emerald-300/80">
            Net revenue − doctor share − expenses
          </small>
        </Card>
      </div>

      {/* Finance Suite Workspaces */}
      <SectionCard
        title="Clinic & platform finance suite"
        description="Open dedicated workspaces for billing, doctor wallets & payouts, refunds, daily cash closing, reports, and immutable audit logs."
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {suiteModules.map((mod) => {
            const Icon = mod.Icon;
            return (
              <Link
                className="group flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 transition hover:border-teal-500/60 hover:bg-secondary/30"
                href={mod.href}
                key={mod.href}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex size-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300">
                      <Icon className="size-4" />
                    </span>
                    <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700" />
                  </div>
                  <strong className="block text-sm font-semibold text-foreground">{mod.title}</strong>
                  <p className="text-xs leading-relaxed text-muted-foreground">{mod.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </SectionCard>

      {/* Revenue by Domain + Method Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="Revenue by department">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border p-3.5">
              <span className="text-xs text-muted-foreground">Healthcare</span>
              <strong className="mt-1 block text-lg font-bold tabular-nums">
                {formatMoney(summary.revenueByDomain.HEALTHCARE)}
              </strong>
            </div>
            <div className="rounded-lg border border-border p-3.5">
              <span className="text-xs text-muted-foreground">Commerce</span>
              <strong className="mt-1 block text-lg font-bold tabular-nums">
                {formatMoney(summary.revenueByDomain.COMMERCE)}
              </strong>
            </div>
            <div className="rounded-lg border border-border p-3.5">
              <span className="text-xs text-muted-foreground">Learning</span>
              <strong className="mt-1 block text-lg font-bold tabular-nums">
                {formatMoney(summary.revenueByDomain.LEARNING)}
              </strong>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Payment method breakdown">
          <div className="flex flex-wrap gap-2">
            {clinicReport.paymentMethods.map((pm) => (
              <div
                className="flex min-w-[140px] flex-1 flex-col rounded-lg border border-border bg-secondary/20 px-3 py-2"
                key={pm.bucket}
              >
                <span className="text-[11px] font-medium text-muted-foreground">
                  {paymentMethodBucketLabel(pm.bucket)}
                </span>
                <strong className="text-sm font-bold tabular-nums text-foreground">
                  {formatMoney(pm.net)}
                </strong>
                <small className="text-[10.5px] text-muted-foreground">{pm.count} tx</small>
              </div>
            ))}
          </div>
        </SectionCard>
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
        action={
          <Link className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline" href="/admin/finance/transactions">
            <ClipboardCheck className="size-3.5" />
            View full ledger
          </Link>
        }
        title="Recent overall payment activity"
        description="Cross-department ledger summary. This page is read-only."
      >
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Receipt</TableHead><TableHead>Department</TableHead><TableHead>Reference</TableHead><TableHead>Type</TableHead><TableHead>Status</TableHead><TableHead>Amount</TableHead></TableRow></TableHeader>
            <TableBody>
              {transactions.map((transaction) => (
                <TableRow key={transaction.id}>
                  <TableCell><strong>{transaction.code}</strong><span>{transaction.createdAt.toLocaleString("en-BD", { timeZone: "Asia/Dhaka" })}</span></TableCell>
                  <TableCell>{transaction.account.domain}</TableCell>
                  <TableCell><strong>{transaction.account.referenceCode}</strong><span>{transaction.account.description}</span></TableCell>
                  <TableCell>{transaction.type}</TableCell>
                  <TableCell>
                    <Badge variant={transaction.status === "VERIFIED" ? "success" : transaction.status === "VOIDED" ? "secondary" : transaction.status === "REJECTED" ? "destructive" : "warning"}>
                      {transaction.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="tabular-nums font-semibold">{formatMoney(transaction.amount, transaction.account.currency)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
