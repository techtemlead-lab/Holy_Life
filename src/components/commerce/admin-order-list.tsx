import Link from "next/link";
import { Truck } from "lucide-react";
import { CopyTrxButton } from "@/components/finance/copy-trx-button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  EmptyState,
  ManagementSearch,
  MetricCard,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { commerceSummary } from "@/lib/commerce/queries";
import {
  availableOrderTransitions,
  orderStatusLabel,
  type CommerceOrderState,
} from "@/lib/commerce/status";
import { db } from "@/lib/db";
import { canFinanceDomainAction } from "@/lib/finance/department-access";
import { paymentStatusLabel } from "@/lib/finance/status";
import { cn } from "@/lib/utils";

function tone(status: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "DELIVERED") return "success";
  if (["CANCELLED", "REFUNDED"].includes(status)) return "danger";
  if (["PENDING", "CONFIRMED"].includes(status)) return "warning";
  return "info";
}

function orderMethodPillClass(method: string | null | undefined): string {
  switch (method) {
    case "BKASH":
      return "border-pink-200 bg-pink-50 text-pink-800";
    case "NAGAD":
      return "border-orange-200 bg-orange-50 text-orange-800";
    case "ROCKET":
      return "border-purple-200 bg-purple-50 text-purple-800";
    case "CASH":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    default:
      return "border-slate-200 bg-slate-100 text-slate-800";
  }
}

const PIPELINE_FILTERS = [
  { key: "", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "PROCESSING", label: "Processing" },
  { key: "SHIPPED", label: "Shipped" },
  { key: "DELIVERED", label: "Delivered" },
  { key: "CANCELLED", label: "Cancelled" },
] as const;

export async function AdminOrderList({
  mode = "all",
  error,
  success,
  query = "",
  status = "",
  payment = "",
}: {
  mode?: "all" | "pending";
  error?: string;
  success?: string;
  query?: string;
  status?: string;
  payment?: string;
}) {
  const q = query.trim().slice(0, 120);
  const selectedStatus = status.trim().slice(0, 40);
  const selectedPayment = payment.trim().slice(0, 40);
  const basePath = mode === "pending" ? "/admin/commerce/orders/pending" : "/admin/commerce/orders";

  const normalizedTrx = q ? q.replace(/\s+/g, "").toUpperCase() : "";
  const matchedOrderAccounts = q
    ? await db.paymentAccount.findMany({
        where: {
          domain: "COMMERCE",
          referenceType: "CommerceOrder",
          transactions: {
            some: {
              OR: [
                { transactionReference: { contains: q, mode: "insensitive" } },
                { normalizedTransactionReference: { contains: normalizedTrx } },
                { note: { contains: q, mode: "insensitive" } },
              ],
            },
          },
        },
        select: { referenceId: true },
        take: 100,
      })
    : [];
  const matchedOrderIds = matchedOrderAccounts.map((acc) => acc.referenceId);

  const [session, summary, rawOrders, statusCounts] = await Promise.all([
    getCurrentSession(),
    commerceSummary(),
    db.commerceOrder.findMany({
      where: {
        ...(mode === "pending" ? { status: { in: ["PENDING", "CONFIRMED", "PROCESSING"] } } : {}),
        ...(q
          ? {
              OR: [
                { code: { contains: q, mode: "insensitive" } },
                { customerName: { contains: q, mode: "insensitive" } },
                { customerPhone: { contains: q } },
                { manualPaymentReference: { contains: q, mode: "insensitive" } },
                { trackingNumber: { contains: q, mode: "insensitive" } },
                { courierName: { contains: q, mode: "insensitive" } },
                ...(matchedOrderIds.length > 0 ? [{ id: { in: matchedOrderIds } }] : []),
              ],
            }
          : {}),
      },
      include: { items: true },
      orderBy: { createdAt: "desc" },
      take: 300,
    }),
    db.commerceOrder.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const canUpdateStatus = Boolean(
    session && hasPermission(session.user, "commerce.orders.order.update-status"),
  );
  const canVerifyFinance = Boolean(
    session && canFinanceDomainAction(session.user, "COMMERCE", "verify"),
  );
  const countByStatus = new Map(statusCounts.map((row) => [row.status, row._count._all]));
  const totalCount = statusCounts.reduce((sum, row) => sum + row._count._all, 0);

  const orders = rawOrders.filter(
    (order) =>
      (!selectedStatus || order.status === selectedStatus) &&
      (!selectedPayment || order.paymentStatus === selectedPayment),
  );

  const orderIds = orders.map((order) => order.id);
  const orderPaymentAccounts = orderIds.length
    ? await db.paymentAccount.findMany({
        where: {
          domain: "COMMERCE",
          referenceType: "CommerceOrder",
          referenceId: { in: orderIds },
        },
        select: {
          referenceId: true,
          transactions: {
            where: { type: "PAYMENT" },
            orderBy: { createdAt: "desc" },
            take: 5,
            select: {
              id: true,
              method: true,
              status: true,
              transactionReference: true,
              note: true,
            },
          },
        },
      })
    : [];
  const paymentAccountByOrderId = new Map(
    orderPaymentAccounts.map((acc) => [acc.referenceId, acc]),
  );

  const currentQueryParams = new URLSearchParams();
  if (q) currentQueryParams.set("q", q);
  if (selectedStatus) currentQueryParams.set("status", selectedStatus);
  if (selectedPayment) currentQueryParams.set("payment", selectedPayment);
  const currentListPath = currentQueryParams.toString()
    ? `${basePath}?${currentQueryParams.toString()}`
    : basePath;

  const filterHref = (statusKey: string) => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (statusKey) sp.set("status", statusKey);
    if (selectedPayment) sp.set("payment", selectedPayment);
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  return (
    <div className="admin-page">
      <PageHeader
        actions={
          <Link className="ui-button ui-button-secondary" href="/track-order">
            <Truck className="size-4" />
            Customer tracker
          </Link>
        }
        description="Process orders, attach courier tracking numbers, and keep customers updated in real time."
        eyebrow="E-commerce"
        title={mode === "pending" ? "Pending orders" : "Order management"}
      />

      <div className="metric-grid">
        <MetricCard
          helper="Open workflow"
          icon="cart"
          label="Pending work"
          tone="warning"
          value={String(summary.pendingOrders)}
        />
        <MetricCard
          helper="Lifetime"
          icon="package"
          label="All orders"
          tone="commerce"
          value={String(summary.totalOrders)}
        />
        <MetricCard
          helper="Non-cancelled"
          icon="reports"
          label="Order value"
          tone="success"
          value={formatMoney(summary.revenue)}
        />
      </div>

      {error ? <div className="form-alert error">{error}</div> : null}
      {success ? <div className="form-alert success">{success}</div> : null}

      <SectionCard
        description={`${orders.length} order${orders.length === 1 ? "" : "s"}`}
        title="Orders"
      >
        <div className="mb-3 flex flex-wrap items-center gap-1.5 px-1">
          {PIPELINE_FILTERS.map((item) => {
            const active = selectedStatus === item.key;
            const count = item.key ? (countByStatus.get(item.key as CommerceOrderState) ?? 0) : totalCount;
            return (
              <Link
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition",
                  active
                    ? "border-emerald-800 bg-emerald-800 text-white! dark:border-emerald-600 dark:bg-emerald-600"
                    : "border-border bg-card text-foreground hover:bg-secondary",
                )}
                href={filterHref(item.key)}
                key={item.key || "all"}
                style={active ? { color: "#ffffff" } : undefined}
              >
                <span>{item.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums",
                    active ? "bg-white/20 text-white" : "bg-secondary text-muted-foreground",
                  )}
                >
                  {count}
                </span>
              </Link>
            );
          })}
        </div>

        <ManagementSearch
          action={basePath}
          filterCount={2}
          hasActiveFilters={Boolean(selectedStatus || selectedPayment)}
          placeholder="Search order code, customer, phone, TrxID or tracking #"
          query={q}
          resultLabel={`${orders.length} shown`}
        >
          <select
            aria-label="Filter orders by status"
            className="management-filter-control"
            defaultValue={selectedStatus}
            name="status"
          >
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="PROCESSING">Processing</option>
            <option value="SHIPPED">Shipped</option>
            <option value="DELIVERED">Delivered</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="REFUNDED">Refunded</option>
          </select>
          <select
            aria-label="Filter orders by payment status"
            className="management-filter-control"
            defaultValue={selectedPayment}
            name="payment"
          >
            <option value="">All payments</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PENDING_VERIFICATION">Pending verification</option>
            <option value="PAID">Paid</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
            <option value="PARTIALLY_PAID">Partially paid</option>
          </select>
        </ManagementSearch>

        {orders.length === 0 ? (
          <EmptyState
            description="Change the search or filters."
            icon="cart"
            title="No matching orders"
          />
        ) : (
          <div className="data-table-wrap">
            <Table className="data-table">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Tracking</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => {
                  const transitions = availableOrderTransitions(
                    order.status as CommerceOrderState,
                  ).filter((next) => next !== "REFUNDED");

                  return (
                    <TableRow key={order.id}>
                      <TableCell>
                        <strong className="block font-mono text-xs font-semibold text-foreground">
                          {order.code}
                        </strong>
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">
                          {order.createdAt.toLocaleString("en-BD")}
                        </span>
                      </TableCell>
                      <TableCell>
                        <strong className="block text-[13px] font-semibold text-foreground">
                          {order.customerName}
                        </strong>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {order.customerPhone}
                        </span>
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={tone(order.status)}>
                          {orderStatusLabel(order.status)}
                        </StatusBadge>
                      </TableCell>
                      <TableCell>
                        {order.courierName || order.trackingNumber ? (
                          <div className="space-y-0.5 text-xs">
                            {order.courierName ? (
                              <strong className="block text-foreground">{order.courierName}</strong>
                            ) : null}
                            {order.trackingNumber ? (
                              <span className="font-mono text-[11px] text-muted-foreground">
                                {order.trackingNumber}
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">Not assigned</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {(() => {
                          const acc = paymentAccountByOrderId.get(order.id);
                          const pendingTx = acc?.transactions.find((t) => t.status === "PENDING") ?? null;
                          const refTx =
                            pendingTx ??
                            acc?.transactions.find((t) => Boolean(t.transactionReference)) ??
                            null;
                          const trxDisplay = refTx?.transactionReference ?? order.manualPaymentReference;
                          return (
                            <div className="space-y-1.5 text-xs">
                              <span className="inline-block font-semibold text-foreground">
                                {order.paymentStatus.replaceAll("_", " ")}
                              </span>
                              {trxDisplay || refTx?.note ? (
                                <div
                                  className={cn(
                                    "max-w-[225px] space-y-1.5 rounded-lg border p-2 text-[10px]",
                                    pendingTx
                                      ? "border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30"
                                      : "border-border bg-secondary/40",
                                  )}
                                >
                                  <div className="flex items-center justify-between gap-1.5">
                                    {refTx?.method ? (
                                      <span
                                        className={cn(
                                          "rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide",
                                          orderMethodPillClass(refTx.method),
                                        )}
                                      >
                                        {paymentStatusLabel(refTx.method)}
                                      </span>
                                    ) : (
                                      <span className="text-[9px] font-bold uppercase text-muted-foreground">Manual</span>
                                    )}
                                    <span
                                      className={cn(
                                        "text-[9px] font-bold uppercase",
                                        pendingTx ? "text-amber-800 dark:text-amber-300" : "text-muted-foreground",
                                      )}
                                    >
                                      {pendingTx ? "Review" : refTx?.status ?? ""}
                                    </span>
                                  </div>
                                  {trxDisplay ? (
                                    <div className="flex items-center justify-between gap-1 rounded border border-border bg-card px-1.5 py-1">
                                      <code className="min-w-0 break-all font-mono font-bold text-foreground">
                                        {trxDisplay}
                                      </code>
                                      <CopyTrxButton className="px-1 text-[9px]" value={trxDisplay} />
                                    </div>
                                  ) : null}
                                  {refTx?.note ? (
                                    <p className="line-clamp-2 text-muted-foreground">{refTx.note}</p>
                                  ) : null}
                                  {pendingTx && canVerifyFinance ? (
                                    <form
                                      action={`/api/admin/finance/transactions/${pendingTx.id}/review`}
                                      className="flex items-center gap-1.5 pt-0.5"
                                      method="post"
                                    >
                                      <input name="returnTo" type="hidden" value={currentListPath} />
                                      <button
                                        className="inline-flex h-6 flex-1 cursor-pointer items-center justify-center rounded-md bg-emerald-700 px-2 text-[10px] font-semibold !text-white hover:bg-emerald-800"
                                        name="status"
                                        style={{ backgroundColor: "#047857", color: "#ffffff" }}
                                        type="submit"
                                        value="VERIFIED"
                                      >
                                        Verify
                                      </button>
                                      <button
                                        className="inline-flex h-6 cursor-pointer items-center justify-center rounded-md border border-rose-200 bg-card px-2 text-[10px] font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/40"
                                        name="status"
                                        type="submit"
                                        value="REJECTED"
                                      >
                                        Reject
                                      </button>
                                    </form>
                                  ) : null}
                                </div>
                              ) : null}
                            </div>
                          );
                        })()}
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-semibold tabular-nums text-foreground">
                        {formatMoney(order.grandTotal.toString())}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {canUpdateStatus && transitions.length > 0 ? (
                            <form
                              action={`/api/admin/commerce/orders/${order.id}/status`}
                              className="flex items-center gap-1.5"
                              method="post"
                            >
                              <input name="returnTo" type="hidden" value={currentListPath} />
                              <select
                                aria-label={`Change status for ${order.code}`}
                                className="h-8 rounded-md border border-input bg-card px-2 text-xs text-foreground"
                                defaultValue=""
                                name="status"
                                required
                              >
                                <option disabled value="">
                                  Move to…
                                </option>
                                {transitions.map((next) => (
                                  <option key={next} value={next}>
                                    {orderStatusLabel(next)}
                                  </option>
                                ))}
                              </select>
                              <button
                                className="h-8 rounded-md bg-emerald-800 px-2.5 text-xs font-semibold text-white! transition hover:bg-emerald-900"
                                style={{ color: "#ffffff" }}
                                type="submit"
                              >
                                Update
                              </button>
                            </form>
                          ) : null}
                          <Link
                            className="inline-flex h-8 items-center rounded-md border border-border bg-card px-2.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
                            href={`/admin/commerce/orders/${order.id}`}
                          >
                            Open
                          </Link>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
