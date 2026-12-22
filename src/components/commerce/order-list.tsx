/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import {
  ArrowRight,
  CreditCard,
  ExternalLink,
  FileText,
  MapPin,
  Package,
  Truck,
} from "lucide-react";
import { MemberStatStrip } from "@/components/dashboard/member-ui";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  ButtonLink,
  EmptyState,
  PageHeader,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { formatMoney } from "@/lib/commerce/money";
import { listCustomerOrders } from "@/lib/commerce/queries";
import { orderStatusLabel, type CommerceOrderState } from "@/lib/commerce/status";
import { computeOrderTrackingProgress } from "@/lib/commerce/tracking";
import { cn } from "@/lib/utils";

const dateTimeFormatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function orderTone(status: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "DELIVERED") return "success";
  if (["CANCELLED", "REFUNDED"].includes(status)) return "danger";
  if (["PENDING", "CONFIRMED"].includes(status)) return "warning";
  return "info";
}

function paymentTone(status: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "PAID") return "success";
  if (status === "FAILED") return "danger";
  if (status === "REFUNDED") return "info";
  if (status === "PARTIALLY_PAID" || status === "UNPAID" || status === "PENDING_VERIFICATION") {
    return "warning";
  }
  return "neutral";
}

function formatPaymentLabel(status: string): string {
  return status
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function extractLocation(value: unknown): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const raw of [record.city, record.district]) {
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(trimmed);
  }
  if (parts.length === 0 && typeof record.area === "string" && record.area.trim()) {
    return record.area.trim();
  }
  return parts.length > 0 ? parts.join(", ") : null;
}

export async function CustomerOrderList({
  userId,
  mode,
  error,
  success,
}: {
  userId: string;
  mode: "all" | "active" | "history";
  error?: string;
  success?: string;
}) {
  const orders = await listCustomerOrders(userId, mode);
  const inProgressCount = orders.filter((item) =>
    ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED"].includes(item.status),
  ).length;
  const deliveredCount = orders.filter((item) => item.status === "DELIVERED").length;
  const totalSpend = orders
    .filter((item) => item.paymentStatus === "PAID" && item.status !== "CANCELLED")
    .reduce((sum, item) => sum + Number(item.grandTotal), 0);

  return (
    <div className="dashboard-page member-page-stack space-y-6">
      <PageHeader
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              href="/track-order"
            >
              <Truck className="size-4 text-teal-700" />
              Track by code
            </Link>
            <Link
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white! shadow-xs transition hover:bg-teal-800"
              href="/shop"
              style={{ color: "#ffffff" }}
            >
              Shop now
              <ArrowRight className="size-4" />
            </Link>
          </div>
        }
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Shopping" },
          { label: mode === "all" ? "Orders" : mode === "active" ? "Active orders" : "Order history" },
        ]}
        description="Track your ordered products, delivery progress, payment status, and invoices in one place."
        eyebrow="Shopping"
        title={mode === "all" ? "My orders" : mode === "active" ? "Active orders" : "Order history"}
      />

      <MemberStatStrip
        ariaLabel="Orders summary"
        items={[
          {
            label: "Orders in view",
            value: String(orders.length),
            helper: mode === "all" ? "All placed orders" : `${mode} orders`,
            icon: "package",
            tone: "commerce",
          },
          {
            label: "In progress",
            value: String(inProgressCount),
            helper: "Pending to shipped",
            icon: "activity",
            tone: inProgressCount > 0 ? "warning" : "neutral",
          },
          {
            label: "Delivered",
            value: String(deliveredCount),
            helper: "Completed deliveries",
            icon: "check",
            tone: "success",
          },
          {
            label: "Total spent",
            value: formatMoney(totalSpend),
            helper: "Paid orders in view",
            icon: "cart",
            tone: "neutral",
          },
        ]}
      />

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      ) : null}
      {success ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {success}
        </div>
      ) : null}

      {orders.length === 0 ? (
        <Card className="border-slate-200/90 p-8 shadow-xs">
          <EmptyState
            action={<ButtonLink href="/shop">Open shop</ButtonLink>}
            description="Your matching orders and product delivery updates will appear here."
            icon="package"
            title="No orders here"
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const detailHref = `/dashboard/shopping/orders/detail?code=${encodeURIComponent(order.code)}`;
            const invoiceHref = `/dashboard/shopping/orders/invoice?code=${encodeURIComponent(order.code)}`;
            const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);
            const visibleItems = order.items.slice(0, 3);
            const remainingCount = Math.max(0, order.items.length - visibleItems.length);
            const primarySlug = order.items[0]?.product?.slug ?? null;
            const deliveryLocation = extractLocation(order.shippingAddress);
            const trackingProgress = computeOrderTrackingProgress(order.status as CommerceOrderState);

            return (
              <Card
                className="overflow-hidden border-slate-200/90 bg-white shadow-xs transition hover:border-slate-300 hover:shadow-sm"
                key={order.id}
              >
                {/* Band 1: Order Header Bar */}
                <div className="flex flex-col gap-3 border-b border-slate-200/80 bg-slate-50/80 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        className="font-mono text-sm font-bold tracking-tight text-slate-900 transition hover:text-teal-700"
                        href={detailHref}
                      >
                        {order.code}
                      </Link>
                      <span className="text-xs text-slate-300">•</span>
                      <span className="text-xs font-medium text-slate-600">
                        {dateTimeFormatter.format(order.createdAt)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Package className="size-3.5 text-slate-400" />
                        {totalUnits} unit{totalUnits === 1 ? "" : "s"} ({order.items.length} item
                        {order.items.length === 1 ? "" : "s"})
                      </span>
                      {order.shippingMethod?.name ? (
                        <span className="inline-flex items-center gap-1">
                          <Truck className="size-3.5 text-slate-400" />
                          {order.shippingMethod.name}
                          {order.shippingMethod.estimatedDays
                            ? ` (${order.shippingMethod.estimatedDays})`
                            : ""}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <StatusBadge tone={orderTone(order.status)}>
                      {orderStatusLabel(order.status)}
                    </StatusBadge>
                    <StatusBadge tone={paymentTone(order.paymentStatus)}>
                      {formatPaymentLabel(order.paymentStatus)}
                    </StatusBadge>
                    <span className="ml-1 text-base font-bold tabular-nums text-slate-900">
                      {formatMoney(order.grandTotal.toString(), order.currency)}
                    </span>
                    {order.paymentStatus !== "PAID" && order.status !== "CANCELLED" ? (
                      <Link
                        className="ml-1 inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-semibold !text-white transition hover:bg-emerald-800"
                        href="/dashboard/payments"
                        style={{ color: "#ffffff" }}
                      >
                        <CreditCard className="size-3.5" />
                        Pay now
                      </Link>
                    ) : null}
                  </div>
                </div>

                {/* Band 2: Product Items Preview */}
                <div className="divide-y divide-slate-100 px-5">
                  {visibleItems.map((item) => {
                    const image = item.product?.images[0] ?? null;
                    const categoryName = item.product?.category?.name ?? null;
                    const brandName = item.product?.brand?.name ?? null;
                    const kicker = [categoryName, brandName].filter(Boolean).join(" · ");

                    return (
                      <div
                        className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                        key={item.id}
                      >
                        <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
                          <Link
                            aria-label={`View ${item.productName}`}
                            className="group relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 sm:size-[72px]"
                            href={detailHref}
                          >
                            {image ? (
                              <img
                                alt={image.altText ?? item.productName}
                                className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                                decoding="async"
                                loading="eager"
                                src={image.url}
                              />
                            ) : (
                              <Package className="size-6 text-slate-400" />
                            )}
                          </Link>

                          <div className="min-w-0 space-y-1">
                            {kicker ? (
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                {kicker}
                              </p>
                            ) : null}
                            <Link
                              className="block truncate text-sm font-semibold text-slate-900 transition hover:text-teal-700"
                              href={detailHref}
                            >
                              {item.productName}
                            </Link>
                            {item.product?.shortDescription ? (
                              <p className="line-clamp-1 text-xs text-slate-500">
                                {item.product.shortDescription}
                              </p>
                            ) : null}
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              {item.variantName ? (
                                <Badge
                                  className="border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-700"
                                  variant="outline"
                                >
                                  {item.variantName}
                                </Badge>
                              ) : null}
                              <Badge
                                className="border-slate-200 bg-slate-50 font-mono text-[11px] font-medium text-slate-600"
                                variant="outline"
                              >
                                SKU: {item.sku}
                              </Badge>
                              <span className="text-xs text-slate-500 tabular-nums">
                                {item.quantity} × {formatMoney(item.unitPrice.toString(), order.currency)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pl-[78px] sm:flex-col sm:items-end sm:justify-center sm:pl-0">
                          <span className="text-xs text-slate-400 sm:hidden">Line total</span>
                          <span className="text-sm font-semibold tabular-nums text-slate-900">
                            {formatMoney(item.lineTotal.toString(), order.currency)}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  {remainingCount > 0 ? (
                    <div className="py-2.5 text-center">
                      <Link
                        className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                        href={detailHref}
                      >
                        +{remainingCount} more item{remainingCount === 1 ? "" : "s"} in this order
                      </Link>
                    </div>
                  ) : null}
                </div>

                {/* Band 3: Delivery Progress Strip */}
                {!trackingProgress.isTerminalNegative ? (
                  <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                        <Truck className="size-3.5 text-teal-700" />
                        <span>
                          Step {trackingProgress.currentIndex + 1} of {trackingProgress.steps.length}:{" "}
                          {orderStatusLabel(order.status)}
                        </span>
                      </span>
                      {order.courierName || order.trackingNumber ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 font-medium text-teal-800">
                          {order.courierName ? <span>{order.courierName}</span> : null}
                          {order.courierName && order.trackingNumber ? <span>·</span> : null}
                          {order.trackingNumber ? (
                            <span className="font-mono font-semibold">#{order.trackingNumber}</span>
                          ) : null}
                        </span>
                      ) : (
                        <span className="text-slate-500">Courier assignment pending</span>
                      )}
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className="h-full rounded-full bg-teal-600 transition-all"
                        style={{ width: `${trackingProgress.percent}%` }}
                      />
                    </div>
                  </div>
                ) : null}

                {/* Band 4: Footer Bar */}
                <div className="flex flex-col gap-3 border-t border-slate-100 bg-white px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <CreditCard className="size-3.5 text-slate-400" />
                      {formatPaymentLabel(order.paymentMethod)}
                    </span>
                    {deliveryLocation ? (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="size-3.5 text-slate-400" />
                        {deliveryLocation}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <Link
                      className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
                      href={`${detailHref}#tracking`}
                    >
                      <Truck className="size-3.5 text-teal-700" />
                      Track order
                    </Link>
                    {primarySlug ? (
                      <Link
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                        href={`/shop/${primarySlug}`}
                      >
                        View product
                        <ExternalLink className="size-3.5 text-slate-400" />
                      </Link>
                    ) : null}
                    <Link
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                      href={invoiceHref}
                    >
                      <FileText className="size-3.5 text-slate-400" />
                      Invoice
                    </Link>
                    <Link
                      className={cn(
                        order.paymentStatus !== "PAID" && order.status !== "CANCELLED"
                          ? "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                          : "inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white! shadow-xs transition hover:bg-teal-800",
                      )}
                      href={detailHref}
                      style={
                        order.paymentStatus !== "PAID" && order.status !== "CANCELLED"
                          ? undefined
                          : { color: "#ffffff" }
                      }
                    >
                      View details
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
