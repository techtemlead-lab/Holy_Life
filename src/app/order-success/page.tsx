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
      <div className="public-container commerce-order-success-page">
        <section className="commerce-order-success-hero">
          <span className="commerce-order-success-mark" aria-hidden="true">✓</span>
          <span className="commerce-order-success-eyebrow">{uiText(locale, "orderSuccess.eyebrow")}</span>
          <h1>{order ? uiText(locale, "orderSuccess.thankYou").replace("{name}", order.customerName) : uiText(locale, "orderSuccess.submitted")}</h1>
          <p>
            {order
              ? uiText(locale, "orderSuccess.description").replace("{code}", order.code)
              : uiText(locale, "orderSuccess.fallbackDescription")}
          </p>
          <div className="commerce-success-actions commerce-order-success-actions">
            {order ? (
              <Link
                className="ui-button ui-button-primary"
                href={`/dashboard/shopping/orders/detail?code=${encodeURIComponent(order.code)}#tracking`}
              >
                {locale === "bn" ? "অর্ডার ট্র্যাক করুন" : "Track order"}
              </Link>
            ) : null}
            <Link className={order ? "ui-button ui-button-secondary" : "ui-button ui-button-primary"} href="/dashboard/shopping/orders">{uiText(locale, "orderSuccess.viewOrders")}</Link>
            <Link className="ui-button ui-button-secondary" href="/shop">{uiText(locale, "orderSuccess.continueShopping")}</Link>
          </div>
        </section>

        {order ? (
          <div className="commerce-order-success-grid">
            <section className="commerce-order-success-card commerce-order-success-overview">
              <div className="commerce-order-success-card-heading">
                <div>
                  <span>{uiText(locale, "orderSuccess.orderSummary")}</span>
                  <h2>{order.code}</h2>
                </div>
                <StatusBadge tone={orderStatusTone(order.status)}>{readableStatus(order.status)}</StatusBadge>
              </div>

              <div className="commerce-order-success-metrics">
                <div>
                  <span>{uiText(locale, "orderSuccess.placedAt")}</span>
                  <strong>{placedAt}</strong>
                </div>
                <div>
                  <span>{uiText(locale, "orderSuccess.totalUnits")}</span>
                  <strong>{new Intl.NumberFormat(numberLocale).format(totalUnits)}</strong>
                </div>
                <div>
                  <span>{uiText(locale, "orderSuccess.payment")}</span>
                  <StatusBadge tone={paymentStatusTone(order.paymentStatus)}>{readableStatus(order.paymentStatus)}</StatusBadge>
                </div>
                <div>
                  <span>{uiText(locale, "orderSuccess.total")}</span>
                  <strong>{formatMoney(order.grandTotal.toString(), order.currency, numberLocale)}</strong>
                </div>
              </div>

              <div className="commerce-order-success-items">
                <div className="commerce-order-success-subheading">
                  <h3>{uiText(locale, "orderSuccess.items")}</h3>
                  <span>{new Intl.NumberFormat(numberLocale).format(order.items.length)} {productLineLabel}</span>
                </div>
                {order.items.map((item) => (
                  <div className="commerce-order-success-item" key={item.id}>
                    <div>
                      <strong>{item.productName}</strong>
                      <span>{item.variantName} · {item.sku} · ×{new Intl.NumberFormat(numberLocale).format(item.quantity)}</span>
                    </div>
                    <strong>{formatMoney(item.lineTotal.toString(), order.currency, numberLocale)}</strong>
                  </div>
                ))}
              </div>
            </section>

            <aside className="commerce-order-success-card commerce-order-next-card">
              <div className="commerce-order-success-card-heading commerce-order-next-heading">
                <div>
                  <span>{uiText(locale, "orderSuccess.nextEyebrow")}</span>
                  <h2>{uiText(locale, "orderSuccess.nextTitle")}</h2>
                </div>
              </div>

              <ol className="commerce-order-next-steps">
                <li>
                  <span>1</span>
                  <div><strong>{uiText(locale, "orderSuccess.stepReviewTitle")}</strong><p>{uiText(locale, "orderSuccess.stepReviewDescription")}</p></div>
                </li>
                <li>
                  <span>2</span>
                  <div><strong>{uiText(locale, "orderSuccess.stepTrackTitle")}</strong><p>{uiText(locale, "orderSuccess.stepTrackDescription")}</p></div>
                </li>
                <li>
                  <span>3</span>
                  <div><strong>{uiText(locale, "orderSuccess.stepDeliveryTitle")}</strong><p>{uiText(locale, "orderSuccess.stepDeliveryDescription")}</p></div>
                </li>
              </ol>

              <div className="commerce-order-success-delivery">
                <div>
                  <span>{uiText(locale, "orderSuccess.paymentMethod")}</span>
                  <strong>{paymentMethodLabel(locale, order.paymentMethod)}</strong>
                </div>
                <div>
                  <span>{uiText(locale, "orderSuccess.shippingMethod")}</span>
                  <strong>
                    {order.shippingMethod
                      ? localizedText(locale, order.shippingMethod.name, order.shippingMethod.nameBn)
                      : uiText(locale, "orderSuccess.shippingPending")}
                  </strong>
                </div>
                <div>
                  <span>{uiText(locale, "orderSuccess.shippingFee")}</span>
                  <strong>{formatMoney(order.shippingTotal.toString(), order.currency, numberLocale)}</strong>
                </div>
              </div>
            </aside>
          </div>
        ) : (
          <section className="commerce-order-success-card commerce-order-success-fallback">
            <h2>{uiText(locale, "orderSuccess.fallbackTitle")}</h2>
            <p>{uiText(locale, "orderSuccess.fallbackDescription")}</p>
          </section>
        )}
      </div>
    </PublicShell>
  );
}
