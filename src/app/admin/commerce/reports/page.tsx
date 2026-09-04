import Link from "next/link";
import type { CommerceOrderStatus, CommercePaymentStatus, Prisma } from "@/generated/prisma/client";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { ButtonLink, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

type ReportPeriod = "7D" | "30D" | "90D" | "ALL";
type ReportView = "OVERVIEW" | "SALES" | "PAYMENTS" | "INVENTORY" | "ENGAGEMENT";
type ReportQuery = { period?: string; view?: string };

const REPORT_VIEWS: Array<{ value: ReportView; label: string; hint: string }> = [
  { value: "OVERVIEW", label: "Overview", hint: "Key commerce signals" },
  { value: "SALES", label: "Sales & orders", hint: "Revenue, orders, products" },
  { value: "PAYMENTS", label: "Payments", hint: "Collections and refunds" },
  { value: "INVENTORY", label: "Inventory", hint: "Stock and movement" },
  { value: "ENGAGEMENT", label: "Coupons & reviews", hint: "Promotion and feedback" },
];

const OPERATIONAL_ORDER_STATUSES: CommerceOrderStatus[] = ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"];

function reportPeriod(value?: string): ReportPeriod {
  return value === "7D" || value === "90D" || value === "ALL" ? value : "30D";
}

function reportView(value?: string): ReportView {
  return value === "SALES" || value === "PAYMENTS" || value === "INVENTORY" || value === "ENGAGEMENT"
    ? value
    : "OVERVIEW";
}

function reportHref(period: ReportPeriod, view: ReportView): string {
  return `/admin/commerce/reports?period=${period}&view=${view}`;
}

function periodStart(period: ReportPeriod): Date | undefined {
  if (period === "ALL") return undefined;
  const days = period === "7D" ? 7 : period === "90D" ? 90 : 30;
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

function periodLabel(period: ReportPeriod): string {
  if (period === "7D") return "Last 7 days";
  if (period === "90D") return "Last 90 days";
  if (period === "ALL") return "All time";
  return "Last 30 days";
}

function orderStatusTone(status: CommerceOrderStatus): "success" | "warning" | "danger" | "info" | "neutral" {
  if (status === "DELIVERED") return "success";
  if (status === "CANCELLED" || status === "REFUNDED") return "danger";
  if (status === "PENDING") return "warning";
  if (status === "SHIPPED") return "info";
  return "neutral";
}

function paymentStatusTone(status: CommercePaymentStatus): "success" | "warning" | "info" | "neutral" {
  if (status === "PAID") return "success";
  if (status === "REFUNDED") return "info";
  if (status === "PENDING_VERIFICATION" || status === "PARTIAL") return "warning";
  return "neutral";
}

export default async function Page({ searchParams }: { searchParams: Promise<ReportQuery> }) {
  await requirePermission("commerce.reports.commerce-report.view", "/admin/commerce/reports");

  const query = await searchParams;
  const period = reportPeriod(query.period);
  const view = reportView(query.view);
  const from = periodStart(period);
  const createdAt: Prisma.DateTimeFilter | undefined = from ? { gte: from } : undefined;
  const orderPeriodWhere: Prisma.CommerceOrderWhereInput = createdAt ? { createdAt } : {};
  const operationalOrderWhere: Prisma.CommerceOrderWhereInput = {
    ...orderPeriodWhere,
    status: { in: OPERATIONAL_ORDER_STATUSES },
  };

  const [
    operationalTotals,
    operationalOrders,
    allOrders,
    orderStatuses,
    paymentStatuses,
    topProducts,
    movements,
    verifiedPayments,
    verifiedRefunds,
    paymentAccounts,
    lowStockVariants,
    couponPerformanceRaw,
    reviewSignal,
  ] = await Promise.all([
    db.commerceOrder.aggregate({
      where: operationalOrderWhere,
      _sum: { subtotal: true, discountTotal: true, shippingTotal: true, taxTotal: true, grandTotal: true },
    }),
    db.commerceOrder.count({ where: operationalOrderWhere }),
    db.commerceOrder.count({ where: orderPeriodWhere }),
    db.commerceOrder.groupBy({
      by: ["status"],
      where: orderPeriodWhere,
      _count: { _all: true },
      _sum: { grandTotal: true },
    }),
    db.commerceOrder.groupBy({
      by: ["paymentStatus"],
      where: orderPeriodWhere,
      _count: { _all: true },
      _sum: { grandTotal: true },
    }),
    db.commerceOrderItem.groupBy({
      by: ["productId", "productName"],
      where: {
        order: {
          is: {
            status: { notIn: ["CANCELLED", "REFUNDED"] },
            ...(createdAt ? { createdAt } : {}),
          },
        },
      },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { lineTotal: "desc" } },
      take: 10,
    }),
    db.stockMovement.findMany({
      where: createdAt ? { createdAt } : undefined,
      include: { variant: { include: { product: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    db.paymentTransaction.aggregate({
      where: {
        status: "VERIFIED",
        type: "PAYMENT",
        ...(createdAt ? { createdAt } : {}),
        account: { is: { domain: "COMMERCE" } },
      },
      _sum: { amount: true },
    }),
    db.paymentTransaction.aggregate({
      where: {
        status: "VERIFIED",
        type: "REFUND",
        ...(createdAt ? { createdAt } : {}),
        account: { is: { domain: "COMMERCE" } },
      },
      _sum: { amount: true },
    }),
    db.paymentAccount.findMany({
      where: { domain: "COMMERCE" },
      select: { amountDue: true, paidAmount: true, refundedAmount: true, status: true },
    }),
    db.productVariant.findMany({ where: { isActive: true }, select: { stockOnHand: true, lowStockAt: true } }),
    db.couponRedemption.groupBy({
      by: ["couponId"],
      where: createdAt ? { createdAt } : undefined,
      _count: { _all: true },
      _sum: { amount: true },
      orderBy: { _sum: { amount: "desc" } },
      take: 6,
    }),
    db.productReview.aggregate({
      where: { status: "PUBLISHED", ...(createdAt ? { createdAt } : {}) },
      _avg: { rating: true },
      _count: { _all: true },
    }),
  ]);

  const couponNames = couponPerformanceRaw.length
    ? await db.coupon.findMany({
        where: { id: { in: couponPerformanceRaw.map((item) => item.couponId) } },
        select: { id: true, code: true, name: true },
      })
    : [];
  const couponNameMap = new Map(couponNames.map((coupon) => [coupon.id, coupon]));

  const orderRevenue = Number(operationalTotals._sum.grandTotal ?? 0);
  const subtotal = Number(operationalTotals._sum.subtotal ?? 0);
  const discounts = Number(operationalTotals._sum.discountTotal ?? 0);
  const shipping = Number(operationalTotals._sum.shippingTotal ?? 0);
  const taxes = Number(operationalTotals._sum.taxTotal ?? 0);
  const averageOrder = operationalOrders ? orderRevenue / operationalOrders : 0;
  const paid = Number(verifiedPayments._sum.amount ?? 0);
  const refunded = Number(verifiedRefunds._sum.amount ?? 0);
  const netCollected = Math.max(0, paid - refunded);
  const currentOutstanding = paymentAccounts.reduce((sum, account) => {
    const netPaid = Math.max(0, Number(account.paidAmount) - Number(account.refundedAmount));
    return sum + Math.max(0, Number(account.amountDue) - netPaid);
  }, 0);
  const pendingVerification = paymentAccounts.filter((account) => account.status === "PENDING_VERIFICATION").length;
  const lowStock = lowStockVariants.filter((variant) => variant.stockOnHand <= variant.lowStockAt).length;
  const publishedAverage = reviewSignal._avg.rating ? reviewSignal._avg.rating.toFixed(1) : "—";

  return (
    <div className="admin-page commerce-report-page">
      <PageHeader
        eyebrow="Commerce analytics"
        title="Sales & inventory reports"
        description="Focused commerce reports grouped into clear subsections so large datasets stay readable and operational signals are easier to compare."
        actions={<ButtonLink href="/admin/finance/payments?domain=COMMERCE" variant="secondary">Open commerce payments</ButtonLink>}
      />

      <AutoFilterForm action="/admin/commerce/reports" className="commerce-report-filter-bar">
        <input name="view" type="hidden" value={view} />
        <label>
          <span>Reporting period</span>
          <select defaultValue={period} name="period">
            <option value="7D">Last 7 days</option>
            <option value="30D">Last 30 days</option>
            <option value="90D">Last 90 days</option>
            <option value="ALL">All time</option>
          </select>
        </label>
        <span className="commerce-report-filter-context">{periodLabel(period)} · live database figures</span>
      </AutoFilterForm>

      <nav aria-label="Commerce report sections" className="commerce-report-tabs">
        {REPORT_VIEWS.map((item) => {
          const active = item.value === view;
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={`commerce-report-tab${active ? " is-active" : ""}`}
              href={reportHref(period, item.value)}
              key={item.value}
            >
              <strong>{item.label}</strong>
              <span>{item.hint}</span>
            </Link>
          );
        })}
      </nav>

      {view === "OVERVIEW" ? (
        <section aria-label="Commerce report overview" className="commerce-report-view commerce-report-view-overview">
          <div className="metric-grid metric-grid-four commerce-report-primary-metrics">
            <MetricCard icon="reports" label="Order revenue" value={formatMoney(orderRevenue)} helper="Confirmed through delivered" tone="success" />
            <MetricCard icon="cart" label="Operational orders" value={String(operationalOrders)} helper={`${allOrders} total order(s) in period`} tone="commerce" />
            <MetricCard icon="activity" label="Average order value" value={formatMoney(averageOrder)} helper="Operational order average" tone="neutral" />
            <MetricCard icon="inventory" label="Low stock" value={String(lowStock)} helper="Current active variants" tone="warning" />
          </div>

          <SectionCard className="commerce-report-overview-guide" title="Report workspace" description="Open a subsection for detailed analysis without loading every long report into one continuous page.">
            <div className="commerce-report-directory">
              {REPORT_VIEWS.filter((item) => item.value !== "OVERVIEW").map((item) => (
                <Link href={reportHref(period, item.value)} key={item.value}>
                  <strong>{item.label}</strong>
                  <span>{item.hint}</span>
                  <b aria-hidden="true">→</b>
                </Link>
              ))}
            </div>
          </SectionCard>
        </section>
      ) : null}

      {view === "SALES" ? (
        <section aria-label="Sales and order reports" className="commerce-report-view">
          <div className="commerce-report-section-heading">
            <div><span>Sales & orders</span><h2>Revenue and order performance</h2></div>
            <p>{periodLabel(period)}</p>
          </div>

          <div className="commerce-report-sales-grid">
            <SectionCard className="commerce-report-list-card" title="Revenue composition" description="Operational order totals for the selected period.">
              <div className="commerce-report-value-list">
                <div><span>Item subtotal</span><strong>{formatMoney(subtotal)}</strong></div>
                <div><span>Discounts</span><strong>− {formatMoney(discounts)}</strong></div>
                <div><span>Shipping collected</span><strong>{formatMoney(shipping)}</strong></div>
                <div><span>Tax collected</span><strong>{formatMoney(taxes)}</strong></div>
                <div className="is-total"><span>Order revenue</span><strong>{formatMoney(orderRevenue)}</strong></div>
              </div>
            </SectionCard>

            <SectionCard className="commerce-report-list-card" title="Order status" description="All orders created in the selected period.">
              <div className="commerce-report-status-list">
                {orderStatuses
                  .sort((a, b) => b._count._all - a._count._all)
                  .map((item) => (
                    <div key={item.status}>
                      <StatusBadge tone={orderStatusTone(item.status)}>{item.status}</StatusBadge>
                      <span>{item._count._all} order(s)</span>
                      <strong>{formatMoney((item._sum.grandTotal ?? 0).toString())}</strong>
                    </div>
                  ))}
                {!orderStatuses.length ? <p>No orders in this period.</p> : null}
              </div>
            </SectionCard>
          </div>

          <SectionCard className="commerce-report-list-card commerce-report-tab-wide-card" title="Top products" description="Ranked by line revenue, excluding cancelled and refunded orders.">
            <ol className="commerce-ranked-list">
              {topProducts.map((item) => (
                <li key={item.productId}>
                  <strong>{item.productName}</strong>
                  <span>{item._sum.quantity ?? 0} sold · {formatMoney((item._sum.lineTotal ?? 0).toString())}</span>
                </li>
              ))}
              {!topProducts.length ? <li className="commerce-report-empty-row">No product sales in this period.</li> : null}
            </ol>
          </SectionCard>
        </section>
      ) : null}

      {view === "PAYMENTS" ? (
        <section aria-label="Payment and finance reports" className="commerce-report-view">
          <div className="commerce-report-section-heading">
            <div><span>Payments</span><h2>Collections, refunds and payment state</h2></div>
            <ButtonLink href="/admin/finance/payments?domain=COMMERCE" variant="quiet">Finance ledger</ButtonLink>
          </div>

          <SectionCard
            className="commerce-report-finance-card"
            description="Verified ledger amounts are shown separately from order totals so payment reality is not confused with booked sales."
            title="Payment & finance performance"
          >
            <div className="metric-grid metric-grid-four commerce-report-finance-metrics">
              <MetricCard icon="check" label="Verified payments" value={formatMoney(paid)} helper={periodLabel(period)} tone="success" />
              <MetricCard icon="activity" label="Verified refunds" value={formatMoney(refunded)} helper={periodLabel(period)} tone="warning" />
              <MetricCard icon="reports" label="Net collected" value={formatMoney(netCollected)} helper="Payments less refunds" tone="commerce" />
              <MetricCard icon="file" label="Current outstanding" value={formatMoney(currentOutstanding)} helper={`${pendingVerification} pending verification`} tone="neutral" />
            </div>
          </SectionCard>

          <SectionCard className="commerce-report-list-card commerce-report-tab-medium-card" title="Payment status" description="Checkout payment state for orders in this period.">
            <div className="commerce-report-status-list">
              {paymentStatuses
                .sort((a, b) => b._count._all - a._count._all)
                .map((item) => (
                  <div key={item.paymentStatus}>
                    <StatusBadge tone={paymentStatusTone(item.paymentStatus)}>{item.paymentStatus}</StatusBadge>
                    <span>{item._count._all} order(s)</span>
                    <strong>{formatMoney((item._sum.grandTotal ?? 0).toString())}</strong>
                  </div>
                ))}
              {!paymentStatuses.length ? <p>No payment-state data in this period.</p> : null}
            </div>
          </SectionCard>
        </section>
      ) : null}

      {view === "INVENTORY" ? (
        <section aria-label="Inventory reports" className="commerce-report-view">
          <div className="commerce-report-section-heading">
            <div><span>Inventory</span><h2>Stock health and movement</h2></div>
            <p>{lowStock} low-stock active variant(s)</p>
          </div>

          <div className="metric-grid commerce-report-inventory-metrics">
            <MetricCard icon="inventory" label="Low stock" value={String(lowStock)} helper="Current active variants" tone="warning" />
            <MetricCard icon="activity" label="Movement entries" value={String(movements.length)} helper={`${periodLabel(period)} · latest 20`} tone="neutral" />
          </div>

          <SectionCard className="commerce-report-list-card commerce-report-tab-wide-card" title="Recent stock movement" description="Latest inventory-ledger activity in the selected period.">
            <div className="settings-list commerce-report-stock-list">
              {movements.map((movement) => (
                <div key={movement.id}>
                  <span>
                    <strong>{movement.variant.product.name} · {movement.variant.sku}</strong>
                    <small>{movement.type} {movement.quantity > 0 ? "+" : ""}{movement.quantity} · balance {movement.balanceAfter}</small>
                  </span>
                  <time>{movement.createdAt.toLocaleDateString("en-BD")}</time>
                </div>
              ))}
              {!movements.length ? <p className="commerce-management-empty">No stock movement in this period.</p> : null}
            </div>
          </SectionCard>
        </section>
      ) : null}

      {view === "ENGAGEMENT" ? (
        <section aria-label="Coupon and review reports" className="commerce-report-view">
          <div className="commerce-report-section-heading">
            <div><span>Coupons & reviews</span><h2>Promotion performance and customer feedback</h2></div>
            <ButtonLink href="/admin/commerce/reviews" variant="quiet">Moderate reviews</ButtonLink>
          </div>

          <div className="two-column-grid commerce-report-secondary-grid">
            <SectionCard className="commerce-report-list-card" title="Coupon performance" description="Most valuable redeemed coupons in the selected period.">
              <div className="commerce-report-value-list commerce-report-coupon-list">
                {couponPerformanceRaw.map((item) => {
                  const coupon = couponNameMap.get(item.couponId);
                  return (
                    <div key={item.couponId}>
                      <span><strong>{coupon?.code ?? "Coupon"}</strong><small>{coupon?.name ?? "Historical coupon"} · {item._count._all} use(s)</small></span>
                      <strong>{formatMoney((item._sum.amount ?? 0).toString())}</strong>
                    </div>
                  );
                })}
                {!couponPerformanceRaw.length ? <p>No coupon redemption in this period.</p> : null}
              </div>
            </SectionCard>

            <SectionCard
              className="commerce-report-list-card commerce-report-review-signal"
              title="Customer review signal"
              description="Published product-review signal for the selected period."
            >
              <div className="commerce-report-review-score">
                <strong>{publishedAverage}</strong>
                <span>{publishedAverage === "—" ? "No published ratings" : "out of 5"}</span>
                <small>{reviewSignal._count._all} published review(s)</small>
              </div>
            </SectionCard>
          </div>
        </section>
      ) : null}
    </div>
  );
}
