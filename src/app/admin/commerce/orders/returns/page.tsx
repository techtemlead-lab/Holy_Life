import Link from "next/link";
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
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page() {
  await requirePermission("commerce.orders.refund.approve", "/admin/commerce/orders/returns");
  const refunds = await db.refundRequest.findMany({
    include: { order: true, user: { select: { name: true, email: true, phone: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="admin-page">
      <PageHeader eyebrow="Returns" title="Refund requests" description="Refund cannot exceed the captured order amount." />
      <SectionCard title="Requests">
        {refunds.length ? (
          <div className="data-table-wrap">
            <Table className="data-table">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {refunds.map((refund) => (
                  <TableRow key={refund.id}>
                    <TableCell><strong>{refund.order.code}</strong><span>{refund.createdAt.toLocaleString("en-BD")}</span></TableCell>
                    <TableCell>{refund.user.name}</TableCell>
                    <TableCell className="tabular-nums font-semibold">{formatMoney(refund.amount.toString())}</TableCell>
                    <TableCell><StatusBadge tone={refund.status === "COMPLETED" ? "success" : refund.status === "REJECTED" ? "danger" : "warning"}>{refund.status}</StatusBadge></TableCell>
                    <TableCell className="text-right"><Link className="table-action-link" href={`/admin/commerce/orders/${refund.orderId}`}>Open order</Link></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : <p className="muted-copy">No refund requests.</p>}
      </SectionCard>
    </div>
  );
}
