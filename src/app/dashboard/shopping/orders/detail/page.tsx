/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  Package,
  PackageCheck,
  Phone,
  RotateCcw,
  ShoppingBag,
  Star,
  Tag,
  Truck,
  User,
  XCircle,
} from "lucide-react";
import { DocumentModalTrigger } from "@/components/finance/document-modal-trigger";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader, StatusBadge } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { getCustomerOrder } from "@/lib/commerce/queries";
import {
  canCustomerCancel,
  orderStatusLabel,
  type CommerceOrderState,
  type RefundState,
} from "@/lib/commerce/status";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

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
  if (status === "PAID" || status === "VERIFIED") return "success";
  if (status === "FAILED" || status === "REJECTED") return "danger";
  if (status === "REFUNDED") return "info";
  if (status === "PARTIALLY_PAID" || status === "PARTIAL" || status === "UNPAID" || status === "PENDING_VERIFICATION") {
    return "warning";
  }
  return "neutral";
}

function refundTone(status: RefundState): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "COMPLETED") return "success";
  if (status === "REJECTED") return "danger";
  if (status === "APPROVED") return "info";
  return "warning";
}

function humanize(value: string): string {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function textField(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function formatAttributeChips(value: unknown): Array<{ label: string; value: string }> {
  const record = asRecord(value);
  return Object.entries(record)
    .filter(([, raw]) => typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean")
    .map(([key, raw]) => ({
      label: humanize(key),
      value: String(raw),
    }))
    .slice(0, 4);
}

const PROGRESS_STEPS: Array<{
  key: CommerceOrderState;
  label: string;
  Icon: typeof Clock;
}> = [
  { key: "PENDING", label: "Order placed", Icon: ClipboardCheck },
  { key: "CONFIRMED", label: "Confirmed", Icon: CheckCircle2 },
  { key: "PROCESSING", label: "Processing", Icon: Package },
  { key: "SHIPPED", label: "Shipped", Icon: Truck },
  { key: "DELIVERED", label: "Delivered", Icon: PackageCheck },
];

export default async function OrderDetailPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; error?: string; success?: string }>;
}) {
  const session = await requireAuthenticatedSession("/dashboard/shopping/orders/detail");
  const query = await searchParams;
  const order = query.code ? await getCustomerOrder(session.user.id, query.code) : null;

  if (!order) notFound();

  const paymentAccount = await db.paymentAccount.findUnique({
    where: {
      domain_referenceType_referenceId: {
        domain: "COMMERCE",
        referenceType: "CommerceOrder",
        referenceId: order.id,
      },
    },
    select: {
      id: true,
      status: true,
      amountDue: true,
      paidAmount: true,
      refundedAmount: true,
      currency: true,
      transactions: {
        where: { type: "PAYMENT", status: "VERIFIED" },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { id: true },
      },
    },
  });

  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const invoiceHref = `/dashboard/shopping/orders/invoice?code=${encodeURIComponent(order.code)}`;
  const isTerminalNegative = order.status === "CANCELLED" || order.status === "REFUNDED";
  const currentStepIndex = PROGRESS_STEPS.findIndex((step) => step.key === order.status);

  const historyTimeByStatus = new Map<string, Date>();
  for (const event of order.statusHistory) {
    if (!historyTimeByStatus.has(event.toStatus)) {
      historyTimeByStatus.set(event.toStatus, event.createdAt);
    }
  }

  const stepTimestamps: Record<string, Date | null> = {
    PENDING: order.createdAt,
    CONFIRMED: order.confirmedAt ?? historyTimeByStatus.get("CONFIRMED") ?? null,
    PROCESSING: historyTimeByStatus.get("PROCESSING") ?? null,
    SHIPPED: order.shippedAt ?? historyTimeByStatus.get("SHIPPED") ?? null,
    DELIVERED: order.deliveredAt ?? historyTimeByStatus.get("DELIVERED") ?? null,
  };

  const netPaid = paymentAccount
    ? Math.max(0, Number(paymentAccount.paidAmount) - Number(paymentAccount.refundedAmount))
    : 0;
  const outstanding = paymentAccount
    ? Math.max(0, Number(paymentAccount.amountDue) - netPaid)
    : order.paymentStatus === "PAID"
      ? 0
      : Number(order.grandTotal);
  const latestVerifiedTxId = paymentAccount?.transactions[0]?.id ?? null;
  const showPayButton = Boolean(
    paymentAccount && outstanding > 0 && !isTerminalNegative && order.paymentStatus !== "PAID",
  );

  const shippingAddress = asRecord(order.shippingAddress);
  const streetLine = [
    textField(shippingAddress, "addressLine1"),
    textField(shippingAddress, "addressLine2"),
  ]
    .filter((value): value is string => Boolean(value))
    .join(", ");
  const rawAreaLine = [
    textField(shippingAddress, "area"),
    textField(shippingAddress, "upazila"),
  ]
    .filter((value): value is string => Boolean(value))
    .join(", ");
  const areaLine =
    rawAreaLine &&
    rawAreaLine.toLowerCase() !== streetLine.toLowerCase() &&
    !streetLine.toLowerCase().includes(rawAreaLine.toLowerCase())
      ? rawAreaLine
      : "";
  const citySeen = new Set<string>();
  const cityParts: string[] = [];
  for (const key of ["city", "district", "postalCode"] as const) {
    const val = textField(shippingAddress, key);
    if (!val) continue;
    const norm = val.toLowerCase();
    if (citySeen.has(norm)) continue;
    citySeen.add(norm);
    cityParts.push(val);
  }
  const cityLine = cityParts.join(", ");
  const addressRecipient = textField(shippingAddress, "recipientName") ?? order.customerName;
  const addressPhone = textField(shippingAddress, "phone") ?? order.customerPhone;

  const canCancel = canCustomerCancel(order.status as CommerceOrderState);
  const canRequestRefund =
    order.status === "DELIVERED" &&
    !order.refundRequests.some((req) => ["REQUESTED", "APPROVED"].includes(req.status));

  const reviewByProductId = new Map(order.reviews.map((review) => [review.productId, review]));

  return (
    <div className="dashboard-page member-page-stack space-y-6">
      <PageHeader
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              href="/dashboard/shopping/orders"
            >
              <ArrowLeft className="size-4" />
              Back to orders
            </Link>
            <Link
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-semibold text-white! shadow-xs transition hover:bg-teal-800"
              href={invoiceHref}
              style={{ color: "#ffffff" }}
            >
              <FileText className="size-4" />
              Invoice
            </Link>
          </div>
        }
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Orders", href: "/dashboard/shopping/orders" },
          { label: order.code },
        ]}
        description={`Placed ${dateTimeFormatter.format(order.createdAt)} · ${totalUnits} unit${
          totalUnits === 1 ? "" : "s"
        } · ${humanize(order.paymentMethod)}`}
        eyebrow="Order detail"
        title={order.code}
      />

      {query.error ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
          <span>{query.error}</span>
        </div>
      ) : null}
      {query.success ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
          <span>{query.success}</span>
        </div>
      ) : null}

      {/* Order Progress Stepper / Negative Status Banner */}
      {isTerminalNegative ? (
        <Card
          className={cn(
            "flex flex-col gap-3 border p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between",
            order.status === "CANCELLED"
              ? "border-rose-200 bg-rose-50/70"
              : "border-sky-200 bg-sky-50/70",
          )}
        >
          <div className="flex items-start gap-3">
            <span
              className={cn(
                "inline-flex size-10 shrink-0 items-center justify-center rounded-xl border bg-white",
                order.status === "CANCELLED"
                  ? "border-rose-200 text-rose-600"
                  : "border-sky-200 text-sky-600",
              )}
            >
              {order.status === "CANCELLED" ? (
                <XCircle className="size-5" />
              ) : (
                <RotateCcw className="size-5" />
              )}
            </span>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Order {orderStatusLabel(order.status)}
                </h2>
                <StatusBadge tone={orderTone(order.status)}>
                  {orderStatusLabel(order.status)}
                </StatusBadge>
              </div>
              <p className="text-xs text-slate-600">
                {order.cancelledAt
                  ? `Updated on ${dateTimeFormatter.format(order.cancelledAt)}.`
                  : `Last updated ${dateTimeFormatter.format(order.updatedAt)}.`}
                {order.cancellationReason ? ` Reason: ${order.cancellationReason}` : ""}
              </p>
            </div>
          </div>
          <Link
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            href="/shop"
          >
            <ShoppingBag className="size-3.5" />
            Continue shopping
          </Link>
        </Card>
      ) : (
        <Card className="border-slate-200/90 bg-white p-5 shadow-xs" id="tracking">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Order progress</h2>
              <p className="text-xs text-slate-500">
                Current status: <strong className="text-slate-700">{orderStatusLabel(order.status)}</strong>
                {order.shippingMethod?.estimatedDays
                  ? ` · Est. delivery ${order.shippingMethod.estimatedDays}`
                  : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={orderTone(order.status)}>
                {orderStatusLabel(order.status)}
              </StatusBadge>
              <StatusBadge tone={paymentTone(order.paymentStatus)}>
                {humanize(order.paymentStatus)}
              </StatusBadge>
            </div>
          </div>

          <ol className="grid grid-cols-1 gap-4 sm:grid-cols-5 sm:gap-2">
            {PROGRESS_STEPS.map((step, index) => {
              const Icon = step.Icon;
              const isCompleted = currentStepIndex >= 0 && index < currentStepIndex;
              const isCurrent = index === currentStepIndex;
              const isReached = isCompleted || isCurrent;
              const stepTime = stepTimestamps[step.key];

              return (
                <li className="relative flex items-start gap-3 sm:flex-col sm:items-center sm:text-center" key={step.key}>
                  {/* Desktop connector line */}
                  {index < PROGRESS_STEPS.length - 1 ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "hidden sm:block sm:absolute sm:left-[calc(50%+20px)] sm:right-[calc(-50%+20px)] sm:top-5 sm:h-0.5",
                        isCompleted ? "bg-teal-600" : "bg-slate-200",
                      )}
                    />
                  ) : null}

                  <span
                    className={cn(
                      "relative z-10 inline-flex size-10 shrink-0 items-center justify-center rounded-full border-2 transition",
                      isCompleted
                        ? "border-teal-600 bg-teal-600 text-white"
                        : isCurrent
                          ? "border-teal-600 bg-teal-50 text-teal-700 ring-4 ring-teal-100"
                          : "border-slate-200 bg-white text-slate-400",
                    )}
                  >
                    <Icon className="size-4" />
                  </span>

                  <div className="min-w-0 sm:mt-2">
                    <p
                      className={cn(
                        "text-xs font-semibold",
                        isReached ? "text-slate-900" : "text-slate-400",
                      )}
                    >
                      {step.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {stepTime ? dateTimeFormatter.format(stepTime) : isCurrent ? "In progress" : "Pending"}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="mt-5 grid gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:grid-cols-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Courier / Carrier
              </p>
              <p className="text-sm font-bold text-slate-900">
                {order.courierName || "Pending courier assignment"}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Tracking number
              </p>
              {order.trackingNumber ? (
                <p className="font-mono text-sm font-bold text-teal-800">{order.trackingNumber}</p>
              ) : (
                <p className="text-xs text-slate-500">Available once dispatched</p>
              )}
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Estimated delivery
              </p>
              <p className="text-sm font-bold text-slate-900">
                {order.estimatedDeliveryAt
                  ? order.estimatedDeliveryAt.toLocaleDateString("en-BD", {
                      dateStyle: "medium",
                      timeZone: "Asia/Dhaka",
                    })
                  : order.shippingMethod?.estimatedDays || "To be confirmed"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-3 sm:col-span-3">
              {order.trackingUrl ? (
                <a
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white! transition hover:bg-teal-800"
                  href={order.trackingUrl}
                  rel="noopener noreferrer"
                  style={{ color: "#ffffff" }}
                  target="_blank"
                >
                  Track with courier
                  <ExternalLink className="size-3.5" />
                </a>
              ) : null}
              <Link
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                href={`/track-order?code=${encodeURIComponent(order.code)}`}
              >
                <Truck className="size-3.5 text-teal-700" />
                Open public tracker
              </Link>
            </div>
          </div>
        </Card>
      )}

      {/* 2-Column Main Workspace */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* Main Column */}
        <div className="space-y-6 xl:col-span-8">
          {/* Ordered Items Card */}
          <Card className="overflow-hidden border-slate-200/90 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/70 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Ordered items</h2>
                <p className="text-xs text-slate-500">
                  {order.items.length} product{order.items.length === 1 ? "" : "s"} · {totalUnits} total unit
                  {totalUnits === 1 ? "" : "s"}
                </p>
              </div>
              <span className="text-sm font-bold tabular-nums text-slate-900">
                {formatMoney(order.subtotal.toString(), order.currency)}
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {order.items.map((item) => {
                const product = item.product;
                const primaryImage = product?.images[0] ?? null;
                const shopHref = product?.slug ? `/shop/${product.slug}` : null;
                const attributeChips = formatAttributeChips(item.attributes ?? item.variant?.attributes);
                const weightGrams = item.variant?.weightGrams ?? null;
                const existingReview = reviewByProductId.get(item.productId) ?? null;

                return (
                  <article className="p-5" key={item.id}>
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 items-start gap-4">
                        {shopHref ? (
                          <Link
                            aria-label={`Open ${item.productName} in shop`}
                            className="group relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 sm:size-24"
                            href={shopHref}
                          >
                            {primaryImage ? (
                              <img
                                alt={primaryImage.altText ?? item.productName}
                                className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                                decoding="async"
                                loading="eager"
                                src={primaryImage.url}
                              />
                            ) : (
                              <Package className="size-8 text-slate-400" />
                            )}
                          </Link>
                        ) : (
                          <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 sm:size-24">
                            {primaryImage ? (
                              <img
                                alt={primaryImage.altText ?? item.productName}
                                className="h-full w-full object-cover"
                                decoding="async"
                                loading="eager"
                                src={primaryImage.url}
                              />
                            ) : (
                              <Package className="size-8 text-slate-400" />
                            )}
                          </div>
                        )}

                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {product?.category?.name ? (
                              <Badge
                                className="border-teal-200 bg-teal-50 text-[11px] font-semibold text-teal-800"
                                variant="outline"
                              >
                                {product.category.name}
                              </Badge>
                            ) : null}
                            {product?.brand?.name ? (
                              <Badge
                                className="border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-600"
                                variant="outline"
                              >
                                {product.brand.name}
                              </Badge>
                            ) : null}
                          </div>

                          <h3 className="text-base font-bold leading-snug text-slate-900">
                            {shopHref ? (
                              <Link className="transition hover:text-teal-700" href={shopHref}>
                                {item.productName}
                              </Link>
                            ) : (
                              item.productName
                            )}
                          </h3>

                          {product?.shortDescription ? (
                            <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                              {product.shortDescription}
                            </p>
                          ) : null}

                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <Badge
                              className="border-slate-200 bg-white text-[11px] font-medium text-slate-700"
                              variant="outline"
                            >
                              Variant: {item.variantName}
                            </Badge>
                            <Badge
                              className="border-slate-200 bg-slate-50 font-mono text-[11px] font-medium text-slate-600"
                              variant="outline"
                            >
                              SKU: {item.sku}
                            </Badge>
                            {weightGrams ? (
                              <Badge
                                className="border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-600"
                                variant="outline"
                              >
                                {weightGrams >= 1000
                                  ? `${(weightGrams / 1000).toFixed(2).replace(/\.00$/, "")} kg`
                                  : `${weightGrams} g`}
                              </Badge>
                            ) : null}
                            {attributeChips.map((chip) => (
                              <Badge
                                className="border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-600"
                                key={`${chip.label}-${chip.value}`}
                                variant="outline"
                              >
                                {chip.label}: {chip.value}
                              </Badge>
                            ))}
                          </div>

                          {shopHref ? (
                            <div className="flex flex-wrap items-center gap-3 pt-1">
                              <Link
                                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                                href={shopHref}
                              >
                                View in shop
                                <ExternalLink className="size-3" />
                              </Link>
                              <Link
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline"
                                href={shopHref}
                              >
                                <ShoppingBag className="size-3" />
                                Buy again
                              </Link>
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                        <span className="text-xs font-medium text-slate-500 tabular-nums">
                          {item.quantity} × {formatMoney(item.unitPrice.toString(), order.currency)}
                        </span>
                        <strong className="text-base font-bold tabular-nums text-slate-900">
                          {formatMoney(item.lineTotal.toString(), order.currency)}
                        </strong>
                      </div>
                    </div>

                    {/* Inline Review or Reviewed Badge when DELIVERED */}
                    {order.status === "DELIVERED" ? (
                      <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                        {existingReview ? (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                                <Star className="size-3 fill-emerald-600 text-emerald-600" />
                                Reviewed · {existingReview.rating}★
                              </span>
                              {existingReview.title ? (
                                <span className="text-xs font-medium text-slate-700">
                                  “{existingReview.title}”
                                </span>
                              ) : null}
                            </div>
                            <span className="text-[11px] font-medium text-slate-500">
                              Status: {humanize(existingReview.status)}
                            </span>
                          </div>
                        ) : (
                          <form
                            action="/api/dashboard/shopping/reviews"
                            className="space-y-2.5"
                            method="post"
                          >
                            <input name="orderId" type="hidden" value={order.id} />
                            <input name="productId" type="hidden" value={item.productId} />
                            <p className="text-xs font-semibold text-slate-800">
                              Rate & review this product
                            </p>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                              <select
                                aria-label="Rating"
                                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 sm:col-span-3"
                                defaultValue="5"
                                name="rating"
                              >
                                <option value="5">5 stars</option>
                                <option value="4">4 stars</option>
                                <option value="3">3 stars</option>
                                <option value="2">2 stars</option>
                                <option value="1">1 star</option>
                              </select>
                              <input
                                className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 sm:col-span-9"
                                name="title"
                                placeholder="Short review title (optional)"
                              />
                            </div>
                            <textarea
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400"
                              name="body"
                              placeholder="Share how this product worked for you (optional)..."
                              rows={2}
                            />
                            <div className="flex justify-end">
                              <button
                                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                                type="submit"
                              >
                                <Star className="size-3.5" />
                                Submit review
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </Card>

          {/* Order Timeline Card */}
          <Card className="overflow-hidden border-slate-200/90 bg-white shadow-xs">
            <div className="border-b border-slate-200/80 bg-slate-50/70 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">Order timeline</h2>
              <p className="text-xs text-slate-500">
                Complete status history for {order.code}
              </p>
            </div>

            <div className="p-5">
              {order.statusHistory.length === 0 ? (
                <p className="text-xs text-slate-500">No timeline events recorded yet.</p>
              ) : (
                <ol className="relative space-y-5 border-l-2 border-slate-200 pl-5">
                  {order.statusHistory.map((event, idx) => {
                    const isLatest = idx === order.statusHistory.length - 1;
                    return (
                      <li className="relative" key={event.id}>
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute -left-[27px] top-0.5 size-3 rounded-full border-2 border-white ring-2",
                            isLatest
                              ? "bg-teal-600 ring-teal-200"
                              : "bg-slate-400 ring-slate-200",
                          )}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <StatusBadge tone={orderTone(event.toStatus)}>
                            {orderStatusLabel(event.toStatus)}
                          </StatusBadge>
                          <span className="text-xs font-medium text-slate-500">
                            {dateTimeFormatter.format(event.createdAt)}
                          </span>
                        </div>
                        {event.note ? (
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                            {event.note}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </Card>

          {/* Refund Requests Card */}
          {order.refundRequests.length > 0 ? (
            <Card className="overflow-hidden border-slate-200/90 bg-white shadow-xs">
              <div className="border-b border-slate-200/80 bg-slate-50/70 px-5 py-3.5">
                <h2 className="text-sm font-bold text-slate-900">Refund requests</h2>
                <p className="text-xs text-slate-500">
                  {order.refundRequests.length} request{order.refundRequests.length === 1 ? "" : "s"}
                </p>
              </div>
              <div className="divide-y divide-slate-100">
                {order.refundRequests.map((refund) => (
                  <div className="flex flex-col gap-2 p-5 sm:flex-row sm:items-start sm:justify-between" key={refund.id}>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone={refundTone(refund.status as RefundState)}>
                          {humanize(refund.status)}
                        </StatusBadge>
                        <span className="text-xs text-slate-500">
                          {dateTimeFormatter.format(refund.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700">{refund.reason}</p>
                    </div>
                    <strong className="shrink-0 text-sm font-bold tabular-nums text-slate-900">
                      {formatMoney(refund.amount.toString(), order.currency)}
                    </strong>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}
        </div>

        {/* Sticky Right Sidebar */}
        <aside className="space-y-5 xl:sticky xl:top-6 xl:col-span-4">
          {/* Payment & Totals Summary Card */}
          <Card className="overflow-hidden border-slate-200/90 bg-white shadow-xs">
            <div className="border-b border-slate-200/80 bg-slate-50/70 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">Payment & summary</h2>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <StatusBadge tone={orderTone(order.status)}>
                  {orderStatusLabel(order.status)}
                </StatusBadge>
                <StatusBadge tone={paymentTone(order.paymentStatus)}>
                  {humanize(order.paymentStatus)}
                </StatusBadge>
              </div>
            </div>

            <div className="space-y-4 p-5">
              <dl className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between text-slate-600">
                  <dt>Subtotal</dt>
                  <dd className="font-medium tabular-nums text-slate-900">
                    {formatMoney(order.subtotal.toString(), order.currency)}
                  </dd>
                </div>

                {Number(order.discountTotal) > 0 || order.coupon?.code ? (
                  <div className="flex items-center justify-between text-slate-600">
                    <dt className="flex items-center gap-1.5">
                      <span>Discount</span>
                      {order.coupon?.code ? (
                        <Badge
                          className="border-emerald-200 bg-emerald-50 font-mono text-[10px] font-semibold text-emerald-700"
                          variant="outline"
                        >
                          <Tag className="mr-1 size-2.5" />
                          {order.coupon.code}
                        </Badge>
                      ) : null}
                    </dt>
                    <dd className="font-medium tabular-nums text-emerald-700">
                      -{formatMoney(order.discountTotal.toString(), order.currency)}
                    </dd>
                  </div>
                ) : null}

                <div className="flex items-center justify-between text-slate-600">
                  <dt className="min-w-0 pr-2">
                    <span>Shipping</span>
                    {order.shippingMethod?.name ? (
                      <span className="ml-1 text-xs text-slate-400">
                        ({order.shippingMethod.name})
                      </span>
                    ) : null}
                  </dt>
                  <dd className="shrink-0 font-medium tabular-nums text-slate-900">
                    {formatMoney(order.shippingTotal.toString(), order.currency)}
                  </dd>
                </div>

                {Number(order.taxTotal) > 0 ? (
                  <div className="flex items-center justify-between text-slate-600">
                    <dt>Tax</dt>
                    <dd className="font-medium tabular-nums text-slate-900">
                      {formatMoney(order.taxTotal.toString(), order.currency)}
                    </dd>
                  </div>
                ) : null}

                <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                  <dt className="text-sm font-bold text-slate-900">Grand total</dt>
                  <dd className="text-lg font-bold tabular-nums text-slate-900">
                    {formatMoney(order.grandTotal.toString(), order.currency)}
                  </dd>
                </div>

                {paymentAccount ? (
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <dt>Net paid</dt>
                    <dd className="font-semibold tabular-nums text-emerald-700">
                      {formatMoney(netPaid, paymentAccount.currency)}
                    </dd>
                  </div>
                ) : null}
                {outstanding > 0 && !isTerminalNegative ? (
                  <div className="flex items-center justify-between text-xs text-amber-700">
                    <dt className="font-medium">Outstanding due</dt>
                    <dd className="font-bold tabular-nums">
                      {formatMoney(outstanding, order.currency)}
                    </dd>
                  </div>
                ) : null}
              </dl>

              <div className="space-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <CreditCard className="size-3.5 text-slate-400" />
                    Payment method
                  </span>
                  <span className="font-semibold text-slate-800">
                    {humanize(order.paymentMethod)}
                  </span>
                </div>
                {order.manualPaymentReference ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Reference</span>
                    <span className="font-mono font-semibold text-slate-800">
                      {order.manualPaymentReference}
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="space-y-2 pt-1">
                {showPayButton && paymentAccount ? (
                  <Link
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white! shadow-xs transition hover:bg-teal-800"
                    href={`/dashboard/payments?pay=${encodeURIComponent(paymentAccount.id)}`}
                    style={{ color: "#ffffff" }}
                  >
                    <CreditCard className="size-4" />
                    Pay now ({formatMoney(outstanding, order.currency)})
                  </Link>
                ) : null}

                <div className="flex flex-wrap items-center gap-2">
                  {paymentAccount ? (
                    <DocumentModalTrigger
                      accountId={paymentAccount.id}
                      fullPageHref={invoiceHref}
                      kind="invoice"
                      label="Preview invoice"
                      variant="secondary"
                    />
                  ) : null}
                  {paymentAccount && latestVerifiedTxId ? (
                    <DocumentModalTrigger
                      accountId={paymentAccount.id}
                      fullPageHref={`/dashboard/payments/${paymentAccount.id}/receipts/${latestVerifiedTxId}`}
                      kind="receipt"
                      label="Receipt"
                      transactionId={latestVerifiedTxId}
                      variant="secondary"
                    />
                  ) : null}
                </div>
              </div>
            </div>
          </Card>

          {/* Delivery & Shipping Details Card */}
          <Card className="overflow-hidden border-slate-200/90 bg-white shadow-xs">
            <div className="border-b border-slate-200/80 bg-slate-50/70 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">Delivery & shipping</h2>
            </div>

            <div className="space-y-3.5 p-5 text-xs">
              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                  <User className="size-3.5 text-slate-400" />
                  {addressRecipient}
                </p>
                <p className="flex items-center gap-1.5 text-slate-600">
                  <Phone className="size-3.5 shrink-0 text-slate-400" />
                  <span>{addressPhone}</span>
                </p>
                {order.customerEmail ? (
                  <p className="flex items-center gap-1.5 text-slate-600">
                    <Mail className="size-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{order.customerEmail}</span>
                  </p>
                ) : null}
              </div>

              {streetLine || areaLine || cityLine ? (
                <div className="flex items-start gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                  <MapPin className="mt-0.5 size-3.5 shrink-0 text-teal-600" />
                  <div className="space-y-0.5 leading-relaxed text-slate-700">
                    {streetLine ? <p className="font-medium text-slate-900">{streetLine}</p> : null}
                    {areaLine ? <p>{areaLine}</p> : null}
                    {cityLine ? <p>{cityLine}</p> : null}
                  </div>
                </div>
              ) : null}

              {order.shippingMethod ? (
                <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <Truck className="size-3.5 text-slate-400" />
                    {order.shippingMethod.name}
                  </span>
                  {order.shippingMethod.estimatedDays ? (
                    <Badge
                      className="border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-700"
                      variant="outline"
                    >
                      {order.shippingMethod.estimatedDays}
                    </Badge>
                  ) : null}
                </div>
              ) : null}

              {order.customerNote ? (
                <div className="rounded-xl border border-amber-200/70 bg-amber-50/60 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                    Delivery note
                  </p>
                  <p className="mt-1 text-xs text-amber-900">{order.customerNote}</p>
                </div>
              ) : null}
            </div>
          </Card>

          {/* Order Actions Card */}
          {canCancel || canRequestRefund ? (
            <Card className="overflow-hidden border-slate-200/90 bg-white shadow-xs">
              <div className="border-b border-slate-200/80 bg-slate-50/70 px-5 py-3.5">
                <h2 className="text-sm font-bold text-slate-900">Order actions</h2>
              </div>

              <div className="space-y-4 p-5">
                {canCancel ? (
                  <form
                    action={`/api/dashboard/shopping/orders/${order.id}/cancel`}
                    className="space-y-2.5"
                    method="post"
                  >
                    <label
                      className="block text-xs font-semibold text-slate-700"
                      htmlFor="cancel-reason"
                    >
                      Cancel this order
                    </label>
                    <input
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100"
                      id="cancel-reason"
                      name="reason"
                      placeholder="Cancellation reason (optional)"
                    />
                    <button
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                      type="submit"
                    >
                      <XCircle className="size-3.5" />
                      Cancel order
                    </button>
                  </form>
                ) : null}

                {canRequestRefund ? (
                  <form
                    action={`/api/dashboard/shopping/orders/${order.id}/refund`}
                    className="space-y-2.5"
                    method="post"
                  >
                    <label
                      className="block text-xs font-semibold text-slate-700"
                      htmlFor="refund-reason"
                    >
                      Request a refund
                    </label>
                    <textarea
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                      id="refund-reason"
                      name="reason"
                      placeholder="Tell us why you are requesting a refund..."
                      required
                      rows={3}
                    />
                    <button
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
                      type="submit"
                    >
                      <RotateCcw className="size-3.5" />
                      Request refund
                    </button>
                  </form>
                ) : null}
              </div>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
