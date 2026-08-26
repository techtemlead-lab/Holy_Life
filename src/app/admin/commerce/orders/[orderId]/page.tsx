import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import {
  availableOrderTransitions,
  availableRefundTransitions,
  orderStatusLabel,
  type CommerceOrderState,
  type RefundState,
} from "@/lib/commerce/status";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

function orderTone(status: CommerceOrderState): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "DELIVERED") return "success";
  if (status === "CANCELLED") return "danger";
  if (status === "REFUNDED") return "info";
  if (status === "PENDING" || status === "CONFIRMED") return "warning";
  return "neutral";
}

function refundTone(status: RefundState): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "COMPLETED") return "success";
  if (status === "REJECTED") return "danger";
  if (status === "APPROVED") return "info";
  return "warning";
}

function terminalOrderCopy(status: CommerceOrderState): string {
  if (status === "REFUNDED") return "This order is fully refunded. Order workflow controls are closed.";
  if (status === "CANCELLED") return "This order is cancelled. Order workflow controls are closed.";
  if (status === "DELIVERED") return "Delivery is complete. Any refund must be managed through the refund workflow below.";
  return "No further operational status transition is available.";
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const session = await requirePermission("commerce.orders.order.view", "/admin/commerce/orders");
  const canViewFinance = hasPermission(session.user, "system.finance.payment.view");
  const { orderId } = await params;
  const query = await searchParams;

  const [order, paymentAccount] = await Promise.all([
    db.commerceOrder.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: "asc" } },
        refundRequests: {
          include: { user: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    canViewFinance
      ? db.paymentAccount.findFirst({
          where: {
            domain: "COMMERCE",
            referenceType: "ORDER",
            referenceId: orderId,
          },
          select: {
            paidAmount: true,
            refundedAmount: true,
            currency: true,
          },
        })
      : Promise.resolve(null),
  ]);

  if (!order) notFound();

  const orderState = order.status as CommerceOrderState;
  const orderTransitions = availableOrderTransitions(orderState).filter((status) => status !== "REFUNDED");
  const netPaid = paymentAccount
    ? Math.max(0, Number(paymentAccount.paidAmount) - Number(paymentAccount.refundedAmount))
    : null;

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="Order operations"
        title={order.code}
        description={`${order.customerName} · ${order.customerPhone}`}
        actions={<Link className="ui-button ui-button-secondary" href="/admin/commerce/orders">Back</Link>}
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <div className="commerce-order-detail-grid">
        <SectionCard title="Order items">
          <div className="commerce-order-items">
            {order.items.map((item) => (
              <article key={item.id}>
                <div>
                  <strong>{item.productName}</strong>
                  <span>{item.variantName} · {item.sku}</span>
                </div>
                <span>{item.quantity} × {formatMoney(item.unitPrice.toString())}</span>
                <strong>{formatMoney(item.lineTotal.toString())}</strong>
              </article>
            ))}
          </div>
        </SectionCard>

        <aside className="commerce-order-summary">
          <h2>Operations</h2>
          <StatusBadge tone={orderTone(orderState)}>{orderStatusLabel(orderState)}</StatusBadge>

          <div>
            <span>Payment</span>
            <strong>{order.paymentStatus.replaceAll("_", " ")}</strong>
          </div>
          <div>
            <span>Total</span>
            <strong>{formatMoney(order.grandTotal.toString())}</strong>
          </div>

          {orderTransitions.length > 0 ? (
            <form action={`/api/admin/commerce/orders/${order.id}/status`} method="post">
              <label>
                Next status
                <select defaultValue="" name="status" required>
                  <option disabled value="">Select next status</option>
                  {orderTransitions.map((status) => (
                    <option key={status} value={status}>{orderStatusLabel(status)}</option>
                  ))}
                </select>
              </label>
              <input maxLength={500} name="note" placeholder="Operational note" />
              <button className="ui-button ui-button-primary" type="submit">Update status</button>
            </form>
          ) : (
            <div className="commerce-terminal-state" role="status">
              <strong>Workflow closed</strong>
              <span>{terminalOrderCopy(orderState)}</span>
            </div>
          )}

          <div className="admin-form-stack commerce-order-finance">
            <p className="muted-copy">Payment changes are recorded in the auditable manual finance ledger.</p>

            {canViewFinance && paymentAccount ? (
              <>
                <div className="commerce-finance-summary" aria-label="Order finance reconciliation">
                  <div>
                    <span>Verified paid</span>
                    <strong>{formatMoney(paymentAccount.paidAmount, paymentAccount.currency)}</strong>
                  </div>
                  <div>
                    <span>Refunded</span>
                    <strong>{formatMoney(paymentAccount.refundedAmount, paymentAccount.currency)}</strong>
                  </div>
                  <div>
                    <span>Net paid</span>
                    <strong>{formatMoney(netPaid ?? 0, paymentAccount.currency)}</strong>
                  </div>
                </div>
                <Link
                  className="ui-button ui-button-secondary"
                  href={`/admin/finance/payments?search=${encodeURIComponent(order.code)}`}
                >
                  Open finance ledger
                </Link>
              </>
            ) : canViewFinance ? (
              <p className="muted-copy">No linked finance account was found for this order.</p>
            ) : (
              <p className="muted-copy">
                A Finance Manager or another admin with finance-view permission must record the payment.
              </p>
            )}
          </div>
        </aside>
      </div>

      <div className="two-column-grid">
        <SectionCard title="Delivery">
          <div className="commerce-address-card">
            <strong>{order.customerName}</strong>
            <span>{order.customerPhone}</span>
            <pre>{JSON.stringify(order.shippingAddress, null, 2)}</pre>
            <p>{order.customerNote}</p>
          </div>
        </SectionCard>

        <SectionCard title="Timeline">
          <ol className="commerce-timeline">
            {order.statusHistory.map((event) => (
              <li key={event.id}>
                <strong>{orderStatusLabel(event.toStatus as CommerceOrderState)}</strong>
                <span>{event.createdAt.toLocaleString("en-BD")}</span>
                <p>{event.note}</p>
              </li>
            ))}
          </ol>
        </SectionCard>
      </div>

      {order.refundRequests.length ? (
        <SectionCard title="Refund requests">
          {order.refundRequests.map((refund) => {
            const refundState = refund.status as RefundState;
            const refundTransitions = availableRefundTransitions(refundState);

            if (refundTransitions.length === 0) {
              return (
                <article className="commerce-refund-row is-terminal" key={refund.id}>
                  <div>
                    <strong>{refund.user.name} · {formatMoney(refund.amount.toString())}</strong>
                    <p>{refund.reason}</p>
                  </div>
                  <StatusBadge tone={refundTone(refundState)}>{refundState}</StatusBadge>
                  <div className="commerce-refund-terminal-meta">
                    <strong>{refundState === "COMPLETED" ? "Refund closed" : "Request closed"}</strong>
                    <span>{refund.resolutionNote || "No resolution note recorded."}</span>
                    {refund.resolvedAt ? <span>{refund.resolvedAt.toLocaleString("en-BD")}</span> : null}
                  </div>
                </article>
              );
            }

            return (
              <form
                action={`/api/admin/commerce/refunds/${refund.id}`}
                className="commerce-refund-row"
                method="post"
                key={refund.id}
              >
                <div>
                  <strong>{refund.user.name} · {formatMoney(refund.amount.toString())}</strong>
                  <p>{refund.reason}</p>
                </div>
                <StatusBadge tone={refundTone(refundState)}>{refundState}</StatusBadge>
                <div className="commerce-refund-action-fields">
                  <select defaultValue="" name="status" required>
                    <option disabled value="">Select next status</option>
                    {refundTransitions.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                  <input maxLength={500} name="resolutionNote" placeholder="Resolution note" />
                </div>
                <button className="ui-button ui-button-secondary" type="submit">Resolve</button>
              </form>
            );
          })}
        </SectionCard>
      ) : null}
    </div>
  );
}
