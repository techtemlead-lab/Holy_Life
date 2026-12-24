import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { listFinanceTransactions } from "@/lib/finance/queries";
import { paymentStatusLabel } from "@/lib/finance/status";
import { reportDate } from "@/lib/finance/validation";

export const dynamic = "force-dynamic";

export default async function FinanceTransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requirePermission("system.finance.payment.view", "/admin/finance/transactions");
  const query = await searchParams;
  const transactions = await listFinanceTransactions({
    from: reportDate(query.from),
    to: reportDate(query.to, true),
  });

  return (
    <div className="admin-page">
      <PageHeader eyebrow="Finance & reports" title="Overall transaction ledger" description="Read-only cross-department payment, refund, verification, rejection, and gateway activity. Operational actions remain inside Appointment, E-commerce, and Course payment workspaces." />
      <SectionCard title="Date filter">
        <AutoFilterForm className="finance-filter-form">
          <input defaultValue={query.from ?? ""} name="from" type="date" />
          <input defaultValue={query.to ?? ""} name="to" type="date" />
        </AutoFilterForm>
      </SectionCard>
      <SectionCard title="Transactions" description={`${transactions.length} record${transactions.length === 1 ? "" : "s"}`}>
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Receipt</TableHead><TableHead>Reference</TableHead><TableHead>User</TableHead><TableHead>Type</TableHead><TableHead>Status</TableHead><TableHead>Amount</TableHead><TableHead>Verified by</TableHead></TableRow></TableHeader>
            <TableBody>
              {transactions.map((transaction) => (
                <TableRow key={transaction.id}>
                  <TableCell><strong>{transaction.code}</strong><span>{transaction.createdAt.toLocaleString("en-BD", { timeZone: "Asia/Dhaka" })}</span></TableCell>
                  <TableCell><strong>{transaction.account.referenceCode}</strong><span>{paymentStatusLabel(transaction.account.domain)}</span></TableCell>
                  <TableCell>{transaction.account.user?.name ?? "—"}<span>{transaction.account.user?.phone ?? transaction.account.user?.email ?? ""}</span></TableCell>
                  <TableCell>{paymentStatusLabel(transaction.type)}<span>{transaction.method ? paymentStatusLabel(transaction.method) : transaction.gatewayAttemptId ? "Online gateway" : "—"}</span></TableCell>
                  <TableCell><StatusBadge tone={transaction.status === "VERIFIED" ? "success" : transaction.status === "REJECTED" ? "danger" : "warning"}>{paymentStatusLabel(transaction.status)}</StatusBadge></TableCell>
                  <TableCell className="tabular-nums font-semibold">{formatMoney(transaction.amount, transaction.account.currency)}</TableCell>
                  <TableCell>{transaction.verifiedBy?.name ?? "Pending"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
