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
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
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
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <SectionCard
            title={uiText(locale, "cart.items")}
            description={totalUnitsLabel}
          >
            <div className="divide-y divide-border/70">
              {items.map((item) => {
                const image = item.variant.product.images[0];
                const productName = localizedText(locale, item.variant.product.name, item.variant.product.nameBn);
                const variantName = localizedText(locale, item.variant.name, item.variant.nameBn);
                const imageAlt = image ? localizedText(locale, image.altText ?? productName, image.altTextBn, productName) : productName;
                const itemTotal = lineTotal(item.variant.price.toString(), item.quantity);
                return (
                  <article
                    className="grid grid-cols-[84px_minmax(0,1fr)] gap-4 py-4 first:pt-0 last:pb-0 sm:grid-cols-[96px_minmax(0,1fr)_auto] sm:items-center"
                    key={item.id}
                  >
                    <Link
                      className="flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-border bg-secondary/40 text-sm font-bold text-muted-foreground"
                      href={`/shop/${item.variant.product.slug}`}
                    >
                      {image ? <img alt={imageAlt} className="h-full w-full object-cover" src={image.url} /> : <span>HL</span>}
                    </Link>
                    <div className="min-w-0 space-y-1">
                      <Link className="hover:text-[#0d9488]" href={`/shop/${item.variant.product.slug}`}>
                        <h3 className="truncate text-sm font-bold text-foreground sm:text-base">{productName}</h3>
                      </Link>
                      <p className="text-xs text-muted-foreground">{variantName} · {item.variant.sku}</p>
                      <span className="block text-xs text-muted-foreground">
                        {uiText(locale, "cart.unitPrice")} ·{" "}
                        <strong className="font-semibold text-foreground">{formatMoney(item.variant.price.toString(), "BDT", numberLocale)}</strong>
                      </span>
                    </div>
                    <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 sm:col-span-1 sm:flex-col sm:items-end">
                      <div className="text-left sm:text-right">
                        <span className="block text-[11px] uppercase tracking-wider text-muted-foreground">{uiText(locale, "cart.lineTotal")}</span>
                        <strong className="text-base font-bold tabular-nums text-foreground">{formatMoney(itemTotal, "BDT", numberLocale)}</strong>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <form action="/api/commerce/cart/update" method="post" className="flex items-center gap-2">
                          <input name="itemId" type="hidden" value={item.id} />
                          <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                            <span>{uiText(locale, "cart.quantity")}</span>
                            <input
                              className="h-8 w-16 rounded-lg border border-input bg-background px-2 text-center text-xs font-semibold text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
                              max="100"
                              min="1"
                              name="quantity"
                              type="number"
                              defaultValue={item.quantity}
                            />
                          </label>
                          <button className="ui-button ui-button-secondary h-8 rounded-lg px-3 text-xs" type="submit">{uiText(locale, "cart.update")}</button>
                        </form>
                        <form action="/api/commerce/cart/update" method="post">
                          <input name="itemId" type="hidden" value={item.id} />
                          <input name="quantity" type="hidden" value="0" />
                          <button
                            className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                            type="submit"
                          >
                            {uiText(locale, "cart.remove")}
                          </button>
                        </form>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </SectionCard>
          <aside className="space-y-4 rounded-2xl border border-border/80 bg-card p-6 shadow-sm lg:sticky lg:top-24">
            <div className="border-b border-border/70 pb-3">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#0d9488]">{uiText(locale, "cart.eyebrow")}</span>
              <h2 className="mt-1 text-lg font-bold text-foreground">{uiText(locale, "cart.orderSummary")}</h2>
            </div>
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>{uiText(locale, "cart.totalItems")}</span>
              <strong className="font-semibold text-foreground">{new Intl.NumberFormat(numberLocale).format(totalUnits)}</strong>
            </div>
            <div className="flex items-center justify-between border-t border-border/70 pt-3 text-base">
              <span className="font-semibold text-foreground">{uiText(locale, "cart.subtotal")}</span>
              <strong className="text-lg font-bold tabular-nums text-[#0e5849] dark:text-emerald-400">{formatMoney(subtotal, "BDT", numberLocale)}</strong>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{uiText(locale, "cart.checkoutNote")}</p>
            <Link className="ui-button ui-button-primary flex h-11 w-full items-center justify-center rounded-xl text-sm font-semibold" href="/checkout">
              {uiText(locale, "cart.proceed")}
            </Link>
            <Link className="block text-center text-xs font-semibold text-[#0e5849] transition hover:underline dark:text-emerald-400" href="/shop">
              {uiText(locale, "cart.continueShopping")} →
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
