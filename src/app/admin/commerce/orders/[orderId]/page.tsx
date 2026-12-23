import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { ManualPaymentReviewCard } from "@/components/finance/manual-payment-review-card";
import { WhatsAppQuickButton } from "@/components/messaging/whatsapp-quick-button";
import { requirePermission } from "@/lib/auth/authorization";
import { canFinanceDomainAction, paymentWorkspacePath } from "@/lib/finance/department-access";
import { formatMoney } from "@/lib/commerce/money";
import { hasPermission } from "@/lib/auth/session";
import {
  availableOrderTransitions,
  availableRefundTransitions,
  orderStatusLabel,
  type CommerceOrderState,
  type RefundState,
} from "@/lib/commerce/status";
import { COMMON_COURIERS, formatDateInputValue } from "@/lib/commerce/tracking";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

type AddressRecord = Record<string, unknown>;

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

function addressRecord(value: unknown): AddressRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as AddressRecord;
}

function addressText(address: AddressRecord, key: string): string | null {
  const value = address[key];
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized || null;
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const session = await requirePermission("commerce.orders.order.view", "/admin/commerce/orders");
  const canViewFinance = canFinanceDomainAction(session.user, "COMMERCE", "view");
  const canVerifyFinance = canFinanceDomainAction(session.user, "COMMERCE", "verify");
  const canUpdateStatus = hasPermission(session.user, "commerce.orders.order.update-status");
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
      ? db.paymentAccount.findUnique({
          where: {
            domain_referenceType_referenceId: {
              domain: "COMMERCE",
              referenceType: "CommerceOrder",
              referenceId: orderId,
            },
          },
          select: {
            id: true,
            paidAmount: true,
            refundedAmount: true,
            currency: true,
            status: true,
            transactions: {
              where: { type: "PAYMENT" },
              orderBy: { createdAt: "desc" },
              take: 10,
              select: {
                id: true,
                code: true,
                amount: true,
                method: true,
                status: true,
                transactionReference: true,
                note: true,
                createdAt: true,
                verifiedAt: true,
              },
            },
          },
        })
      : Promise.resolve(null),
  ]);

  if (!order) notFound();

  const orderState = order.status as CommerceOrderState;
  const orderTransitions = availableOrderTransitions(orderState).filter((status) => status !== "REFUNDED");
  const canEditTracking =
    canUpdateStatus && orderState !== "CANCELLED" && orderState !== "REFUNDED";
  const estimatedDeliveryValue = formatDateInputValue(order.estimatedDeliveryAt);
  const netPaid = paymentAccount
    ? Math.max(0, Number(paymentAccount.paidAmount) - Number(paymentAccount.refundedAmount))
    : null;

  const shippingAddress = addressRecord(order.shippingAddress);
  const streetAddress = [
    addressText(shippingAddress, "addressLine1"),
    addressText(shippingAddress, "addressLine2"),
  ]
    .filter((value): value is string => Boolean(value))
    .join(", ");

  const deliveryRows = [
    { label: "Address", value: streetAddress || null },
    { label: "Area", value: addressText(shippingAddress, "area") },
    { label: "Upazila", value: addressText(shippingAddress, "upazila") },
    { label: "City", value: addressText(shippingAddress, "city") },
    { label: "District", value: addressText(shippingAddress, "district") },
    { label: "Postal code", value: addressText(shippingAddress, "postalCode") },
    { label: "Country", value: addressText(shippingAddress, "country") },
  ].filter((row): row is { label: string; value: string } => Boolean(row.value));

  return (
    <div className="admin-page commerce-order-detail-page">
      <PageHeader
        eyebrow="Order operations"
        title={order.code}
        description={`${order.customerName} · ${order.customerPhone}`}
        actions={
          <div className="invoice-inline-actions">
            <WhatsAppQuickButton
              contextId={order.id}
              contextType="ORDER"
              returnTo={`/admin/commerce/orders/${order.id}`}
            />
            <Link className="ui-button ui-button-secondary" href={`/track-order?code=${encodeURIComponent(order.code)}`}>Track view</Link>
            <Link className="ui-button ui-button-secondary" href="/admin/commerce/orders">Back</Link>
            <Link className="ui-button ui-button-primary" href={`/admin/commerce/orders/${order.id}/invoice`}>Invoice</Link>
          </div>
        }
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <div className="commerce-order-workspace">
        <main className="commerce-order-main-stack">
          <SectionCard className="commerce-order-items-card" title="Order items">
            <div className="commerce-order-items commerce-order-items-polished">
              {order.items.map((item) => (
                <article key={item.id}>
                  <div className="commerce-order-item-primary">
                    <strong>{item.productName}</strong>
                    <span>{item.variantName} · {item.sku}</span>
                  </div>
                  <div className="commerce-order-item-quantity">
                    <span>Qty {item.quantity}</span>
                    <strong>{formatMoney(item.unitPrice.toString())} each</strong>
                  </div>
                  <div className="commerce-order-item-total">
                    <span>Line total</span>
                    <strong>{formatMoney(item.lineTotal.toString())}</strong>
                  </div>
                </article>
              ))}
            </div>
          </SectionCard>

          <SectionCard className="commerce-order-timeline-card" title="Timeline">
            <ol className="commerce-timeline commerce-order-timeline-list">
              {order.statusHistory.map((event) => (
                <li key={event.id}>
                  <div className="commerce-order-timeline-marker" aria-hidden="true" />
                  <div className="commerce-order-timeline-heading">
                    <strong>{orderStatusLabel(event.toStatus as CommerceOrderState)}</strong>
                    <span>{event.createdAt.toLocaleString("en-BD")}</span>
                  </div>
                  {event.note ? <p>{event.note}</p> : <p className="muted-copy">No operational note.</p>}
                </li>
              ))}
            </ol>
          </SectionCard>

          {order.refundRequests.length ? (
            <SectionCard className="commerce-order-refunds-card" title="Refund requests">
              <div className="commerce-refund-list">
                {order.refundRequests.map((refund) => {
                  const refundState = refund.status as RefundState;
                  const refundTransitions = availableRefundTransitions(refundState);

                  if (refundTransitions.length === 0) {
                    return (
                      <article className="commerce-refund-row is-terminal" key={refund.id}>
                        <div className="commerce-refund-primary">
                          <span className="commerce-refund-label">Refund amount</span>
                          <strong>{formatMoney(refund.amount.toString())}</strong>
                          <p>{refund.reason}</p>
                        </div>
                        <StatusBadge tone={refundTone(refundState)}>{refundState}</StatusBadge>
                        <div className="commerce-refund-terminal-meta">
                          <strong>{refundState === "COMPLETED" ? "Refund closed" : "Request closed"}</strong>
                          <span>{refund.resolutionNote || "No resolution note recorded."}</span>
                          {refund.resolvedAt ? <span>{refund.resolvedAt.toLocaleString("en-BD")}</span> : null}
                          <span>Requested by {refund.user.name}</span>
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
                      <div className="commerce-refund-primary">
                        <span className="commerce-refund-label">Refund amount</span>
                        <strong>{formatMoney(refund.amount.toString())}</strong>
                        <p>{refund.reason}</p>
                        <span className="muted-copy">Requested by {refund.user.name}</span>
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
              </div>
            </SectionCard>
          ) : null}
        </main>

        <aside className="commerce-order-side-stack">
          <section className="commerce-order-summary commerce-order-operations-card">
            <div className="commerce-order-card-heading">
              <div>
                <span className="commerce-order-card-kicker">Order status</span>
                <h2>Operations</h2>
              </div>
              <StatusBadge tone={orderTone(orderState)}>{orderStatusLabel(orderState)}</StatusBadge>
            </div>

            <div className="commerce-order-overview">
              <div>
                <span>Payment</span>
                <strong>{order.paymentStatus.replaceAll("_", " ")}</strong>
              </div>
              <div>
                <span>Order total</span>
                <strong>{formatMoney(order.grandTotal.toString())}</strong>
              </div>
            </div>

            {orderTransitions.length > 0 && canUpdateStatus ? (
              <form action={`/api/admin/commerce/orders/${order.id}/status`} method="post">
                <datalist id="holy-life-couriers">
                  {COMMON_COURIERS.map((courier) => (
                    <option key={courier} value={courier} />
                  ))}
                </datalist>
                <label>
                  Next status
                  <select defaultValue="" name="status" required>
                    <option disabled value="">Select next status</option>
                    {orderTransitions.map((status) => (
                      <option key={status} value={status}>{orderStatusLabel(status)}</option>
                    ))}
                  </select>
                </label>
                <input maxLength={500} name="note" placeholder="Operational / customer-visible note" />
                <details className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs">
                  <summary className="cursor-pointer font-semibold text-slate-700">
                    Attach courier &amp; tracking (optional)
                  </summary>
                  <div className="mt-2.5 grid gap-2">
                    <input
                      defaultValue={order.courierName ?? ""}
                      list="holy-life-couriers"
                      maxLength={120}
                      name="courierName"
                      placeholder="Courier name (e.g. Steadfast Courier)"
                    />
                    <input
                      defaultValue={order.trackingNumber ?? ""}
                      maxLength={120}
                      name="trackingNumber"
                      placeholder="Tracking number / consignment ID"
                    />
                    <input
                      defaultValue={order.trackingUrl ?? ""}
                      maxLength={500}
                      name="trackingUrl"
                      placeholder="Tracking URL (https://...)"
                      type="url"
                    />
                    <label className="grid gap-1 text-[11px] font-medium text-slate-600">
                      Estimated delivery date
                      <input
                        defaultValue={estimatedDeliveryValue}
                        name="estimatedDeliveryAt"
                        type="date"
                      />
                    </label>
                  </div>
                </details>
                <button className="ui-button ui-button-primary" type="submit">Update status</button>
              </form>
            ) : (
              <div className="commerce-terminal-state" role="status">
                <strong>{orderTransitions.length > 0 ? "Read-only access" : "Workflow closed"}</strong>
                <span>
                  {orderTransitions.length > 0
                    ? "Order status update permission is required to change status."
                    : terminalOrderCopy(orderState)}
                </span>
              </div>
            )}

            <div className="admin-form-stack commerce-order-finance">
              <div className="commerce-order-finance-heading">
                <strong>Finance reconciliation</strong>
                <span>Verified ledger position for this order.</span>
              </div>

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
                  <div className="invoice-inline-actions">
                    <Link
                      className="ui-button ui-button-secondary"
                      href={`${paymentWorkspacePath("COMMERCE", "manual")}?search=${encodeURIComponent(order.code)}`}
                    >
                      Open finance ledger
                    </Link>
                    <Link className="ui-button ui-button-quiet" href={`/admin/finance/invoices/${paymentAccount.id}`}>Payment invoice</Link>
                  </div>
                  <ManualPaymentReviewCard
                    canVerify={canVerifyFinance}
                    currency={paymentAccount.currency}
                    manualReferenceHint={order.manualPaymentReference}
                    returnTo={`/admin/commerce/orders/${order.id}`}
                    transactions={paymentAccount.transactions}
                  />
                </>
              ) : canViewFinance ? (
                <>
                  <p className="muted-copy">No linked finance account is available for this order yet.</p>
                  <Link
                    className="ui-button ui-button-secondary"
                    href={`${paymentWorkspacePath("COMMERCE", "manual")}?search=${encodeURIComponent(order.code)}`}
                  >
                    Search finance ledger
                  </Link>
                </>
              ) : (
                <p className="muted-copy">
                  Finance reconciliation is available to admins with finance-view permission.
                </p>
              )}
            </div>
          </section>

          <SectionCard className="commerce-order-delivery-section" title="Delivery">
            <div className="commerce-address-card commerce-delivery-card">
              <div className="commerce-delivery-recipient">
                <strong>{order.customerName}</strong>
                <span>{order.customerPhone}</span>
              </div>

              {deliveryRows.length ? (
                <dl className="commerce-delivery-grid">
                  {deliveryRows.map((row) => (
                    <div key={row.label}>
                      <dt>{row.label}</dt>
                      <dd>{row.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="muted-copy">No structured delivery address is available.</p>
              )}

              {order.customerNote ? (
                <div className="commerce-delivery-note">
                  <span>Customer note</span>
                  <p>{order.customerNote}</p>
                </div>
              ) : null}

              <div className="mt-4 space-y-2.5 border-t border-slate-200/80 pt-3.5">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Shipment &amp; courier tracking
                  </strong>
                  {order.trackingUrl ? (
                    <a
                      className="text-xs font-semibold text-teal-700 hover:underline"
                      href={order.trackingUrl}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      Open courier link
                    </a>
                  ) : null}
                </div>

                <dl className="commerce-delivery-grid">
                  <div>
                    <dt>Courier</dt>
                    <dd>{order.courierName || "Not assigned"}</dd>
                  </div>
                  <div>
                    <dt>Tracking #</dt>
                    <dd>{order.trackingNumber || "Not added"}</dd>
                  </div>
                  <div>
                    <dt>Est. delivery</dt>
                    <dd>
                      {order.estimatedDeliveryAt
                        ? order.estimatedDeliveryAt.toLocaleDateString("en-BD", {
                            dateStyle: "medium",
                            timeZone: "Asia/Dhaka",
                          })
                        : "Not set"}
                    </dd>
                  </div>
                </dl>

                {canEditTracking ? (
                  <form
                    action={`/api/admin/commerce/orders/${order.id}/status`}
                    className="grid gap-2 pt-2"
                    method="post"
                  >
                    <input name="intent" type="hidden" value="tracking" />
                    <input
                      className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                      defaultValue={order.courierName ?? ""}
                      list="holy-life-couriers"
                      maxLength={120}
                      name="courierName"
                      placeholder="Courier name"
                    />
                    <input
                      className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                      defaultValue={order.trackingNumber ?? ""}
                      maxLength={120}
                      name="trackingNumber"
                      placeholder="Tracking number"
                    />
                    <input
                      className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                      defaultValue={order.trackingUrl ?? ""}
                      maxLength={500}
                      name="trackingUrl"
                      placeholder="Tracking URL (https://...)"
                      type="url"
                    />
                    <input
                      aria-label="Estimated delivery date"
                      className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                      defaultValue={estimatedDeliveryValue}
                      name="estimatedDeliveryAt"
                      type="date"
                    />
                    <input
                      className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                      maxLength={500}
                      name="note"
                      placeholder="Tracking update note for customer (optional)"
                    />
                    <button className="ui-button ui-button-secondary" type="submit">
                      Save tracking details
                    </button>
                  </form>
                ) : null}
              </div>
            </div>
          </SectionCard>
        </aside>
      </div>
    </div>
  );
}
