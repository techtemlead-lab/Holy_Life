import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { StatusBadge } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { intlLocale, type Locale } from "@/lib/i18n/config";
import { localizedText } from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

function readableStatus(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function orderStatusTone(status: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "DELIVERED") return "success";
  if (status === "CANCELLED" || status === "REFUNDED") return "danger";
  if (status === "PENDING") return "warning";
  if (status === "CONFIRMED" || status === "PROCESSING" || status === "SHIPPED") return "info";
  return "neutral";
}

function paymentStatusTone(status: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "PAID") return "success";
  if (status === "REFUNDED" || status === "PARTIALLY_REFUNDED") return "info";
  if (status === "FAILED") return "danger";
  if (status === "PENDING" || status === "UNPAID") return "warning";
  return "neutral";
}

function paymentMethodLabel(locale: Locale, method: string): string {
  if (method === "MANUAL_PAYMENT") return uiText(locale, "checkout.manualPayment");
  if (method === "ONLINE_GATEWAY") return uiText(locale, "checkout.onlinePayment");
  return uiText(locale, "checkout.cod");
}

export default async function OrderSuccessPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const session = await requireAuthenticatedSession("/order-success");
  const [{ locale }, { code }] = await Promise.all([getUiPreferences(), searchParams]);
  const numberLocale = intlLocale(locale);
  const order = code
    ? await db.commerceOrder.findFirst({
        where: { code, userId: session.user.id },
        include: { shippingMethod: true, items: true },
      })
    : null;

  const totalUnits = order?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
  const placedAt = order
    ? new Intl.DateTimeFormat(numberLocale, { dateStyle: "medium", timeStyle: "short" }).format(order.createdAt)
    : null;
  const productLineLabel = order?.items.length === 1
    ? uiText(locale, "orderSuccess.productLine")
    : uiText(locale, "orderSuccess.productLines");

  return (
    <PublicShell>
      <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <section className="mx-auto max-w-2xl space-y-4 rounded-3xl border border-emerald-200/80 bg-gradient-to-b from-emerald-50/70 to-card p-8 text-center shadow-sm sm:p-10 dark:border-emerald-900/60 dark:from-emerald-950/35">
          <span
            className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-600 text-2xl font-bold text-white shadow-sm"
            aria-hidden="true"
          >
            ✓
          </span>
          <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#0d9488]">
            {uiText(locale, "orderSuccess.eyebrow")}
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {order ? uiText(locale, "orderSuccess.thankYou").replace("{name}", order.customerName) : uiText(locale, "orderSuccess.submitted")}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            {order
              ? uiText(locale, "orderSuccess.description").replace("{code}", order.code)
              : uiText(locale, "orderSuccess.fallbackDescription")}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {order ? (
              <Link
                className="ui-button ui-button-primary"
                href={`/dashboard/shopping/orders/detail?code=${encodeURIComponent(order.code)}#tracking`}
              >
                {locale === "bn" ? "অর্ডার ট্র্যাক করুন" : "Track order"}
              </Link>
            ) : null}
            <Link className={order ? "ui-button ui-button-secondary" : "ui-button ui-button-primary"} href="/dashboard/shopping/orders">
              {uiText(locale, "orderSuccess.viewOrders")}
            </Link>
            <Link className="ui-button ui-button-secondary" href="/shop">
              {uiText(locale, "orderSuccess.continueShopping")}
            </Link>
          </div>
        </section>

        {order ? (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
            <section className="space-y-6 rounded-2xl border border-border/80 bg-card p-6 shadow-2xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/70 pb-4">
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {uiText(locale, "orderSuccess.orderSummary")}
                  </span>
                  <h2 className="mt-1 font-mono text-xl font-bold text-foreground">{order.code}</h2>
                </div>
                <StatusBadge tone={orderStatusTone(order.status)}>{readableStatus(order.status)}</StatusBadge>
              </div>

              <div className="grid grid-cols-2 gap-4 rounded-xl border border-border/70 bg-secondary/35 p-4 sm:grid-cols-4">
                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-muted-foreground">{uiText(locale, "orderSuccess.placedAt")}</span>
                  <strong className="block text-xs font-bold text-foreground">{placedAt}</strong>
                </div>
                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-muted-foreground">{uiText(locale, "orderSuccess.totalUnits")}</span>
                  <strong className="block text-sm font-bold text-foreground">{new Intl.NumberFormat(numberLocale).format(totalUnits)}</strong>
                </div>
                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-muted-foreground">{uiText(locale, "orderSuccess.payment")}</span>
                  <StatusBadge tone={paymentStatusTone(order.paymentStatus)}>{readableStatus(order.paymentStatus)}</StatusBadge>
                </div>
                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-muted-foreground">{uiText(locale, "orderSuccess.total")}</span>
                  <strong className="block text-sm font-bold tabular-nums text-[#0e5849] dark:text-emerald-400">
                    {formatMoney(order.grandTotal.toString(), order.currency, numberLocale)}
                  </strong>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-foreground">{uiText(locale, "orderSuccess.items")}</h3>
                  <span className="text-xs text-muted-foreground">
                    {new Intl.NumberFormat(numberLocale).format(order.items.length)} {productLineLabel}
                  </span>
                </div>
                <div className="divide-y divide-border/70 rounded-xl border border-border/70">
                  {order.items.map((item) => (
                    <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm" key={item.id}>
                      <div className="min-w-0">
                        <strong className="block truncate font-semibold text-foreground">{item.productName}</strong>
                        <span className="block text-xs text-muted-foreground">
                          {item.variantName} · {item.sku} · ×{new Intl.NumberFormat(numberLocale).format(item.quantity)}
                        </span>
                      </div>
                      <strong className="shrink-0 font-bold tabular-nums text-foreground">
                        {formatMoney(item.lineTotal.toString(), order.currency, numberLocale)}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <aside className="space-y-5 rounded-2xl border border-border/80 bg-card p-6 shadow-2xs">
              <div className="border-b border-border/70 pb-4">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#0d9488]">
                  {uiText(locale, "orderSuccess.nextEyebrow")}
                </span>
                <h2 className="mt-1 text-lg font-bold text-foreground">{uiText(locale, "orderSuccess.nextTitle")}</h2>
              </div>

              <ol className="space-y-4">
                <li className="flex items-start gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">1</span>
                  <div>
                    <strong className="block text-sm font-semibold text-foreground">{uiText(locale, "orderSuccess.stepReviewTitle")}</strong>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{uiText(locale, "orderSuccess.stepReviewDescription")}</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">2</span>
                  <div>
                    <strong className="block text-sm font-semibold text-foreground">{uiText(locale, "orderSuccess.stepTrackTitle")}</strong>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{uiText(locale, "orderSuccess.stepTrackDescription")}</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">3</span>
                  <div>
                    <strong className="block text-sm font-semibold text-foreground">{uiText(locale, "orderSuccess.stepDeliveryTitle")}</strong>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{uiText(locale, "orderSuccess.stepDeliveryDescription")}</p>
                  </div>
                </li>
              </ol>

              <div className="space-y-2.5 border-t border-border/70 pt-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">{uiText(locale, "orderSuccess.paymentMethod")}</span>
                  <strong className="font-semibold text-foreground">{paymentMethodLabel(locale, order.paymentMethod)}</strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">{uiText(locale, "orderSuccess.shippingMethod")}</span>
                  <strong className="font-semibold text-foreground">
                    {order.shippingMethod
                      ? localizedText(locale, order.shippingMethod.name, order.shippingMethod.nameBn)
                      : uiText(locale, "orderSuccess.shippingPending")}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">{uiText(locale, "orderSuccess.shippingFee")}</span>
                  <strong className="font-semibold tabular-nums text-foreground">
                    {formatMoney(order.shippingTotal.toString(), order.currency, numberLocale)}
                  </strong>
                </div>
              </div>
            </aside>
          </div>
        ) : (
          <section className="mx-auto max-w-xl rounded-2xl border border-border/80 bg-card p-6 text-center shadow-2xs">
            <h2 className="text-lg font-bold text-foreground">{uiText(locale, "orderSuccess.fallbackTitle")}</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">{uiText(locale, "orderSuccess.fallbackDescription")}</p>
          </section>
        )}
      </div>
    </PublicShell>
  );
}
