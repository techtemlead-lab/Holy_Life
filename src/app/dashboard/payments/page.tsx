import Link from "next/link";
import { EmptyState, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { listUnifiedPayments } from "@/lib/dashboard/queries";
import { dashboardStatusTone, titleCaseStatus } from "@/lib/dashboard/status";

export const dynamic = "force-dynamic";

const dateFormatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export default async function UnifiedPaymentsPage() {
  const session = await requireAuthenticatedSession("/dashboard/payments");
  const records = await listUnifiedPayments(session.user.id);

  return (
    <div className="dashboard-page">
      <PageHeader
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Payments" }]}
        eyebrow="Unified finance"
        title="Payment history"
        description="Appointment fees, store payments, and paid course enrollment records in one list."
      />
      <SectionCard title="Payment records" description={`${records.length} account record${records.length === 1 ? "" : "s"}.`}>
        {records.length ? (
          <div className="data-table-wrap">
            <table className="data-table unified-payment-table">
              <thead><tr><th>Department</th><th>Reference</th><th>Date</th><th>Method</th><th>Status</th><th>Amount</th></tr></thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id}>
                    <td><StatusBadge tone="info">{titleCaseStatus(record.department)}</StatusBadge></td>
                    <td><Link href={record.href}><strong>{record.reference}</strong><span>{record.description}</span></Link></td>
                    <td>{dateFormatter.format(record.occurredAt)}</td>
                    <td>{titleCaseStatus(record.method)}</td>
                    <td><StatusBadge tone={dashboardStatusTone(record.status)}>{titleCaseStatus(record.status)}</StatusBadge></td>
                    <td><strong>{formatMoney(record.amount, record.currency)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon="file" title="No payment history" description="Payment-related records will appear after an appointment, order, or paid enrollment." />}
      </SectionCard>
    </div>
  );
}
