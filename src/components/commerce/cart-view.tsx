/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { EmptyState, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { formatMoney, lineTotal } from "@/lib/commerce/money";
import { getCart } from "@/lib/commerce/queries";
import { intlLocale } from "@/lib/i18n/config";
import { localizedText } from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";

export async function CartView({ userId, error, success }: { userId: string; error?: string; success?: string }) {
  const [{ locale }, cart] = await Promise.all([getUiPreferences(), getCart(userId)]);
  const numberLocale = intlLocale(locale);
  const items = cart?.items ?? [];
  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + lineTotal(item.variant.price.toString(), item.quantity), 0);
  const totalUnitsLabel = locale === "bn"
    ? `${new Intl.NumberFormat(numberLocale).format(totalUnits)} ${uiText(locale, "cart.totalItems")}`
    : `${new Intl.NumberFormat(numberLocale).format(totalUnits)} ${totalUnits === 1 ? "item" : uiText(locale, "cart.totalItems")}`;

  return (
    <div className="dashboard-page commerce-dashboard-page">
      <PageHeader
        eyebrow={uiText(locale, "cart.eyebrow")}
        title={uiText(locale, "cart.title")}
        description={uiText(locale, "cart.description")}
        actions={<Link className="ui-button ui-button-secondary" href="/shop">{uiText(locale, "cart.continueShopping")}</Link>}
      />
      {error ? <div className="form-alert error">{error}</div> : null}
      {success ? <div className="form-alert success">{success}</div> : null}
      {items.length === 0 ? (
        <SectionCard title={uiText(locale, "cart.section")}>
          <EmptyState
            icon="cart"
            title={uiText(locale, "cart.emptyTitle")}
            description={uiText(locale, "cart.emptyDescription")}
            action={<Link className="ui-button ui-button-primary" href="/shop">{uiText(locale, "cart.browseProducts")}</Link>}
          />
        </SectionCard>
      ) : (
        <div className="commerce-cart-layout commerce-cart-layout-polished">
          <SectionCard
            className="commerce-cart-card"
            title={uiText(locale, "cart.items")}
            description={totalUnitsLabel}
          >
            <div className="commerce-cart-items">
              {items.map((item) => {
                const image = item.variant.product.images[0];
                const productName = localizedText(locale, item.variant.product.name, item.variant.product.nameBn);
                const variantName = localizedText(locale, item.variant.name, item.variant.nameBn);
                const imageAlt = image ? localizedText(locale, image.altText ?? productName, image.altTextBn, productName) : productName;
                const itemTotal = lineTotal(item.variant.price.toString(), item.quantity);
                return (
                  <article className="commerce-cart-item commerce-cart-item-polished" key={item.id}>
                    <Link className="commerce-cart-image" href={`/shop/${item.variant.product.slug}`}>
                      {image ? <img alt={imageAlt} src={image.url} /> : <span>HL</span>}
                    </Link>
                    <div className="commerce-cart-product-copy">
                      <Link href={`/shop/${item.variant.product.slug}`}><h3>{productName}</h3></Link>
                      <p>{variantName} · {item.variant.sku}</p>
                      <span className="commerce-cart-unit-price">
                        {uiText(locale, "cart.unitPrice")} · <strong>{formatMoney(item.variant.price.toString(), "BDT", numberLocale)}</strong>
                      </span>
                    </div>
                    <div className="commerce-cart-line-total">
                      <span>{uiText(locale, "cart.lineTotal")}</span>
                      <strong>{formatMoney(itemTotal, "BDT", numberLocale)}</strong>
                    </div>
                    <div className="commerce-cart-controls">
                      <form action="/api/commerce/cart/update" method="post" className="commerce-quantity-form commerce-quantity-form-polished">
                        <input name="itemId" type="hidden" value={item.id} />
                        <label>
                          {uiText(locale, "cart.quantity")}
                          <input max="100" min="1" name="quantity" type="number" defaultValue={item.quantity} />
                        </label>
                        <button className="ui-button ui-button-secondary" type="submit">{uiText(locale, "cart.update")}</button>
                      </form>
                      <form action="/api/commerce/cart/update" method="post" className="commerce-cart-remove-form">
                        <input name="itemId" type="hidden" value={item.id} />
                        <input name="quantity" type="hidden" value="0" />
                        <button className="commerce-cart-remove" type="submit">{uiText(locale, "cart.remove")}</button>
                      </form>
                    </div>
                  </article>
                );
              })}
            </div>
          </SectionCard>
          <aside className="commerce-order-summary commerce-cart-summary">
            <div className="commerce-cart-summary-heading">
              <span>{uiText(locale, "cart.eyebrow")}</span>
              <h2>{uiText(locale, "cart.orderSummary")}</h2>
            </div>
            <div><span>{uiText(locale, "cart.totalItems")}</span><strong>{new Intl.NumberFormat(numberLocale).format(totalUnits)}</strong></div>
            <div className="commerce-cart-summary-total"><span>{uiText(locale, "cart.subtotal")}</span><strong>{formatMoney(subtotal, "BDT", numberLocale)}</strong></div>
            <p>{uiText(locale, "cart.checkoutNote")}</p>
            <Link className="ui-button ui-button-primary commerce-cart-checkout-button" href="/checkout">{uiText(locale, "cart.proceed")}</Link>
            <Link className="commerce-cart-continue-link" href="/shop">{uiText(locale, "cart.continueShopping")} →</Link>
          </aside>
        </div>
      )}
    </div>
  );
}
