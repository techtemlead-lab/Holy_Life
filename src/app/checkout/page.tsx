import Link from "next/link";
import { CheckoutPaymentFields } from "@/components/commerce/checkout-payment-fields";
import { PublicShell } from "@/components/layout/public-shell";
import { EmptyState, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { hasVerifiedContact } from "@/lib/auth/session";
import { generateCheckoutKey } from "@/lib/commerce/code";
import { formatMoney, lineTotal } from "@/lib/commerce/money";
import { getCart } from "@/lib/commerce/queries";
import { db } from "@/lib/db";
import { intlLocale } from "@/lib/i18n/config";
import { localizedText } from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";
import { availablePaymentGatewayProviders } from "@/lib/payments/gateway/config";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await requireAuthenticatedSession("/checkout");
  const [{ locale }, query] = await Promise.all([getUiPreferences(), searchParams]);
  const numberLocale = intlLocale(locale);

  if (!hasVerifiedContact(session.user)) {
    return (
      <PublicShell>
        <div className="public-container commerce-public-account-page">
          <div className="dashboard-page commerce-dashboard-page">
            <PageHeader title={uiText(locale, "checkout.verifyTitle")} description={uiText(locale, "checkout.verifyDescription")} />
            <SectionCard title={uiText(locale, "checkout.verificationRequired")}>
              <Link className="ui-button ui-button-primary" href="/verify?returnTo=/checkout">{uiText(locale, "checkout.verifyContact")}</Link>
            </SectionCard>
          </div>
        </div>
      </PublicShell>
    );
  }

  const [cart, shipping] = await Promise.all([
    getCart(session.user.id),
    db.shippingMethod.findMany({ where: { isActive: true }, orderBy: [{ displayOrder: "asc" }, { fee: "asc" }] }),
  ]);
  const items = cart?.items ?? [];
  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + lineTotal(item.variant.price.toString(), item.quantity), 0);

  if (items.length === 0) {
    return (
      <PublicShell>
        <div className="public-container commerce-public-account-page commerce-checkout-page">
          <div className="dashboard-page commerce-dashboard-page">
            <PageHeader
              eyebrow={uiText(locale, "checkout.eyebrow")}
              title={uiText(locale, "checkout.title")}
              description={uiText(locale, "checkout.description")}
              actions={<Link className="ui-button ui-button-secondary" href="/cart">{uiText(locale, "checkout.backToCart")}</Link>}
            />
            {query.error ? <div className="form-alert error commerce-checkout-alert">{query.error}</div> : null}
            <SectionCard className="commerce-checkout-card" title={uiText(locale, "cart.section")}>
              <EmptyState
                icon="cart"
                title={uiText(locale, "cart.emptyTitle")}
                description={uiText(locale, "cart.emptyDescription")}
                action={<Link className="ui-button ui-button-primary" href="/shop">{uiText(locale, "cart.browseProducts")}</Link>}
              />
            </SectionCard>
          </div>
        </div>
      </PublicShell>
    );
  }

  const onlineProviders = availablePaymentGatewayProviders();
  const canUseOnlineGateway = onlineProviders.length > 0 && Boolean(session.user.email && session.user.emailVerifiedAt && session.user.phone && session.user.phoneVerifiedAt);

  return (
    <PublicShell>
      <div className="public-container commerce-public-account-page commerce-checkout-page">
        <div className="dashboard-page commerce-dashboard-page">
          <PageHeader
            eyebrow={uiText(locale, "checkout.eyebrow")}
            title={uiText(locale, "checkout.title")}
            description={uiText(locale, "checkout.description")}
            actions={<Link className="ui-button ui-button-secondary" href="/cart">{uiText(locale, "checkout.backToCart")}</Link>}
          />
          {query.error ? <div className="form-alert error commerce-checkout-alert">{query.error}</div> : null}

          <div className="commerce-checkout-layout commerce-checkout-layout-polished">
            <SectionCard
              className="commerce-checkout-card"
              title={uiText(locale, "checkout.details")}
              description={uiText(locale, "checkout.detailsDescription")}
            >
              <form action="/api/commerce/checkout" className="panel-form commerce-checkout-form" method="post">
                <input name="checkoutKey" type="hidden" value={generateCheckoutKey(session.user.id)} />

                <section className="commerce-checkout-section">
                  <div className="commerce-checkout-section-heading">
                    <span aria-hidden="true">01</span>
                    <div>
                      <h3>{uiText(locale, "checkout.contactTitle")}</h3>
                      <p>{uiText(locale, "checkout.contactDescription")}</p>
                    </div>
                  </div>
                  <div className="form-grid two commerce-checkout-fields">
                    <label>{uiText(locale, "checkout.recipient")}<input autoComplete="name" name="customerName" required defaultValue={session.user.name} /></label>
                    <label>{uiText(locale, "checkout.phone")}<input autoComplete="tel" name="customerPhone" required defaultValue={session.user.phone ?? ""} /></label>
                    <label>{uiText(locale, "checkout.email")}<input autoComplete="email" name="customerEmail" type="email" defaultValue={session.user.email ?? ""} /></label>
                    <label>{uiText(locale, "checkout.city")}<input autoComplete="address-level2" name="city" required defaultValue="Dhaka" /></label>
                    <label className="span-2">{uiText(locale, "checkout.address")}<input autoComplete="street-address" name="addressLine1" required placeholder={uiText(locale, "checkout.addressPlaceholder")} /></label>
                    <label>{uiText(locale, "checkout.area")}<input name="area" /></label>
                    <label>{uiText(locale, "checkout.district")}<input autoComplete="address-level1" name="district" /></label>
                    <label>{uiText(locale, "checkout.postalCode")}<input autoComplete="postal-code" name="postalCode" /></label>
                  </div>
                </section>

                <section className="commerce-checkout-section">
                  <div className="commerce-checkout-section-heading">
                    <span aria-hidden="true">02</span>
                    <div>
                      <h3>{uiText(locale, "checkout.deliveryTitle")}</h3>
                      <p>{uiText(locale, "checkout.deliveryDescription")}</p>
                    </div>
                  </div>
                  <div className="form-grid two commerce-checkout-fields commerce-checkout-delivery-fields">
                    <label>
                      {uiText(locale, "checkout.shipping")}
                      <select name="shippingMethodId" required>
                        {shipping.map((method) => (
                          <option key={method.id} value={method.id}>
                            {localizedText(locale, method.name, method.nameBn)} · {formatMoney(method.fee.toString(), "BDT", numberLocale)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>{uiText(locale, "checkout.coupon")}<input name="couponCode" placeholder={uiText(locale, "checkout.optional")} /></label>
                  </div>
                </section>

                <section className="commerce-checkout-section">
                  <div className="commerce-checkout-section-heading">
                    <span aria-hidden="true">03</span>
                    <div>
                      <h3>{uiText(locale, "checkout.paymentTitle")}</h3>
                      <p>{uiText(locale, "checkout.paymentDescription")}</p>
                    </div>
                  </div>
                  <CheckoutPaymentFields
                    canUseOnlineGateway={canUseOnlineGateway}
                    onlineProviders={onlineProviders}
                    labels={{
                      paymentOption: uiText(locale, "checkout.paymentOption"),
                      cod: uiText(locale, "checkout.cod"),
                      manualPayment: uiText(locale, "checkout.manualPayment"),
                      onlinePayment: uiText(locale, "checkout.onlinePayment"),
                      manualChannel: uiText(locale, "checkout.manualChannel"),
                      bankTransfer: uiText(locale, "checkout.bankTransfer"),
                      other: uiText(locale, "checkout.other"),
                      paymentReference: uiText(locale, "checkout.paymentReference"),
                      paymentReferencePlaceholder: uiText(locale, "checkout.paymentReferencePlaceholder"),
                      codHint: uiText(locale, "checkout.codHint"),
                      manualHint: uiText(locale, "checkout.manualHint"),
                      onlineHint: uiText(locale, "checkout.onlineHint"),
                    }}
                  />
                </section>

                <section className="commerce-checkout-section commerce-checkout-note-section">
                  <label className="commerce-checkout-note-label">
                    {uiText(locale, "checkout.orderNote")}
                    <textarea name="customerNote" rows={3} placeholder={uiText(locale, "checkout.orderNotePlaceholder")} />
                  </label>
                </section>

                <div className="commerce-checkout-submit-row">
                  <div className="commerce-checkout-submit-copy">
                    {!canUseOnlineGateway ? <p>{uiText(locale, "checkout.gatewayNote")}</p> : null}
                    <span>{uiText(locale, "checkout.submitProtection")}</span>
                  </div>
                  <button className="ui-button ui-button-primary commerce-checkout-submit" disabled={!items.length || !shipping.length} type="submit">
                    {uiText(locale, "checkout.placeOrder")}
                  </button>
                </div>
              </form>
            </SectionCard>

            <aside className="commerce-order-summary commerce-checkout-summary">
              <div className="commerce-checkout-summary-heading">
                <span>{uiText(locale, "checkout.eyebrow")}</span>
                <h2>{uiText(locale, "checkout.summary")}</h2>
              </div>

              <div className="commerce-checkout-summary-products">
                {items.map((item) => {
                  const productName = localizedText(locale, item.variant.product.name, item.variant.product.nameBn);
                  const variantName = localizedText(locale, item.variant.name, item.variant.nameBn);
                  return (
                    <div className="commerce-checkout-summary-product" key={item.id}>
                      <div>
                        <strong>{productName}</strong>
                        <span>{variantName} · ×{new Intl.NumberFormat(numberLocale).format(item.quantity)}</span>
                      </div>
                      <strong>{formatMoney(lineTotal(item.variant.price.toString(), item.quantity), "BDT", numberLocale)}</strong>
                    </div>
                  );
                })}
              </div>

              <div className="commerce-checkout-summary-metric">
                <span>{uiText(locale, "checkout.units")}</span>
                <strong>{new Intl.NumberFormat(numberLocale).format(totalUnits)}</strong>
              </div>
              <div className="commerce-checkout-summary-metric">
                <span>{uiText(locale, "checkout.productLines")}</span>
                <strong>{new Intl.NumberFormat(numberLocale).format(items.length)}</strong>
              </div>
              <div className="commerce-checkout-summary-total">
                <span>{uiText(locale, "cart.subtotal")}</span>
                <strong>{formatMoney(subtotal, "BDT", numberLocale)}</strong>
              </div>
              <p>{uiText(locale, "checkout.finalNote")}</p>
            </aside>
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
