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

export const dynamic = "force-dynamic";

export default async function SuperAdminCommerceDepartmentPage() {
  await requireSuperAdminSession("/super-admin/departments/commerce");

  const [activeProducts, lowStockVariants, pendingOrders, requestedRefunds, recentOrders] = await Promise.all([
    db.product.count({ where: { status: "ACTIVE" } }),
    db.productVariant.count({ where: { isActive: true, stockOnHand: { lte: 5 } } }),
    db.commerceOrder.count({ where: { status: "PENDING" } }),
    db.refundRequest.count({ where: { status: "REQUESTED" } }),
    db.commerceOrder.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, code: true, customerName: true, status: true, paymentStatus: true, grandTotal: true, currency: true, createdAt: true },
    }),
  ]);

  return (
    <div className="admin-page department-control-page department-control-commerce">
      <PageHeader
        breadcrumbs={[{ label: "Super Admin", href: "/super-admin" }, { label: "Department control", href: "/super-admin/control/departments" }, { label: "E-commerce" }]}
        eyebrow="Owner department overview"
        title="E-commerce control"
        description="Owner-level commerce status with direct access to products, inventory, orders, refunds, reviews, shipping, and reporting."
        actions={<ButtonLink href="/admin/commerce" icon="shop">Open commerce operations</ButtonLink>}
      />

      <div className="metric-grid metric-grid-four department-control-metrics">
        <MetricCard icon="inventory" label="Active products" value={String(activeProducts)} helper="Published catalog" tone="commerce" />
        <MetricCard icon="inventory" label="Low-stock variants" value={String(lowStockVariants)} helper="5 units or fewer" tone={lowStockVariants ? "warning" : "success"} />
        <MetricCard icon="cart" label="Pending orders" value={String(pendingOrders)} helper="Needs processing" tone={pendingOrders ? "warning" : "success"} />
        <MetricCard icon="activity" label="Refund requests" value={String(requestedRefunds)} helper="Open requests" tone={requestedRefunds ? "warning" : "success"} />
      </div>

      <SectionCard className="department-operational-card" title="Operational access" description="Open the commerce workspace you need.">
        <div className="platform-control-grid department-action-grid department-action-grid-wide">
          <ButtonLink href="/admin/commerce/products" variant="secondary">Products</ButtonLink>
          <ButtonLink href="/admin/commerce/products/inventory" variant="secondary">Inventory</ButtonLink>
          <ButtonLink href="/admin/commerce/orders" variant="secondary">Orders</ButtonLink>
          <ButtonLink href="/admin/commerce/orders/returns" variant="secondary">Returns & refunds</ButtonLink>
          <ButtonLink href="/admin/commerce/reviews" variant="secondary">Reviews</ButtonLink>
          <ButtonLink href="/admin/commerce/settings" variant="secondary">Shipping settings</ButtonLink>
        </div>
      </SectionCard>

      <SectionCard className="department-data-card" title="Recent orders" description={`${recentOrders.length} latest orders`} action={<ButtonLink href="/admin/commerce/orders" variant="quiet">Manage orders</ButtonLink>}>
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Order</TableHead><TableHead>Customer</TableHead><TableHead>Status</TableHead><TableHead>Payment</TableHead><TableHead>Total</TableHead></TableRow></TableHeader>
            <TableBody>
              {recentOrders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell><strong>{order.code}</strong><span>{order.createdAt.toLocaleDateString("en-BD")}</span></TableCell>
                  <TableCell>{order.customerName}</TableCell>
                  <TableCell><StatusBadge tone={order.status === "DELIVERED" ? "success" : order.status === "CANCELLED" ? "danger" : "info"}>{order.status}</StatusBadge></TableCell>
                  <TableCell><StatusBadge tone={order.paymentStatus === "PAID" ? "success" : order.paymentStatus === "UNPAID" ? "warning" : "info"}>{order.paymentStatus}</StatusBadge></TableCell>
                  <TableCell className="tabular-nums font-semibold">{order.currency} {order.grandTotal.toString()}</TableCell>
                </TableRow>
              ))}
              {!recentOrders.length ? <TableRow className="hover:bg-transparent"><TableCell colSpan={5}>No orders have been placed yet.</TableCell></TableRow> : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
