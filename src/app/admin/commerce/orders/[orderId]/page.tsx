import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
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
  Tag,
  Truck,
  Wallet,
} from "lucide-react";
import { CommercePageHero } from "@/components/commerce/commerce-ui";
import { CopyTextButton } from "@/components/commerce/copy-text-button";
import { ManualPaymentReviewCard } from "@/components/finance/manual-payment-review-card";
import { WhatsAppQuickButton } from "@/components/messaging/whatsapp-quick-button";
import { StatusBadge } from "@/components/ui/panel-ui";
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
import {
  COMMON_COURIERS,
  computeOrderTrackingProgress,
  formatDateInputValue,
} from "@/lib/commerce/tracking";
import { db } from "@/lib/db";
import { canFinanceDomainAction, paymentWorkspacePath } from "@/lib/finance/department-access";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type AddressRecord = Record<string, unknown>;

const ORDER_STEPS = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"] as const;

const INPUT_CLASS =
  "h-10 w-full rounded-xl border border-input bg-background px-3.5 text-[13px] font-medium text-foreground shadow-2xs transition placeholder:font-normal placeholder:text-muted-foreground/70 focus:border-emerald-600 focus:outline-none focus:ring-3 focus:ring-emerald-600/15";

const SELECT_CLASS =
  "h-10 w-full appearance-none rounded-xl border border-input bg-background py-0 pr-9 pl-3.5 text-[13px] font-medium text-foreground shadow-2xs transition focus:border-emerald-600 focus:outline-none focus:ring-3 focus:ring-emerald-600/15";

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

function formatFulfillmentBadge(status: CommerceOrderState): { label: string; cls: string } {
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
        items: {
          include: {
            product: {
              select: {
                id: true,
                slug: true,
                images: { where: { isPrimary: true }, take: 1, select: { url: true } },
              },
            },
          },
        },
        shippingMethod: { select: { name: true, estimatedDays: true } },
        coupon: { select: { code: true } },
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
  const progress = computeOrderTrackingProgress(orderState);
  const orderTransitions = availableOrderTransitions(orderState).filter((status) => status !== "REFUNDED");
  const canEditTracking =
    canUpdateStatus && orderState !== "CANCELLED" && orderState !== "REFUNDED";
  const estimatedDeliveryValue = formatDateInputValue(order.estimatedDeliveryAt);
  const netPaid = paymentAccount
    ? Math.max(0, Number(paymentAccount.paidAmount) - Number(paymentAccount.refundedAmount))
    : null;

  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const initials =
    order.customerName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "C";

  const fulfillBadge = formatFulfillmentBadge(orderState);
  const payBadge = formatPaymentBadge(order.paymentStatus);

  const shippingAddress = addressRecord(order.shippingAddress);
  const splitAddrTokens = (raw: string | null) =>
    raw
      ? raw
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : [];
  const streetSeen = new Set<string>();
  const streetTokens: string[] = [];
  for (const part of [
    addressText(shippingAddress, "addressLine1"),
    addressText(shippingAddress, "addressLine2"),
  ]) {
    for (const token of splitAddrTokens(part)) {
      const key = token.toLowerCase();
      if (!streetSeen.has(key)) {
        streetSeen.add(key);
        streetTokens.push(token);
      }
    }
  }
  const streetAddress = streetTokens.join(", ");
  const streetLower = streetAddress.toLowerCase();

  const dedupedRegion = (keys: string[]) => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const key of keys) {
      for (const token of splitAddrTokens(addressText(shippingAddress, key))) {
        const lower = token.toLowerCase();
        if (streetSeen.has(lower) || seen.has(lower)) continue;
        if (streetLower && streetLower.includes(lower)) continue;
        seen.add(lower);
        out.push(token);
      }
    }
    return out.join(", ");
  };

  // Deduplicate Area when it repeats Address verbatim
  const rawArea = addressText(shippingAddress, "area");
  const distinctArea =
    rawArea && rawArea.toLowerCase() !== streetLower ? rawArea : null;

  const deliveryRows = [
    { label: "Address", value: streetAddress || null },
    { label: "Area", value: distinctArea },
    { label: "Upazila", value: addressText(shippingAddress, "upazila") },
    { label: "City", value: addressText(shippingAddress, "city") },
    { label: "District", value: addressText(shippingAddress, "district") },
    { label: "Postal code", value: addressText(shippingAddress, "postalCode") },
    { label: "Country", value: addressText(shippingAddress, "country") },
    {
      label: "Method",
      value: order.shippingMethod
        ? `${order.shippingMethod.name}${order.shippingMethod.estimatedDays ? ` (${order.shippingMethod.estimatedDays})` : ""}`
        : null,
    },
  ].filter((row): row is { label: string; value: string } => Boolean(row.value));

  const fullCopyAddress = [
    order.customerName,
    order.customerPhone,
    streetAddress,
    dedupedRegion(["area", "upazila", "city", "district", "postalCode", "country"]),
  ]
    .filter(Boolean)
    .join("\n");

  const shortLocation =
    dedupedRegion(["city", "district", "postalCode"]) ||
    addressText(shippingAddress, "city") ||
    addressText(shippingAddress, "district") ||
    "Not specified";

  const stepTimestamp: Record<string, Date | null> = {
    PENDING: order.createdAt,
    CONFIRMED: order.confirmedAt,
    PROCESSING: null,
    SHIPPED: order.shippedAt,
    DELIVERED: order.deliveredAt,
  };

  const hasDiscount = Number(order.discountTotal) > 0;
  const hasTax = Number(order.taxTotal) > 0;

  return (
    <div className="admin-page commerce-order-detail-page space-y-5 pb-14">
      <datalist id="holy-life-couriers">
        {COMMON_COURIERS.map((courier) => (
          <option key={courier} value={courier} />
        ))}
      </datalist>

      {/* Unified Executive Order Masthead */}
      <CommercePageHero className="overflow-hidden p-0! sm:p-0!">
        <div className="space-y-4 p-5 sm:p-6">
          {/* Breadcrumbs + Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-1.5 text-[12px] font-medium text-muted-foreground"
            >
              <Link className="transition hover:text-foreground" href="/admin">
                Admin
              </Link>
              <ChevronRight className="size-3.5 opacity-60" />
              <Link className="transition hover:text-foreground" href="/admin/commerce/orders">
                Orders
              </Link>
              <ChevronRight className="size-3.5 opacity-60" />
              <span className="font-mono font-semibold text-foreground">{order.code}</span>
            </nav>

            <div className="invoice-inline-actions flex flex-wrap items-center gap-2">
              <WhatsAppQuickButton
                contextId={order.id}
                contextType="ORDER"
                returnTo={`/admin/commerce/orders/${order.id}`}
              />
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
                href={`/track-order?code=${encodeURIComponent(order.code)}`}
              >
                <Truck className="size-3.5 text-emerald-700 dark:text-emerald-400" />
                Track view
              </Link>
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
                href="/admin/commerce/orders"
              >
                <ArrowLeft className="size-3.5" />
                Orders
              </Link>
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white! shadow-xs transition hover:bg-emerald-800"
                href={`/admin/commerce/orders/${order.id}/invoice`}
                style={{ color: "#ffffff" }}
              >
                <FileText className="size-3.5" />
                Invoice
              </Link>
            </div>
          </div>

          {/* Identity Row */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-mono text-[22px] font-bold leading-none tracking-tight text-foreground sm:text-[26px]">
                  #{order.code}
                </h1>
                <CopyTextButton className="bg-card" label="Copy ID" value={order.code} />
                <span
                  className={cn(
                    "inline-flex items-center rounded-md border px-2.5 py-0.5 text-[11.5px] font-semibold",
                    fulfillBadge.cls,
                  )}
                >
                  {fulfillBadge.label}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center rounded-md border px-2.5 py-0.5 text-[11.5px] font-semibold",
                    payBadge.cls,
                  )}
                >
                  {payBadge.label}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-0.5 text-[11.5px] font-medium text-muted-foreground">
                  <CreditCard className="size-3 text-emerald-700 dark:text-emerald-400" />
                  {formatPaymentMethodLabel(order.paymentMethod)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[12.5px] text-muted-foreground">
                <span className="inline-flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="inline-flex size-6 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200"
                  >
                    {initials}
                  </span>
                  <strong className="font-semibold text-foreground">{order.customerName}</strong>
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums text-foreground/85">
                  <Phone className="size-3.5 text-emerald-700 dark:text-emerald-400" />
                  {order.customerPhone}
                </span>
                {order.customerEmail ? (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="size-3.5 opacity-70" />
                    {order.customerEmail}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1">
                  <Calendar className="size-3.5 opacity-70" />
                  {order.createdAt.toLocaleString("en-BD", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Dhaka",
                  })}
                </span>
              </div>
            </div>
          </div>

          {/* Crisp Connected 5-Step Fulfillment Stepper */}
          {!progress.isTerminalNegative ? (
            <div className="rounded-xl border border-border/80 bg-card/95 px-4 py-3.5 shadow-2xs sm:px-6">
              <ol className="grid grid-cols-5">
                {ORDER_STEPS.map((step, index) => {
                  const done = index < progress.currentIndex || progress.isDelivered;
                  const current = index === progress.currentIndex && !progress.isDelivered;
                  const ts = stepTimestamp[step];
                  return (
                    <li className="relative flex flex-col items-center text-center" key={step}>
                      {/* Left rail */}
                      {index > 0 ? (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute top-3.5 right-1/2 left-0 h-0.5 -translate-y-1/2",
                            index <= progress.currentIndex || progress.isDelivered
                              ? "bg-emerald-600"
                              : "bg-border",
                          )}
                        />
                      ) : null}
                      {/* Right rail */}
                      {index < ORDER_STEPS.length - 1 ? (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute top-3.5 right-0 left-1/2 h-0.5 -translate-y-1/2",
                            index < progress.currentIndex || progress.isDelivered
                              ? "bg-emerald-600"
                              : "bg-border",
                          )}
                        />
                      ) : null}

                      <span
                        className={cn(
                          "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition",
                          done
                            ? "bg-emerald-600 text-white shadow-2xs"
                            : current
                              ? "border-2 border-emerald-600 bg-card text-emerald-800 ring-4 ring-emerald-500/15 dark:text-emerald-300"
                              : "border border-border bg-muted text-muted-foreground",
                        )}
                      >
                        {done ? <Check className="size-3.5 stroke-[3]" /> : index + 1}
                      </span>

                      <span
                        className={cn(
                          "mt-2 text-[10.5px] font-semibold leading-tight sm:text-[12px]",
                          done || current ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {orderStatusLabel(step)}
                      </span>
                      {ts && (done || current) ? (
                        <span className="mt-0.5 hidden text-[10.5px] text-muted-foreground tabular-nums sm:block">
                          {ts.toLocaleDateString("en-GB", {
                            day: "2-digit",
                            month: "short",
                            timeZone: "Asia/Dhaka",
                          })}
                        </span>
                      ) : (
                        <span className="mt-0.5 hidden text-[10.5px] text-transparent sm:block">
                          —
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-[13px] font-semibold text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
              <AlertCircle className="size-4 shrink-0" />
              <span>{terminalOrderCopy(orderState)}</span>
            </div>
          )}
        </div>

        {/* Integrated 4-Column Metric Strip */}
        <div className="grid grid-cols-2 divide-x divide-y divide-border/75 border-t border-border/75 bg-card/85 lg:grid-cols-4 lg:divide-y-0">
          <div className="flex items-center gap-3 px-5 py-3.5">
            <span className="inline-flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-emerald-100/80 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Wallet className="size-4" />
            </span>
            <div className="min-w-0">
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                Grand Total
              </span>
              <strong className="block truncate whitespace-nowrap text-[16px] font-bold leading-snug tabular-nums text-foreground">
                {formatMoney(order.grandTotal.toString())}
              </strong>
            </div>
          </div>

          <div className="flex items-center gap-3 px-5 py-3.5">
            <span className="inline-flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-emerald-700 dark:text-emerald-400">
              <Package className="size-4" />
            </span>
            <div className="min-w-0">
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                Items
              </span>
              <strong className="block truncate text-[15px] font-bold leading-snug tabular-nums text-foreground">
                {totalUnits} {totalUnits === 1 ? "unit" : "units"}
                <span className="ml-1.5 text-[12px] font-medium text-muted-foreground">
                  ({order.items.length} SKU{order.items.length === 1 ? "" : "s"})
                </span>
              </strong>
            </div>
          </div>

          <div className="flex items-center gap-3 px-5 py-3.5">
            <span className="inline-flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-emerald-700 dark:text-emerald-400">
              <MapPin className="size-4" />
            </span>
            <div className="min-w-0">
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                Delivery Location
              </span>
              <strong className="block truncate text-[14.5px] font-bold leading-snug text-foreground">
                {shortLocation}
              </strong>
            </div>
          </div>

          <div className="flex items-center gap-3 px-5 py-3.5">
            <span className="inline-flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-emerald-700 dark:text-emerald-400">
              <Truck className="size-4" />
            </span>
            <div className="min-w-0">
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                Courier / Tracking
              </span>
              <strong className="block truncate text-[14px] font-bold leading-snug text-foreground">
                {order.courierName || "Not assigned"}
                {order.trackingNumber ? (
                  <code className="ml-1.5 rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-medium">
                    {order.trackingNumber}
                  </code>
                ) : null}
              </strong>
            </div>
          </div>
        </div>
      </CommercePageHero>

      {/* Flash Alerts */}
      {query.error ? (
        <div
          className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-medium text-rose-800 shadow-2xs dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
          role="alert"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{query.error}</span>
        </div>
      ) : null}
      {query.success ? (
        <div
          className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] font-medium text-emerald-900 shadow-2xs dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
          role="status"
        >
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
          <span>{query.success}</span>
        </div>
      ) : null}

      {/* Prominent Notes Banner */}
      {order.customerNote || order.adminNote || order.cancellationReason ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {order.customerNote ? (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/85 p-4 shadow-2xs dark:border-amber-900/70 dark:bg-amber-950/35">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">
                <MessageSquareText className="size-4.5" />
              </span>
              <div className="min-w-0">
                <strong className="block text-[11.5px] font-bold uppercase tracking-wide text-amber-900 dark:text-amber-200">
                  Customer note &amp; delivery instructions
                </strong>
                <p className="mt-1 whitespace-pre-wrap text-[13.5px] leading-relaxed text-amber-950 dark:text-amber-100">
                  {order.customerNote}
                </p>
              </div>
            </div>
          ) : null}

          {order.adminNote ? (
            <div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50/85 p-4 shadow-2xs dark:border-sky-900/70 dark:bg-sky-950/35">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-900/60 dark:text-sky-300">
                <ShieldAlert className="size-4.5" />
              </span>
              <div className="min-w-0">
                <strong className="block text-[11.5px] font-bold uppercase tracking-wide text-sky-900 dark:text-sky-200">
                  Internal staff note
                </strong>
                <p className="mt-1 whitespace-pre-wrap text-[13.5px] leading-relaxed text-sky-950 dark:text-sky-100">
                  {order.adminNote}
                </p>
              </div>
            </div>
          ) : null}

          {order.cancellationReason ? (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/85 p-4 shadow-2xs md:col-span-2 dark:border-rose-900/70 dark:bg-rose-950/35">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300">
                <AlertCircle className="size-4.5" />
              </span>
              <div className="min-w-0">
                <strong className="block text-[11.5px] font-bold uppercase tracking-wide text-rose-900 dark:text-rose-200">
                  Cancellation reason
                </strong>
                <p className="mt-1 text-[13.5px] leading-relaxed text-rose-950 dark:text-rose-100">
                  {order.cancellationReason}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* BALANCED 2-COLUMN WORKSPACE (no dead whitespace!) */}
      <div className="commerce-order-workspace">
        {/* LEFT (MAIN) COLUMN */}
        <main className="commerce-order-main-stack">
          {/* 1. ORDERED PRODUCTS */}
          <section className="commerce-order-items-card overflow-hidden rounded-2xl border border-border/85 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-16px_rgb(15_23_42/10%)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-muted/20 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                  <Package className="size-4" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold leading-snug text-foreground">
                    Ordered products
                  </h2>
                  <p className="text-[11.5px] text-muted-foreground">
                    {totalUnits} {totalUnits === 1 ? "unit" : "units"} across {order.items.length}{" "}
                    line item{order.items.length === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold tabular-nums text-foreground">
                {order.items.length} SKU{order.items.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="divide-y divide-border/70">
              {order.items.map((item) => {
                const thumb = item.product?.images?.[0]?.url ?? null;
                return (
                  <article
                    className="flex flex-col gap-3 px-5 py-4 transition hover:bg-muted/15 sm:flex-row sm:items-center sm:justify-between"
                    key={item.id}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      <div className="relative size-14 shrink-0 overflow-hidden rounded-xl border border-border/80 bg-secondary/40">
                        {thumb ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            alt={item.productName}
                            className="h-full w-full object-cover"
                            src={thumb}
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-muted-foreground/55">
                            <Package className="size-5.5" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <Link
                          className="block truncate text-[14.5px] font-bold text-foreground transition hover:text-emerald-700 hover:underline dark:hover:text-emerald-300"
                          href={`/admin/commerce/products/${item.productId}`}
                        >
                          {item.productName}
                        </Link>
                        <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted-foreground">
                          <span className="rounded bg-secondary px-2 py-0.5 font-medium text-foreground">
                            {item.variantName}
                          </span>
                          <code className="rounded bg-secondary/70 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                            {item.sku}
                          </code>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-6 border-t border-border/60 pt-2.5 sm:justify-end sm:border-t-0 sm:pt-0">
                      <div className="text-left sm:text-right">
                        <span className="block text-[11px] text-muted-foreground">Unit × Qty</span>
                        <strong className="whitespace-nowrap text-[13px] font-semibold tabular-nums text-foreground">
                          {formatMoney(item.unitPrice.toString())} × {item.quantity}
                        </strong>
                      </div>
                      <div className="min-w-[115px] text-right">
                        <span className="block text-[11px] text-muted-foreground">Line total</span>
                        <strong className="whitespace-nowrap text-[15px] font-bold tabular-nums text-foreground">
                          {formatMoney(item.lineTotal.toString())}
                        </strong>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="border-t border-border/75 bg-muted/20 px-5 py-4">
              <dl className="ml-auto max-w-xs space-y-2 text-[13px]">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd className="whitespace-nowrap font-semibold tabular-nums text-foreground">
                    {formatMoney(order.subtotal.toString())}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted-foreground">
                    Shipping
                    {order.shippingMethod?.name ? (
                      <span className="ml-1 text-[11px] opacity-80">
                        ({order.shippingMethod.name})
                      </span>
                    ) : null}
                  </dt>
                  <dd className="whitespace-nowrap font-semibold tabular-nums text-foreground">
                    {formatMoney(order.shippingTotal.toString())}
                  </dd>
                </div>
                {hasDiscount ? (
                  <div className="flex items-center justify-between gap-4 text-emerald-700 dark:text-emerald-400">
                    <dt className="inline-flex items-center gap-1.5">
                      <Tag className="size-3.5" />
                      <span>Discount</span>
                      {order.coupon?.code ? (
                        <code className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10.5px] font-bold dark:bg-emerald-950/60">
                          {order.coupon.code}
                        </code>
                      ) : null}
                    </dt>
                    <dd className="whitespace-nowrap font-semibold tabular-nums">
                      -{formatMoney(order.discountTotal.toString())}
                    </dd>
                  </div>
                ) : null}
                {hasTax ? (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-muted-foreground">Tax</dt>
                    <dd className="whitespace-nowrap font-semibold tabular-nums text-foreground">
                      {formatMoney(order.taxTotal.toString())}
                    </dd>
                  </div>
                ) : null}
                <div className="flex items-center justify-between gap-4 border-t border-border pt-2.5 text-[15.5px]">
                  <dt className="font-bold text-foreground">Grand total</dt>
                  <dd className="whitespace-nowrap font-bold tabular-nums text-emerald-800 dark:text-emerald-300">
                    {formatMoney(order.grandTotal.toString())}
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          {/* 2. PAYMENT & LEDGER RECONCILIATION (wide — eliminates BDT wrap bug!) */}
          <section className="commerce-order-finance overflow-hidden rounded-2xl border border-border/85 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-16px_rgb(15_23_42/10%)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/75 bg-muted/20 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                  <CreditCard className="size-4" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold leading-snug text-foreground">
                    Payment &amp; ledger reconciliation
                  </h2>
                  <p className="text-[11.5px] text-muted-foreground">
                    Verified payment balance, receipts, and TrxID review
                  </p>
                </div>
              </div>

              {canViewFinance && paymentAccount ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    className="inline-flex h-8.5 items-center justify-center rounded-lg border border-border bg-card px-3 text-[12px] font-semibold text-foreground transition hover:bg-secondary"
                    href={`${paymentWorkspacePath("COMMERCE", "manual")}?search=${encodeURIComponent(order.code)}`}
                  >
                    Open finance ledger
                  </Link>
                  <Link
                    className="inline-flex h-8.5 items-center justify-center rounded-lg border border-border bg-card px-3 text-[12px] font-semibold text-foreground transition hover:bg-secondary"
                    href={`/admin/finance/invoices/${paymentAccount.id}`}
                  >
                    Payment invoice
                  </Link>
                </div>
              ) : null}
            </div>

            <div className="space-y-4 p-5">
              {canViewFinance && paymentAccount ? (
                <>
                  <div
                    aria-label="Order finance reconciliation"
                    className="grid grid-cols-1 gap-3 sm:grid-cols-3"
                  >
                    <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-4 py-3 dark:border-emerald-900/50 dark:bg-emerald-950/25">
                      <span className="block text-[11px] font-semibold uppercase tracking-wide text-emerald-800/80 dark:text-emerald-300/80">
                        Verified paid
                      </span>
                      <strong className="mt-1 block whitespace-nowrap text-[17px] font-bold tabular-nums text-emerald-900 dark:text-emerald-200">
                        {formatMoney(paymentAccount.paidAmount, paymentAccount.currency)}
                      </strong>
                    </div>
                    <div className="rounded-xl border border-border/80 bg-muted/25 px-4 py-3">
                      <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Refunded
                      </span>
                      <strong className="mt-1 block whitespace-nowrap text-[17px] font-bold tabular-nums text-foreground">
                        {formatMoney(paymentAccount.refundedAmount, paymentAccount.currency)}
                      </strong>
                    </div>
                    <div className="rounded-xl border border-border/80 bg-card px-4 py-3 shadow-2xs">
                      <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Net paid
                      </span>
                      <strong className="mt-1 block whitespace-nowrap text-[17px] font-bold tabular-nums text-foreground">
                        {formatMoney(netPaid ?? 0, paymentAccount.currency)}
                      </strong>
                    </div>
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
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border bg-muted/20 p-4">
                  <p className="text-[12.5px] text-muted-foreground">
                    No linked finance account is available for this order yet.
                  </p>
                  <Link
                    className="inline-flex h-8.5 items-center justify-center rounded-lg border border-border bg-card px-3 text-[12px] font-semibold text-foreground transition hover:bg-secondary"
                    href={`${paymentWorkspacePath("COMMERCE", "manual")}?search=${encodeURIComponent(order.code)}`}
                  >
                    Search finance ledger
                  </Link>
                </div>
              ) : (
                <p className="text-[12.5px] text-muted-foreground">
                  Finance reconciliation is available to admins with finance-view permission.
                </p>
              )}
            </div>
          </section>

          {/* 3. SHIPMENT & COURIER TRACKING (wide 2-col layout instead of cramped sidebar stack!) */}
          <section className="overflow-hidden rounded-2xl border border-border/85 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-16px_rgb(15_23_42/10%)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-muted/20 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                  <Truck className="size-4" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold leading-snug text-foreground">
                    Shipment &amp; courier tracking
                  </h2>
                  <p className="text-[11.5px] text-muted-foreground">
                    Assign courier partner, consignment ID, and customer tracking link
                  </p>
                </div>
              </div>
              {order.trackingUrl ? (
                <a
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-[12px] font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                  href={order.trackingUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  Open courier link
                  <ExternalLink className="size-3.5" />
                </a>
              ) : null}
            </div>

            <div className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-border/75 bg-muted/20 px-3.5 py-2.5">
                  <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Courier
                  </span>
                  <strong className="mt-0.5 block truncate text-[13.5px] font-bold text-foreground">
                    {order.courierName || "Not assigned"}
                  </strong>
                </div>
                <div className="rounded-xl border border-border/75 bg-muted/20 px-3.5 py-2.5">
                  <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Tracking #
                  </span>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <strong className="truncate font-mono text-[13px] font-bold text-foreground">
                      {order.trackingNumber || "Not added"}
                    </strong>
                    {order.trackingNumber ? (
                      <CopyTextButton
                        className="px-1 py-0.5"
                        title="Copy tracking number"
                        value={order.trackingNumber}
                      />
                    ) : null}
                  </div>
                </div>
                <div className="rounded-xl border border-border/75 bg-muted/20 px-3.5 py-2.5">
                  <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Est. delivery
                  </span>
                  <strong className="mt-0.5 block text-[13.5px] font-bold text-foreground">
                    {order.estimatedDeliveryAt
                      ? order.estimatedDeliveryAt.toLocaleDateString("en-BD", {
                          dateStyle: "medium",
                          timeZone: "Asia/Dhaka",
                        })
                      : "Not set"}
                  </strong>
                </div>
              </div>

              {canEditTracking ? (
                <form
                  action={`/api/admin/commerce/orders/${order.id}/status`}
                  className="space-y-3 border-t border-border/70 pt-4"
                  method="post"
                >
                  <input name="intent" type="hidden" value="tracking" />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label
                        className="block text-[12px] font-semibold text-foreground"
                        htmlFor="tracking-courier"
                      >
                        Courier name
                      </label>
                      <input
                        className={INPUT_CLASS}
                        defaultValue={order.courierName ?? ""}
                        id="tracking-courier"
                        list="holy-life-couriers"
                        maxLength={120}
                        name="courierName"
                        placeholder="e.g., Steadfast Courier, Pathao"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        className="block text-[12px] font-semibold text-foreground"
                        htmlFor="tracking-number"
                      >
                        Tracking number
                      </label>
                      <input
                        className={cn(INPUT_CLASS, "font-mono")}
                        defaultValue={order.trackingNumber ?? ""}
                        id="tracking-number"
                        maxLength={120}
                        name="trackingNumber"
                        placeholder="Consignment or tracking ID"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        className="block text-[12px] font-semibold text-foreground"
                        htmlFor="tracking-url"
                      >
                        Tracking URL
                      </label>
                      <input
                        className={INPUT_CLASS}
                        defaultValue={order.trackingUrl ?? ""}
                        id="tracking-url"
                        maxLength={500}
                        name="trackingUrl"
                        placeholder="https://..."
                        type="url"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        className="block text-[12px] font-semibold text-foreground"
                        htmlFor="tracking-eta"
                      >
                        Estimated delivery date
                      </label>
                      <input
                        className={INPUT_CLASS}
                        defaultValue={estimatedDeliveryValue}
                        id="tracking-eta"
                        name="estimatedDeliveryAt"
                        type="date"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <input
                      className={cn(INPUT_CLASS, "flex-1")}
                      maxLength={500}
                      name="note"
                      placeholder="Tracking update note for customer (optional)"
                    />
                    <button
                      className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0c2e28] px-5 text-[13px] font-semibold text-white! shadow-xs transition hover:bg-emerald-800 dark:bg-emerald-700"
                      style={{ color: "#ffffff" }}
                      type="submit"
                    >
                      <Truck className="size-3.5" />
                      Save tracking details
                    </button>
                  </div>
                </form>
              ) : null}
            </div>
          </section>

          {/* 4. ORDER TIMELINE */}
          <section className="commerce-order-timeline-card overflow-hidden rounded-2xl border border-border/85 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-16px_rgb(15_23_42/10%)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-muted/20 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                  <Clock className="size-4" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold leading-snug text-foreground">
                    Order timeline
                  </h2>
                  <p className="text-[11.5px] text-muted-foreground">
                    Status updates and operational history
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
                {order.statusHistory.length} event{order.statusHistory.length === 1 ? "" : "s"}
              </span>
            </div>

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
          </section>

          {/* 5. REFUNDS (when present) */}
          {order.refundRequests.length ? (
            <section className="commerce-order-refunds-card overflow-hidden rounded-2xl border border-border/85 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-16px_rgb(15_23_42/10%)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-muted/20 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex size-8 items-center justify-center rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                    <RotateCcw className="size-4" />
                  </span>
                  <h2 className="text-[15px] font-bold text-foreground">Refund requests</h2>
                </div>
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
                  {order.refundRequests.length}
                </span>
              </div>

              <div className="commerce-refund-list pt-3">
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
                        <select className={SELECT_CLASS} defaultValue="" name="status" required>
                          <option disabled value="">Select next status</option>
                          {refundTransitions.map((status) => (
                            <option key={status} value={status}>{status}</option>
                          ))}
                        </select>
                        <input
                          className={INPUT_CLASS}
                          maxLength={500}
                          name="resolutionNote"
                          placeholder="Resolution note"
                        />
                      </div>
                      <button
                        className="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl border border-border bg-background px-4 text-[13px] font-semibold text-foreground transition hover:bg-secondary"
                        type="submit"
                      >
                        Resolve
                      </button>
                    </form>
                  );
                })}
              </div>
            </section>
          ) : null}
        </main>

        {/* RIGHT (STICKY SIDEBAR) — concise, balanced height! */}
        <aside className="commerce-order-side-stack lg:sticky lg:top-20">
          {/* A. OPERATIONS */}
          <section className="commerce-order-summary commerce-order-operations-card block! overflow-hidden rounded-2xl! border! border-border/85! bg-card! p-0! shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-16px_rgb(15_23_42/10%)]!">
            <div className="flex items-center justify-between gap-2 border-b border-border/75 bg-muted/20 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                  <SlidersHorizontal className="size-4" />
                </span>
                <div>
                  <h2 className="m-0! text-[15px] font-bold leading-snug text-foreground">
                    Operations
                  </h2>
                  <p className="text-[11px] text-muted-foreground">Fulfillment actions</p>
                </div>
              </div>
              <span
                className={cn(
                  "rounded-md border px-2 py-0.5 text-[10.5px] font-semibold",
                  fulfillBadge.cls,
                )}
              >
                {fulfillBadge.label}
              </span>
            </div>

            <div className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-border/75 bg-muted/20 px-3 py-2.5">
                  <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Payment
                  </span>
                  <strong className="mt-0.5 block text-[13px] font-bold text-foreground">
                    {payBadge.label}
                  </strong>
                </div>
                <div className="rounded-xl border border-border/75 bg-muted/20 px-3 py-2.5">
                  <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Order total
                  </span>
                  <strong className="mt-0.5 block whitespace-nowrap text-[13.5px] font-bold tabular-nums text-foreground">
                    {formatMoney(order.grandTotal.toString())}
                  </strong>
                </div>
              </div>

              {orderTransitions.length > 0 && canUpdateStatus ? (
                <form
                  action={`/api/admin/commerce/orders/${order.id}/status`}
                  className="space-y-3"
                  method="post"
                >
                  <div className="space-y-1.5">
                    <label
                      className="block text-[12px] font-semibold text-foreground"
                      htmlFor="order-next-status"
                    >
                      Next status
                    </label>
                    <div className="relative">
                      <select
                        className={SELECT_CLASS}
                        defaultValue=""
                        id="order-next-status"
                        name="status"
                        required
                      >
                        <option disabled value="">
                          Select next status
                        </option>
                        {orderTransitions.map((status) => (
                          <option key={status} value={status}>
                            {orderStatusLabel(status)}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
                      />
                    </div>
                  </div>
                  <input
                    className={INPUT_CLASS}
                    maxLength={500}
                    name="note"
                    placeholder="Operational / customer-visible note"
                  />
                  <details className="rounded-xl border border-border/80 bg-muted/20 p-3 text-xs">
                    <summary className="cursor-pointer font-semibold text-foreground">
                      Attach courier &amp; tracking (optional)
                    </summary>
                    <div className="mt-3 grid gap-2.5">
                      <input
                        className={INPUT_CLASS}
                        defaultValue={order.courierName ?? ""}
                        list="holy-life-couriers"
                        maxLength={120}
                        name="courierName"
                        placeholder="Courier name (e.g. Steadfast)"
                      />
                      <input
                        className={INPUT_CLASS}
                        defaultValue={order.trackingNumber ?? ""}
                        maxLength={120}
                        name="trackingNumber"
                        placeholder="Tracking / consignment ID"
                      />
                      <input
                        className={INPUT_CLASS}
                        defaultValue={order.trackingUrl ?? ""}
                        maxLength={500}
                        name="trackingUrl"
                        placeholder="Tracking URL (https://...)"
                        type="url"
                      />
                      <label className="grid gap-1 text-[11.5px] font-medium text-muted-foreground">
                        Estimated delivery date
                        <input
                          className={INPUT_CLASS}
                          defaultValue={estimatedDeliveryValue}
                          name="estimatedDeliveryAt"
                          type="date"
                        />
                      </label>
                    </div>
                  </details>
                  <button
                    className="inline-flex h-10.5 w-full cursor-pointer items-center justify-center rounded-xl bg-emerald-700 px-4 text-[13.5px] font-semibold text-white! shadow-xs transition hover:bg-emerald-800"
                    style={{ color: "#ffffff" }}
                    type="submit"
                  >
                    Update status
                  </button>
                </form>
              ) : (
                <div
                  className="commerce-terminal-state rounded-xl border border-border/80 bg-muted/25 p-3.5"
                  role="status"
                >
                  <strong>
                    {orderTransitions.length > 0 ? "Read-only access" : "Workflow closed"}
                  </strong>
                  <span>
                    {orderTransitions.length > 0
                      ? "Order status update permission is required to change status."
                      : terminalOrderCopy(orderState)}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* B. CUSTOMER & DELIVERY LOCATION */}
          <section className="commerce-order-delivery-section overflow-hidden rounded-2xl border border-border/85 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-16px_rgb(15_23_42/10%)]">
            <div className="flex items-center justify-between gap-2 border-b border-border/75 bg-muted/20 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                  <MapPin className="size-4" />
                </span>
                <h2 className="text-[15px] font-bold text-foreground">Delivery location</h2>
              </div>
              {fullCopyAddress ? (
                <CopyTextButton
                  className="bg-card"
                  label="Copy address"
                  title="Copy full delivery address"
                  value={fullCopyAddress}
                />
              ) : null}
            </div>

            <div className="commerce-address-card commerce-delivery-card space-y-4 p-5! pt-4!">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[13px] font-bold text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200"
                >
                  {initials}
                </span>
                <div className="min-w-0 flex-1">
                  <strong className="block truncate text-[14.5px] font-bold text-foreground">
                    {order.customerName}
                  </strong>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-muted-foreground">
                    <span className="tabular-nums font-medium text-foreground/90">
                      {order.customerPhone}
                    </span>
                    <CopyTextButton
                      className="border-transparent bg-transparent px-1 py-0 hover:border-border hover:bg-background"
                      title="Copy phone number"
                      value={order.customerPhone}
                    />
                  </div>
                  {order.customerEmail ? (
                    <span className="block truncate text-[11.5px] text-muted-foreground">
                      {order.customerEmail}
                    </span>
                  ) : null}
                </div>
              </div>

              {streetAddress || shortLocation ? (
                <div className="rounded-xl border border-emerald-200/75 bg-emerald-50/45 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/25">
                  {streetAddress ? (
                    <p className="text-[13px] font-semibold leading-snug text-foreground">
                      {streetAddress}
                    </p>
                  ) : null}
                  <p className="mt-0.5 text-[12px] text-muted-foreground">{shortLocation}</p>
                  {order.shippingMethod?.name ? (
                    <span className="mt-2 inline-block rounded-md bg-card px-2 py-0.5 text-[10.5px] font-semibold text-foreground ring-1 ring-border/70">
                      {order.shippingMethod.name}
                    </span>
                  ) : null}
                </div>
              ) : null}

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
                <p className="text-[12px] text-muted-foreground">
                  No structured delivery address is available.
                </p>
              )}

              {order.customerNote ? (
                <div className="commerce-delivery-note">
                  <span>Customer note</span>
                  <p>{order.customerNote}</p>
                </div>
              ) : null}

              {order.adminNote ? (
                <div className="rounded-xl border border-sky-200 bg-sky-50/75 p-3 text-[12.5px] dark:border-sky-900/60 dark:bg-sky-950/30">
                  <span className="block text-[10.5px] font-bold uppercase tracking-wide text-sky-800 dark:text-sky-300">
                    Internal staff note
                  </span>
                  <p className="mt-1 text-foreground">{order.adminNote}</p>
                </div>
              ) : null}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
