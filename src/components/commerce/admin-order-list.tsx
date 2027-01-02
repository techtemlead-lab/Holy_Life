import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  MessageSquareText,
  Package,
  Phone,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Truck,
} from "lucide-react";
import { CommerceFilterPills, CommercePageHero } from "@/components/commerce/commerce-ui";
import { CopyTextButton } from "@/components/commerce/copy-text-button";
import { OrderRowExpandable } from "@/components/commerce/order-row-expandable";
import { CopyTrxButton } from "@/components/finance/copy-trx-button";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState, ManagementSearch } from "@/components/ui/panel-ui";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { buildPageWindow, computePaginationMeta } from "@/lib/commerce/pagination";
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

const PAGE_SIZE = 10;

function formatPaymentBadge(status: string): { label: string; cls: string } {
  switch (status) {
    case "PAID":
      return {
        label: "Success",
        cls: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
      };
    case "PENDING_VERIFICATION":
      return {
        label: "Payment Pending",
        cls: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
      };
    case "PARTIALLY_PAID":
      return {
        label: "Partial",
        cls: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
      };
    case "REFUNDED":
      return {
        label: "Refunded",
        cls: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
      };
    case "FAILED":
      return {
        label: "Failed",
        cls: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300",
      };
    default:
      return {
        label: "Unpaid",
        cls: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300",
      };
  }
}

function formatFulfillmentBadge(status: string): { label: string; cls: string } {
  switch (status) {
    case "DELIVERED":
      return {
        label: "Delivered",
        cls: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
      };
    case "SHIPPED":
      return {
        label: "Shipped",
        cls: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
      };
    case "PROCESSING":
      return {
        label: "Processing",
        cls: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
      };
    case "CONFIRMED":
      return {
        label: "Confirmed",
        cls: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300",
      };
    case "CANCELLED":
      return {
        label: "Cancelled",
        cls: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300",
      };
    case "REFUNDED":
      return {
        label: "Refunded",
        cls: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
      };
    default:
      return {
        label: "Unfulfilled",
        cls: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
      };
  }
}

function orderMethodPillClass(method: string | null | undefined): string {
  switch (method) {
    case "BKASH":
      return "border-pink-200 bg-pink-50 text-pink-800 dark:border-pink-900 dark:bg-pink-950/50 dark:text-pink-300";
    case "NAGAD":
      return "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-900 dark:bg-orange-950/50 dark:text-orange-300";
    case "ROCKET":
      return "border-purple-200 bg-purple-50 text-purple-800 dark:border-purple-900 dark:bg-purple-950/50 dark:text-purple-300";
    case "CASH":
      return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300";
    default:
      return "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300";
  }
}

function formatPaymentMethodLabel(method: string): string {
  switch (method) {
    case "ONLINE_GATEWAY":
      return "Online Gateway";
    case "CASH_ON_DELIVERY":
      return "Cash on Delivery";
    case "MANUAL_BKASH":
      return "Manual bKash";
    case "MANUAL_NAGAD":
      return "Manual Nagad";
    case "MANUAL_ROCKET":
      return "Manual Rocket";
    case "MANUAL_BANK":
      return "Bank Transfer";
    default:
      return method
        .toLowerCase()
        .replaceAll("_", " ")
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
}

function formatOrderTimestamp(date: Date, startOfTodayDhaka: Date): string {
  const timeText = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Dhaka",
  });
  if (date >= startOfTodayDhaka) {
    return `Today at ${timeText.toLowerCase()}`;
  }
  const dateText = date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  });
  return `${dateText} at ${timeText.toLowerCase()}`;
}

function parseShippingLocation(value: unknown): {
  street: string | null;
  region: string | null;
  full: string | null;
} {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { street: null, region: null, full: null };
  }
  const addr = value as Record<string, unknown>;
  const pick = (key: string) => {
    const raw = addr[key];
    return typeof raw === "string" && raw.trim() ? raw.trim() : null;
  };
  const splitTokens = (raw: string | null) =>
    raw
      ? raw
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

  const streetSeen = new Set<string>();
  const streetTokens: string[] = [];
  for (const part of [pick("addressLine1"), pick("addressLine2")]) {
    for (const token of splitTokens(part)) {
      const key = token.toLowerCase();
      if (!streetSeen.has(key)) {
        streetSeen.add(key);
        streetTokens.push(token);
      }
    }
  }
  const street = streetTokens.join(", ") || null;
  const streetLower = (street ?? "").toLowerCase();

  const regionSeen = new Set<string>();
  const regionTokens: string[] = [];
  for (const part of [
    pick("area"),
    pick("upazila"),
    pick("city"),
    pick("district"),
    pick("postalCode"),
  ]) {
    for (const token of splitTokens(part)) {
      const key = token.toLowerCase();
      if (streetSeen.has(key) || regionSeen.has(key)) continue;
      if (streetLower && streetLower.includes(key)) continue;
      regionSeen.add(key);
      regionTokens.push(token);
    }
  }
  const region = regionTokens.join(", ") || null;
  const full = [street, region, pick("country")].filter(Boolean).join(", ") || null;
  return { street, region, full };
}

const PIPELINE_FILTERS = [
  { key: "", label: "All", dotColor: undefined },
  { key: "PENDING", label: "Pending", dotColor: "amber" },
  { key: "CONFIRMED", label: "Confirmed", dotColor: "sky" },
  { key: "PROCESSING", label: "Processing", dotColor: "sky" },
  { key: "SHIPPED", label: "Shipped", dotColor: "sky" },
  { key: "DELIVERED", label: "Delivered", dotColor: "emerald" },
  { key: "CANCELLED", label: "Cancelled", dotColor: "rose" },
] as const;

export async function AdminOrderList({
  mode = "all",
  error,
  success,
  query = "",
  status = "",
  payment = "",
  method = "",
  range = "",
  page = 1,
}: {
  mode?: "all" | "pending";
  error?: string;
  success?: string;
  query?: string;
  status?: string;
  payment?: string;
  method?: string;
  range?: string;
  page?: number;
}) {
  const q = query.trim().slice(0, 120);
  const selectedStatus = status.trim().slice(0, 40);
  const selectedPayment = payment.trim().slice(0, 40);
  const selectedMethod = method.trim().slice(0, 40);
  const isTodayOnly = range === "today";
  const basePath = "/admin/commerce/orders";

  const now = new Date();
  const dhakaOffsetMs = 6 * 60 * 60 * 1000;
  const dhakaNow = new Date(now.getTime() + dhakaOffsetMs);
  const startOfTodayDhaka = new Date(
    Date.UTC(dhakaNow.getUTCFullYear(), dhakaNow.getUTCMonth(), dhakaNow.getUTCDate()) -
      dhakaOffsetMs,
  );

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

  const [
    session,
    summary,
    rawOrders,
    statusCounts,
    orderedItemsAgg,
    returnsCount,
    todayOrdersCount,
  ] = await Promise.all([
    getCurrentSession(),
    commerceSummary(),
    db.commerceOrder.findMany({
      where: {
        ...(mode === "pending" ? { status: { in: ["PENDING", "CONFIRMED", "PROCESSING"] } } : {}),
        ...(isTodayOnly ? { createdAt: { gte: startOfTodayDhaka } } : {}),
        ...(q
          ? {
              OR: [
                { code: { contains: q, mode: "insensitive" } },
                { customerName: { contains: q, mode: "insensitive" } },
                { customerPhone: { contains: q } },
                { customerNote: { contains: q, mode: "insensitive" } },
                { manualPaymentReference: { contains: q, mode: "insensitive" } },
                { trackingNumber: { contains: q, mode: "insensitive" } },
                { courierName: { contains: q, mode: "insensitive" } },
                {
                  items: {
                    some: {
                      OR: [
                        { productName: { contains: q, mode: "insensitive" } },
                        { sku: { contains: q, mode: "insensitive" } },
                      ],
                    },
                  },
                },
                ...(matchedOrderIds.length > 0 ? [{ id: { in: matchedOrderIds } }] : []),
              ],
            }
          : {}),
      },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                images: { where: { isPrimary: true }, take: 1, select: { url: true } },
              },
            },
          },
        },
        shippingMethod: { select: { name: true } },
        coupon: { select: { code: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 300,
    }),
    db.commerceOrder.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    db.commerceOrderItem.aggregate({
      _sum: { quantity: true },
    }),
    db.refundRequest.count(),
    db.commerceOrder.count({
      where: { createdAt: { gte: startOfTodayDhaka } },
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
  const deliveredCount = countByStatus.get("DELIVERED") ?? 0;
  const totalOrderedItems = orderedItemsAgg._sum.quantity ?? 0;

  const filteredOrders = rawOrders.filter(
    (order) =>
      (!selectedStatus || order.status === selectedStatus) &&
      (!selectedPayment || order.paymentStatus === selectedPayment) &&
      (!selectedMethod || order.paymentMethod === selectedMethod),
  );

  const pagination = computePaginationMeta({
    totalItems: filteredOrders.length,
    page,
    pageSize: PAGE_SIZE,
  });
  const orders = filteredOrders.slice(pagination.skip, pagination.skip + pagination.pageSize);
  const pageWindow = buildPageWindow(pagination.page, pagination.totalPages);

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

  const buildUrl = (overrides: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams();
    const values: Record<string, string> = {
      q,
      status: selectedStatus,
      payment: selectedPayment,
      method: selectedMethod,
      range: isTodayOnly ? "today" : "",
      page: pagination.page > 1 ? String(pagination.page) : "",
    };
    for (const [k, v] of Object.entries(overrides)) {
      values[k] = v === undefined || v === null ? "" : String(v);
    }
    if (values.page === "1") values.page = "";
    for (const [k, v] of Object.entries(values)) {
      if (v) params.set(k, v);
    }
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const currentListPath = buildUrl({});

  return (
    <div className="admin-page space-y-5 pb-12">
      {/* Clean Top Header */}
      <CommercePageHero className="border-none bg-transparent p-0 shadow-none sm:p-0 dark:bg-transparent">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-[family-name:var(--font-display-stack)] text-[24px] font-bold tracking-tight text-foreground sm:text-[26px]">
              {mode === "pending" ? "Pending Orders" : "Order List"}
            </h1>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              Click any row chevron or item count to inspect products, delivery address, notes, and payment review.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-[12.5px] font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
              href="/admin/commerce/orders/returns"
            >
              <RotateCcw className="size-3.5 text-muted-foreground" />
              Returns
            </Link>
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-[12.5px] font-semibold text-white! shadow-xs transition hover:bg-emerald-800"
              href="/track-order"
              style={{ color: "#ffffff" }}
            >
              <Truck className="size-3.5" />
              Track Order
            </Link>
          </div>
        </div>
      </CommercePageHero>

      {/* Unified 6-Segment KPI Strip (matches mockup) */}
      <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border/90 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%)] md:grid-cols-3 xl:grid-cols-6">
        <Link
          className={cn(
            "flex items-center justify-center gap-2 border-r border-b border-border/80 px-4 py-4 text-center transition xl:border-b-0",
            isTodayOnly
              ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
              : "text-foreground hover:bg-muted/35",
          )}
          href={buildUrl({ range: isTodayOnly ? "" : "today", page: 1 })}
          title={isTodayOnly ? "Click to show all dates" : "Click to filter today's orders"}
        >
          <CalendarDays className={cn("size-4 shrink-0", isTodayOnly ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground")} />
          <div className="text-left">
            <span className="block text-[13px] font-semibold leading-tight">Today</span>
            <span className="block text-[11px] font-medium text-muted-foreground tabular-nums">
              {todayOrdersCount} orders
            </span>
          </div>
        </Link>

        <div className="border-b border-border/80 px-5 py-3.5 md:border-r xl:border-b-0">
          <span className="block text-[12px] font-medium text-muted-foreground">Total orders</span>
          <strong className="mt-1 block text-[22px] font-bold leading-none tabular-nums text-foreground">
            {totalCount}
          </strong>
        </div>

        <div className="border-r border-b border-border/80 px-5 py-3.5 md:border-r-0 xl:border-r xl:border-b-0">
          <span className="block text-[12px] font-medium text-muted-foreground">Ordered items</span>
          <strong className="mt-1 block text-[22px] font-bold leading-none tabular-nums text-foreground">
            {totalOrderedItems}
          </strong>
        </div>

        <div className="border-b border-border/80 px-5 py-3.5 md:border-r md:border-b-0">
          <span className="block text-[12px] font-medium text-muted-foreground">Returns</span>
          <strong className="mt-1 block text-[22px] font-bold leading-none tabular-nums text-foreground">
            {returnsCount}
          </strong>
        </div>

        <div className="border-r border-border/80 px-5 py-3.5">
          <span className="block text-[12px] font-medium text-muted-foreground">Pending work</span>
          <strong className="mt-1 block text-[22px] font-bold leading-none tabular-nums text-foreground">
            {summary.pendingOrders}
          </strong>
        </div>

        <div className="px-5 py-3.5">
          <span className="block text-[12px] font-medium text-muted-foreground">Delivered orders</span>
          <strong className="mt-1 block text-[22px] font-bold leading-none tabular-nums text-foreground">
            {deliveredCount}
          </strong>
        </div>
      </div>

      {error ? <div className="form-alert error">{error}</div> : null}
      {success ? <div className="form-alert success">{success}</div> : null}

      {/* Clean Filter & Search Toolbar */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CommerceFilterPills
            ariaLabel="Order status pipeline"
            items={PIPELINE_FILTERS.map((item) => ({
              key: item.key,
              label: item.label,
              href: buildUrl({ status: item.key, page: 1 }),
              active: selectedStatus === item.key,
              count: item.key ? (countByStatus.get(item.key as CommerceOrderState) ?? 0) : totalCount,
              dotColor: item.dotColor,
            }))}
          />
          {isTodayOnly ? (
            <Link
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
              href={buildUrl({ range: "", page: 1 })}
            >
              Today only ×
            </Link>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden items-center gap-1.5 text-[12.5px] font-semibold text-muted-foreground sm:inline-flex">
            <SlidersHorizontal className="size-3.5" />
            Filter by
          </span>
          <div className="min-w-0 flex-1 [&_form]:mb-0! [&_form]:border-none! [&_form]:bg-transparent! [&_form]:p-0! [&_form]:shadow-none!">
            <ManagementSearch
              action={basePath}
              filterCount={3}
              hasActiveFilters={Boolean(selectedStatus || selectedPayment || selectedMethod || isTodayOnly)}
              placeholder="Search order code, product, SKU, customer, note or TrxID"
              query={q}
              resultLabel=""
            >
              {isTodayOnly ? <input name="range" type="hidden" value="today" /> : null}
              <select
                aria-label="Filter orders by payment status"
                className="management-filter-control h-9! rounded-lg! border-border! bg-card! text-[12.5px]!"
                defaultValue={selectedPayment}
                name="payment"
              >
                <option value="">Payment status</option>
                <option value="PAID">Success (Paid)</option>
                <option value="PENDING_VERIFICATION">Payment Pending</option>
                <option value="UNPAID">Unpaid</option>
                <option value="PARTIALLY_PAID">Partially paid</option>
                <option value="FAILED">Failed</option>
                <option value="REFUNDED">Refunded</option>
              </select>
              <select
                aria-label="Filter orders by fulfillment status"
                className="management-filter-control h-9! rounded-lg! border-border! bg-card! text-[12.5px]!"
                defaultValue={selectedStatus}
                name="status"
              >
                <option value="">Fulfillment status</option>
                <option value="PENDING">Unfulfilled (Pending)</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="PROCESSING">Processing</option>
                <option value="SHIPPED">Shipped</option>
                <option value="DELIVERED">Delivered</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="REFUNDED">Refunded</option>
              </select>
              <select
                aria-label="Filter orders by payment method"
                className="management-filter-control h-9! rounded-lg! border-border! bg-card! text-[12.5px]!"
                defaultValue={selectedMethod}
                name="method"
              >
                <option value="">Delivery / Payment</option>
                <option value="CASH_ON_DELIVERY">Cash on Delivery</option>
                <option value="ONLINE_GATEWAY">Online Gateway</option>
                <option value="MANUAL_BKASH">Manual bKash</option>
                <option value="MANUAL_NAGAD">Manual Nagad</option>
                <option value="MANUAL_ROCKET">Manual Rocket</option>
                <option value="MANUAL_BANK">Bank Transfer</option>
              </select>
            </ManagementSearch>
          </div>
        </div>
      </div>

      {/* Main Clean White Order Table Card */}
      <div className="overflow-hidden rounded-xl border border-border/90 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%)]">
        {orders.length === 0 ? (
          <div className="p-8">
            <EmptyState
              description="Try clearing a filter or searching with another order code, customer name, or product."
              icon="cart"
              title="No matching orders"
            />
          </div>
        ) : (
          <div className="overflow-x-auto [&_div[data-slot=table-container]]:rounded-none [&_div[data-slot=table-container]]:border-0">
            <Table className="min-w-[1060px]">
              <TableHeader className="bg-muted/30">
                <TableRow className="border-b border-border/80 hover:bg-transparent">
                  <TableHead className="h-11 pr-3 pl-4 text-[11.5px] font-semibold normal-case tracking-normal text-muted-foreground">
                    Order
                  </TableHead>
                  <TableHead className="h-11 px-3 text-[11.5px] font-semibold normal-case tracking-normal text-muted-foreground">
                    Date
                  </TableHead>
                  <TableHead className="h-11 px-3 text-[11.5px] font-semibold normal-case tracking-normal text-muted-foreground">
                    Customer
                  </TableHead>
                  <TableHead className="h-11 px-3 text-[11.5px] font-semibold normal-case tracking-normal text-muted-foreground">
                    Total
                  </TableHead>
                  <TableHead className="h-11 px-3 text-[11.5px] font-semibold normal-case tracking-normal text-muted-foreground">
                    Payment Status
                  </TableHead>
                  <TableHead className="h-11 px-3 text-[11.5px] font-semibold normal-case tracking-normal text-muted-foreground">
                    Fulfillment
                  </TableHead>
                  <TableHead className="h-11 px-3 text-[11.5px] font-semibold normal-case tracking-normal text-muted-foreground">
                    Items
                  </TableHead>
                  <TableHead className="h-11 px-3 text-[11.5px] font-semibold normal-case tracking-normal text-muted-foreground">
                    Delivery Method
                  </TableHead>
                  <TableHead className="h-11 pr-4 pl-3 text-right text-[11.5px] font-semibold normal-case tracking-normal text-muted-foreground">
                    Action
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => {
                  const transitions = availableOrderTransitions(
                    order.status as CommerceOrderState,
                  ).filter((next) => next !== "REFUNDED");
                  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
                  const loc = parseShippingLocation(order.shippingAddress);
                  const acc = paymentAccountByOrderId.get(order.id);
                  const pendingTx = acc?.transactions.find((t) => t.status === "PENDING") ?? null;
                  const refTx =
                    pendingTx ??
                    acc?.transactions.find((t) => Boolean(t.transactionReference)) ??
                    null;
                  const trxDisplay = refTx?.transactionReference ?? order.manualPaymentReference;
                  const payBadge = formatPaymentBadge(order.paymentStatus);
                  const fulfillBadge = formatFulfillmentBadge(order.status);
                  const deliveryLabel =
                    order.shippingMethod?.name ?? formatPaymentMethodLabel(order.paymentMethod);

                  return (
                    <OrderRowExpandable
                      actionsCell={
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Link
                            aria-label={`Invoice for ${order.code}`}
                            className="inline-flex size-7.5 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                            href={`/admin/commerce/orders/${order.id}/invoice`}
                            title="Open invoice"
                          >
                            <FileText className="size-3.5" />
                          </Link>
                          <Link
                            className="inline-flex h-7.5 items-center rounded-md border border-border bg-background px-2.5 text-[12px] font-semibold text-foreground transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-300"
                            href={`/admin/commerce/orders/${order.id}`}
                          >
                            Open
                          </Link>
                        </div>
                      }
                      customerCell={
                        <span className="block truncate text-[13px] font-medium text-foreground">
                          {order.customerName}
                        </span>
                      }
                      dateCell={formatOrderTimestamp(order.createdAt, startOfTodayDhaka)}
                      deliveryCell={
                        <span className="text-[12.5px] font-medium text-foreground/85">
                          {deliveryLabel}
                        </span>
                      }
                      expandedContent={(() => {
                        const initials = order.customerName
                          .trim()
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((part) => part[0]?.toUpperCase() ?? "")
                          .join("") || "C";
                        const txStatus = pendingTx ? "PENDING" : (refTx?.status ?? null);
                        const txBoxClass =
                          txStatus === "VERIFIED"
                            ? "border-emerald-200/80 bg-emerald-50/55 dark:border-emerald-900/60 dark:bg-emerald-950/30"
                            : txStatus === "PENDING"
                              ? "border-amber-200 bg-amber-50/75 dark:border-amber-900/60 dark:bg-amber-950/30"
                              : txStatus === "REJECTED"
                                ? "border-rose-200/80 bg-rose-50/55 dark:border-rose-900/60 dark:bg-rose-950/30"
                                : "border-border/80 bg-secondary/35";
                        const txStatusTextClass =
                          txStatus === "VERIFIED"
                            ? "text-emerald-700 dark:text-emerald-400"
                            : txStatus === "PENDING"
                              ? "text-amber-800 dark:text-amber-300"
                              : txStatus === "REJECTED"
                                ? "text-rose-700 dark:text-rose-400"
                                : "text-muted-foreground";

                        return (
                          <div className="grid grid-cols-1 items-stretch gap-4 p-4 sm:p-5 lg:grid-cols-12">
                            {/* Panel 1: Ordered Products & Totals */}
                            <div className="flex h-full flex-col overflow-hidden rounded-xl border border-border/80 bg-card shadow-2xs lg:col-span-5">
                              <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-muted/20 px-4 py-2.5">
                                <div className="flex items-center gap-2">
                                  <span className="inline-flex size-6 items-center justify-center rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                                    <Package className="size-3.5" />
                                  </span>
                                  <h3 className="text-[12.5px] font-bold text-foreground">
                                    Ordered products
                                  </h3>
                                </div>
                                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
                                  {totalQty} {totalQty === 1 ? "unit" : "units"}
                                </span>
                              </div>

                              <div className="flex-1 divide-y divide-border/60 px-4">
                                {order.items.map((item) => {
                                  const thumb = item.product?.images?.[0]?.url ?? null;
                                  return (
                                    <div className="flex items-center gap-3 py-3" key={item.id}>
                                      <div className="relative size-11 shrink-0 overflow-hidden rounded-xl border border-border/70 bg-secondary/40">
                                        {thumb ? (
                                          // eslint-disable-next-line @next/next/no-img-element
                                          <img
                                            alt={item.productName}
                                            className="h-full w-full object-cover"
                                            src={thumb}
                                          />
                                        ) : (
                                          <div className="flex h-full w-full items-center justify-center text-muted-foreground/55">
                                            <Package className="size-4.5" />
                                          </div>
                                        )}
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <Link
                                          className="block truncate text-[13px] font-semibold text-foreground transition hover:text-emerald-700 hover:underline dark:hover:text-emerald-300"
                                          href={`/admin/commerce/products/${item.productId}`}
                                        >
                                          {item.productName}
                                        </Link>
                                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                                          <span>{item.variantName}</span>
                                          <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-foreground/85">
                                            {item.sku}
                                          </code>
                                          <span className="tabular-nums">
                                            {formatMoney(item.unitPrice.toString())} × {item.quantity}
                                          </span>
                                        </div>
                                      </div>
                                      <strong className="shrink-0 text-[13px] font-bold tabular-nums text-foreground">
                                        {formatMoney(item.lineTotal.toString())}
                                      </strong>
                                    </div>
                                  );
                                })}
                              </div>

                              <dl className="mt-auto space-y-1.5 border-t border-border/70 bg-muted/20 px-4 py-3 text-[12px]">
                                <div className="flex items-center justify-between gap-3">
                                  <dt className="text-muted-foreground">Subtotal</dt>
                                  <dd className="font-medium tabular-nums text-foreground">
                                    {formatMoney(order.subtotal.toString())}
                                  </dd>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                  <dt className="text-muted-foreground">
                                    Shipping
                                    {order.shippingMethod?.name ? (
                                      <span className="ml-1 text-[11px] opacity-80">
                                        ({order.shippingMethod.name})
                                      </span>
                                    ) : null}
                                  </dt>
                                  <dd className="font-medium tabular-nums text-foreground">
                                    {formatMoney(order.shippingTotal.toString())}
                                  </dd>
                                </div>
                                {Number(order.discountTotal) > 0 ? (
                                  <div className="flex items-center justify-between gap-3 text-emerald-700 dark:text-emerald-400">
                                    <dt>
                                      Discount{order.coupon?.code ? ` (${order.coupon.code})` : ""}
                                    </dt>
                                    <dd className="font-semibold tabular-nums">
                                      -{formatMoney(order.discountTotal.toString())}
                                    </dd>
                                  </div>
                                ) : null}
                                <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-1.5 text-[13.5px]">
                                  <dt className="font-bold text-foreground">Grand total</dt>
                                  <dd className="font-bold tabular-nums text-emerald-800 dark:text-emerald-300">
                                    {formatMoney(order.grandTotal.toString())}
                                  </dd>
                                </div>
                              </dl>
                            </div>

                            {/* Panel 2: Customer, Delivery Location & Notes */}
                            <div className="flex h-full flex-col overflow-hidden rounded-xl border border-border/80 bg-card shadow-2xs lg:col-span-4">
                              <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-muted/20 px-4 py-2.5">
                                <div className="flex items-center gap-2">
                                  <span className="inline-flex size-6 items-center justify-center rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                                    <MapPin className="size-3.5" />
                                  </span>
                                  <h3 className="text-[12.5px] font-bold text-foreground">
                                    Delivery location
                                  </h3>
                                </div>
                                {loc.full ? (
                                  <CopyTextButton
                                    className="bg-card"
                                    label="Copy address"
                                    value={`${order.customerName}\n${order.customerPhone}\n${loc.full}`}
                                  />
                                ) : null}
                              </div>

                              <div className="flex flex-1 flex-col gap-3.5 p-4 text-[12.5px]">
                                {/* Customer Identity */}
                                <div className="flex items-center gap-3">
                                  <span
                                    aria-hidden="true"
                                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[12px] font-bold text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200"
                                  >
                                    {initials}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <strong className="block truncate text-[13.5px] font-bold text-foreground">
                                      {order.customerName}
                                    </strong>
                                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] text-muted-foreground">
                                      <span className="inline-flex items-center gap-1 tabular-nums text-foreground/85">
                                        <Phone className="size-3 text-emerald-700 dark:text-emerald-400" />
                                        {order.customerPhone}
                                      </span>
                                      {order.customerEmail ? (
                                        <span className="inline-flex items-center gap-1 truncate">
                                          <Mail className="size-3 opacity-70" />
                                          {order.customerEmail}
                                        </span>
                                      ) : null}
                                    </div>
                                  </div>
                                </div>

                                {/* Address Block */}
                                <div className="space-y-1.5 border-t border-border/70 pt-3">
                                  {loc.street || loc.region ? (
                                    <div className="leading-snug">
                                      {loc.street ? (
                                        <p className="font-semibold text-foreground">{loc.street}</p>
                                      ) : null}
                                      {loc.region ? (
                                        <p className="mt-0.5 text-[12px] text-muted-foreground">
                                          {loc.region}
                                        </p>
                                      ) : null}
                                    </div>
                                  ) : (
                                    <p className="text-muted-foreground">No delivery address saved</p>
                                  )}

                                  <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                                    {order.shippingMethod?.name ? (
                                      <span className="rounded-md bg-secondary px-2 py-0.5 font-semibold text-foreground">
                                        {order.shippingMethod.name}
                                      </span>
                                    ) : null}
                                    {order.courierName || order.trackingNumber ? (
                                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                        <Truck className="size-3 text-sky-600 dark:text-sky-400" />
                                        <strong className="font-semibold text-foreground">
                                          {order.courierName || "Courier"}
                                        </strong>
                                        {order.trackingNumber ? (
                                          <>
                                            <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10.5px] text-foreground">
                                              {order.trackingNumber}
                                            </code>
                                            <CopyTextButton
                                              className="px-1 py-0"
                                              title="Copy tracking number"
                                              value={order.trackingNumber}
                                            />
                                          </>
                                        ) : null}
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                                        <Truck className="size-3 opacity-60" />
                                        Not dispatched yet
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Notes Section anchored to bottom */}
                                <div className="mt-auto space-y-2 border-t border-border/70 pt-3">
                                  {order.customerNote ? (
                                    <div className="flex items-start gap-2 rounded-r-lg border-l-2 border-amber-400 bg-amber-50/80 px-3 py-2 text-[12px] text-amber-950 dark:bg-amber-950/35 dark:text-amber-200">
                                      <MessageSquareText className="mt-0.5 size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                                      <div>
                                        <strong className="font-semibold">Customer note: </strong>
                                        <span>{order.customerNote}</span>
                                      </div>
                                    </div>
                                  ) : null}
                                  {order.adminNote ? (
                                    <div className="flex items-start gap-2 rounded-r-lg border-l-2 border-sky-400 bg-sky-50/80 px-3 py-2 text-[12px] text-sky-950 dark:bg-sky-950/35 dark:text-sky-200">
                                      <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                                      <div>
                                        <strong className="font-semibold">Staff note: </strong>
                                        <span>{order.adminNote}</span>
                                      </div>
                                    </div>
                                  ) : null}
                                  {!order.customerNote && !order.adminNote ? (
                                    <p className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
                                      <MessageSquareText className="size-3.5 opacity-55" />
                                      No delivery instructions or notes
                                    </p>
                                  ) : null}
                                </div>
                              </div>
                            </div>

                            {/* Panel 3: Payment Verification & Quick Actions */}
                            <div className="flex h-full flex-col overflow-hidden rounded-xl border border-border/80 bg-card shadow-2xs lg:col-span-3">
                              <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-muted/20 px-4 py-2.5">
                                <div className="flex items-center gap-2">
                                  <span className="inline-flex size-6 items-center justify-center rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                                    <CreditCard className="size-3.5" />
                                  </span>
                                  <h3 className="text-[12.5px] font-bold text-foreground">
                                    Payment &amp; status
                                  </h3>
                                </div>
                                <span
                                  className={cn(
                                    "rounded-md border px-2 py-0.5 text-[10.5px] font-semibold",
                                    payBadge.cls,
                                  )}
                                >
                                  {payBadge.label}
                                </span>
                              </div>

                              <div className="flex-1 space-y-3 p-4 text-[12px]">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-muted-foreground">Method</span>
                                  <strong className="font-semibold text-foreground">
                                    {formatPaymentMethodLabel(order.paymentMethod)}
                                  </strong>
                                </div>

                                {trxDisplay || refTx?.note ? (
                                  <div className={cn("space-y-2 rounded-xl border p-3", txBoxClass)}>
                                    <div className="flex items-center justify-between gap-2">
                                      {refTx?.method ? (
                                        <span
                                          className={cn(
                                            "rounded border px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide",
                                            orderMethodPillClass(refTx.method),
                                          )}
                                        >
                                          {paymentStatusLabel(refTx.method)}
                                        </span>
                                      ) : (
                                        <span className="text-[10px] font-bold uppercase text-muted-foreground">
                                          Manual
                                        </span>
                                      )}
                                      <span
                                        className={cn(
                                          "text-[10px] font-bold uppercase tracking-wide",
                                          txStatusTextClass,
                                        )}
                                      >
                                        {pendingTx ? "Needs review" : (refTx?.status ?? "")}
                                      </span>
                                    </div>

                                    {trxDisplay ? (
                                      <div className="flex items-center justify-between gap-1.5">
                                        <code className="min-w-0 break-all font-mono text-[11.5px] font-bold text-foreground">
                                          {trxDisplay}
                                        </code>
                                        <CopyTrxButton
                                          className="shrink-0 bg-card px-1.5 py-0.5 text-[10px]"
                                          value={trxDisplay}
                                        />
                                      </div>
                                    ) : null}

                                    {refTx?.note ? (
                                      <p className="text-[11px] leading-snug text-muted-foreground">
                                        {refTx.note}
                                      </p>
                                    ) : null}

                                    {pendingTx && canVerifyFinance ? (
                                      <form
                                        action={`/api/admin/finance/transactions/${pendingTx.id}/review`}
                                        className="flex items-center gap-1.5 pt-0.5"
                                        method="post"
                                      >
                                        <input name="returnTo" type="hidden" value={currentListPath} />
                                        <button
                                          className="inline-flex h-7 flex-1 cursor-pointer items-center justify-center rounded-md bg-emerald-700 px-2 text-[11px] font-semibold !text-white hover:bg-emerald-800"
                                          name="status"
                                          style={{ backgroundColor: "#047857", color: "#ffffff" }}
                                          type="submit"
                                          value="VERIFIED"
                                        >
                                          Verify
                                        </button>
                                        <button
                                          className="inline-flex h-7 cursor-pointer items-center justify-center rounded-md border border-rose-200 bg-card px-2.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                                          name="status"
                                          type="submit"
                                          value="REJECTED"
                                        >
                                          Reject
                                        </button>
                                      </form>
                                    ) : null}
                                  </div>
                                ) : (
                                  <p className="rounded-lg border border-dashed border-border/80 bg-muted/15 px-3 py-2.5 text-[11.5px] text-muted-foreground">
                                    No transaction reference recorded yet.
                                  </p>
                                )}
                              </div>

                              <div className="mt-auto space-y-2 border-t border-border/70 bg-muted/20 p-3.5">
                                {canUpdateStatus && transitions.length > 0 ? (
                                  <form
                                    action={`/api/admin/commerce/orders/${order.id}/status`}
                                    className="flex items-center gap-1.5"
                                    method="post"
                                  >
                                    <input name="returnTo" type="hidden" value={currentListPath} />
                                    <select
                                      aria-label={`Change status for ${order.code}`}
                                      className="h-8.5 min-w-0 flex-1 rounded-lg border border-input bg-card px-2 text-[12px] text-foreground"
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
                                      className="h-8.5 shrink-0 cursor-pointer rounded-lg bg-emerald-800 px-3 text-[12px] font-semibold text-white! transition hover:bg-emerald-900"
                                      style={{ color: "#ffffff" }}
                                      type="submit"
                                    >
                                      Update
                                    </button>
                                  </form>
                                ) : null}

                                <div className="grid grid-cols-2 gap-1.5">
                                  <Link
                                    className="inline-flex h-8.5 items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 text-[12px] font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                    href={`/admin/commerce/orders/${order.id}`}
                                  >
                                    Full Details
                                    <ExternalLink className="size-3" />
                                  </Link>
                                  <Link
                                    className="inline-flex h-8.5 items-center justify-center gap-1 rounded-lg border border-border bg-card text-[12px] font-semibold text-foreground transition hover:bg-secondary"
                                    href={`/admin/commerce/orders/${order.id}/invoice`}
                                  >
                                    <FileText className="size-3.5 text-muted-foreground" />
                                    Invoice
                                  </Link>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                      fulfillmentCell={
                        <span
                          className={cn(
                            "inline-flex items-center rounded-md border px-2.5 py-0.5 text-[11.5px] font-semibold",
                            fulfillBadge.cls,
                          )}
                        >
                          {fulfillBadge.label}
                        </span>
                      }
                      hasNote={Boolean(order.customerNote || order.adminNote)}
                      hasPendingReview={Boolean(pendingTx)}
                      itemsLabel={`${totalQty} ${totalQty === 1 ? "item" : "items"}`}
                      key={order.id}
                      orderCode={order.code}
                      orderHref={`/admin/commerce/orders/${order.id}`}
                      paymentCell={
                        <span
                          className={cn(
                            "inline-flex items-center rounded-md border px-2.5 py-0.5 text-[11.5px] font-semibold",
                            payBadge.cls,
                          )}
                        >
                          {payBadge.label}
                        </span>
                      }
                      totalCell={
                        <strong className="text-[13px] font-semibold tabular-nums text-foreground">
                          {formatMoney(order.grandTotal.toString())}
                        </strong>
                      }
                    />
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Mockup-Style Pagination Footer */}
      {pagination.totalItems > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[12.5px] text-muted-foreground tabular-nums">
            Showing <strong className="font-semibold text-foreground">{pagination.startItem}</strong>{" "}
            to <strong className="font-semibold text-foreground">{pagination.endItem}</strong> of{" "}
            <strong className="font-semibold text-foreground">{pagination.totalItems}</strong>{" "}
            entries
          </p>

          <nav aria-label="Order pagination" className="flex items-center gap-1.5">
            {pagination.hasPreviousPage ? (
              <Link
                className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-border bg-card px-3 text-[12.5px] font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
                href={buildUrl({ page: pagination.page - 1 })}
              >
                <ChevronLeft className="size-3.5" />
                Previous
              </Link>
            ) : (
              <span className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-border/60 bg-card/50 px-3 text-[12.5px] font-semibold text-muted-foreground/60">
                <ChevronLeft className="size-3.5" />
                Previous
              </span>
            )}

            <div className="hidden items-center gap-1 sm:flex">
              {pageWindow.map((entry, idx) =>
                entry === "ellipsis" ? (
                  <span
                    className="px-1.5 text-[12.5px] text-muted-foreground"
                    key={`ellipsis-${idx}`}
                  >
                    …
                  </span>
                ) : entry === pagination.page ? (
                  <span
                    aria-current="page"
                    className="inline-flex size-8.5 items-center justify-center rounded-lg bg-emerald-700 text-[12.5px] font-bold text-white shadow-2xs"
                    key={entry}
                  >
                    {entry}
                  </span>
                ) : (
                  <Link
                    className="inline-flex size-8.5 items-center justify-center rounded-lg border border-transparent text-[12.5px] font-semibold text-foreground transition hover:border-border hover:bg-card"
                    href={buildUrl({ page: entry })}
                    key={entry}
                  >
                    {entry}
                  </Link>
                ),
              )}
            </div>

            {pagination.hasNextPage ? (
              <Link
                className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-border bg-card px-3 text-[12.5px] font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
                href={buildUrl({ page: pagination.page + 1 })}
              >
                Next
                <ChevronRight className="size-3.5" />
              </Link>
            ) : (
              <span className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-border/60 bg-card/50 px-3 text-[12.5px] font-semibold text-muted-foreground/60">
                Next
                <ChevronRight className="size-3.5" />
              </span>
            )}
          </nav>
        </div>
      ) : null}
    </div>
  );
}
