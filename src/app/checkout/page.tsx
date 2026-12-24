import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Package, ShieldCheck, ShoppingBag, Truck } from "lucide-react";
import {
  CheckoutAddressFields,
  CheckoutLiveProvider,
  CheckoutLiveTotals,
  CheckoutShippingAndCoupon,
  CheckoutSubmitButton,
  type CheckoutAddressOption,
  type CheckoutShippingOption,
} from "@/components/commerce/checkout-interactive";
import { CheckoutPaymentFields } from "@/components/commerce/checkout-payment-fields";
import { PublicShell } from "@/components/layout/public-shell";
import { EmptyState, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { hasVerifiedContact } from "@/lib/auth/session";
import { generateCheckoutKey } from "@/lib/commerce/code";
import { formatMoney, lineTotal, money } from "@/lib/commerce/money";
import { getCart } from "@/lib/commerce/queries";
import { db } from "@/lib/db";
import { getManualPaymentAccounts } from "@/lib/finance/manual-accounts";
import { intlLocale } from "@/lib/i18n/config";
import { localizedOptionalText, localizedText } from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";
import { availablePaymentGatewayProviders } from "@/lib/payments/gateway/config";
import { listActiveRuntimeGateways } from "@/lib/payments/gateway/runtime";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await requireAuthenticatedSession("/checkout");
  const [{ locale }, query] = await Promise.all([getUiPreferences(), searchParams]);
  const numberLocale = intlLocale(locale);

  if (!hasVerifiedContact(session.user)) {
    return (
      <PublicShell>
        <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="space-y-6">
            <PageHeader
              title={uiText(locale, "checkout.verifyTitle")}
              description={uiText(locale, "checkout.verifyDescription")}
            />
            <SectionCard title={uiText(locale, "checkout.verificationRequired")}>
              <Link className="ui-button ui-button-primary" href="/verify?returnTo=/checkout">
                {uiText(locale, "checkout.verifyContact")}
              </Link>
            </SectionCard>
          </div>
        </div>
      </PublicShell>
    );
  }

  const [cart, shipping, savedAddresses] = await Promise.all([
    getCart(session.user.id),
    db.shippingMethod.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { fee: "asc" }],
    }),
    db.commerceAddress.findMany({
      where: { userId: session.user.id },
      orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
      take: 4,
    }),
  ]);

  const items = cart?.items ?? [];
  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = money(
    items.reduce((sum, item) => sum + lineTotal(item.variant.price.toString(), item.quantity), 0),
  );
  const taxTotal = money(
    items.reduce(
      (sum, item) =>
        sum +
        lineTotal(item.variant.price.toString(), item.quantity) *
          (Number(item.variant.product.taxRate) / 100),
      0,
    ),
  );

  if (items.length === 0) {
    return (
      <PublicShell>
        <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="space-y-6">
            <PageHeader
              eyebrow={uiText(locale, "checkout.eyebrow")}
              title={uiText(locale, "checkout.title")}
              description={uiText(locale, "checkout.description")}
              actions={
                <Link className="ui-button ui-button-secondary" href="/cart">
                  {uiText(locale, "checkout.backToCart")}
                </Link>
              }
            />
            {query.error ? <div className="form-alert error">{query.error}</div> : null}
            <SectionCard title={uiText(locale, "cart.section")}>
              <EmptyState
                icon="cart"
                title={uiText(locale, "cart.emptyTitle")}
                description={uiText(locale, "cart.emptyDescription")}
                action={
                  <Link className="ui-button ui-button-primary" href="/shop">
                    {uiText(locale, "cart.browseProducts")}
                  </Link>
                }
              />
            </SectionCard>
          </div>
        </div>
      </PublicShell>
    );
  }

  const [onlineProviders, activeGateways, manualAccounts] = await Promise.all([
    Promise.resolve(availablePaymentGatewayProviders()),
    listActiveRuntimeGateways(),
    getManualPaymentAccounts(),
  ]);
  const canUseOnlineGateway =
    (activeGateways.length > 0 || onlineProviders.length > 0) &&
    Boolean(
      session.user.email &&
        session.user.emailVerifiedAt &&
        session.user.phone &&
        session.user.phoneVerifiedAt,
    );

  const shippingOptions: CheckoutShippingOption[] = shipping.map((method) => ({
    id: method.id,
    label: localizedText(locale, method.name, method.nameBn),
    description: localizedOptionalText(locale, method.description, method.descriptionBn),
    estimatedDays: localizedOptionalText(locale, method.estimatedDays, method.estimatedDaysBn),
    fee: Number(method.fee),
    freeAbove: method.freeAbove == null ? null : Number(method.freeAbove),
  }));

  const addressOptions: CheckoutAddressOption[] = savedAddresses.map((addr) => ({
    id: addr.id,
    label: addr.label,
    recipientName: addr.recipientName,
    phone: addr.phone,
    addressLine1: addr.addressLine1,
    area: addr.area,
    city: addr.city,
    district: addr.district,
    postalCode: addr.postalCode,
    isDefault: addr.isDefault,
  }));

  return (
    <PublicShell>
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-5">
          {/* Top Breadcrumb + Progress Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 shadow-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Link className="inline-flex items-center gap-1 hover:text-foreground" href="/cart">
                  <ArrowLeft className="size-3.5" />
                  <span>{uiText(locale, "checkout.backToCart")}</span>
                </Link>
                <span>/</span>
                <span className="text-foreground">{uiText(locale, "checkout.title")}</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                {uiText(locale, "checkout.title")}
              </h1>
              <p className="text-xs text-muted-foreground">
                {uiText(locale, "checkout.description")}
              </p>
            </div>

            <ol className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <li className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-teal-800 dark:border-teal-800/60 dark:bg-teal-950/60 dark:text-teal-200">
                <span className="inline-flex size-4 items-center justify-center rounded-full bg-teal-700 text-[10px] text-white">
                  1
                </span>
                <span>Shipping</span>
              </li>
              <li className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 text-foreground">
                <span className="inline-flex size-4 items-center justify-center rounded-full bg-foreground/15 text-[10px]">
                  2
                </span>
                <span>Delivery &amp; Promo</span>
              </li>
              <li className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 text-foreground">
                <span className="inline-flex size-4 items-center justify-center rounded-full bg-foreground/15 text-[10px]">
                  3
                </span>
                <span>Payment</span>
              </li>
            </ol>
          </div>

          {query.error ? (
            <div className="form-alert error">{query.error}</div>
          ) : null}

          <CheckoutLiveProvider
            numberLocale={numberLocale}
            shippingOptions={shippingOptions}
            subtotal={subtotal}
            taxTotal={taxTotal}
          >
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
              <div className="min-w-0">
                <form
                  action="/api/commerce/checkout"
                  className="panel-form space-y-5"
                  method="post"
                >
                  <input name="checkoutKey" type="hidden" value={generateCheckoutKey(session.user.id)} />

                  {/* Step 01: Contact & Shipping Address */}
                  <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-2xs sm:p-6">
                    <div className="mb-4 flex items-start gap-3">
                      <span
                        className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 font-mono text-xs font-bold text-[#0e5849] dark:bg-emerald-950/60 dark:text-emerald-300"
                        aria-hidden="true"
                      >
                        01
                      </span>
                      <div>
                        <h3 className="text-base font-bold text-foreground">{uiText(locale, "checkout.contactTitle")}</h3>
                        <p className="text-xs text-muted-foreground">{uiText(locale, "checkout.contactDescription")}</p>
                      </div>
                    </div>

                    <CheckoutAddressFields
                      addresses={addressOptions}
                      defaultEmail={session.user.email ?? ""}
                      defaultName={session.user.name}
                      defaultPhone={session.user.phone ?? ""}
                      labels={{
                        savedAddresses: "Saved delivery addresses",
                        newAddress: "New address",
                        defaultBadge: "Default",
                        recipient: uiText(locale, "checkout.recipient"),
                        phone: uiText(locale, "checkout.phone"),
                        email: uiText(locale, "checkout.email"),
                        city: uiText(locale, "checkout.city"),
                        address: uiText(locale, "checkout.address"),
                        addressPlaceholder: uiText(locale, "checkout.addressPlaceholder"),
                        area: uiText(locale, "checkout.area"),
                        district: uiText(locale, "checkout.district"),
                        postalCode: uiText(locale, "checkout.postalCode"),
                      }}
                    />
                  </section>

                  {/* Step 02: Delivery Options & Coupon */}
                  <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-2xs sm:p-6">
                    <div className="mb-4 flex items-start gap-3">
                      <span
                        className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 font-mono text-xs font-bold text-[#0e5849] dark:bg-emerald-950/60 dark:text-emerald-300"
                        aria-hidden="true"
                      >
                        02
                      </span>
                      <div>
                        <h3 className="text-base font-bold text-foreground">{uiText(locale, "checkout.deliveryTitle")}</h3>
                        <p className="text-xs text-muted-foreground">{uiText(locale, "checkout.deliveryDescription")}</p>
                      </div>
                    </div>

                    <CheckoutShippingAndCoupon
                      couponLabel={uiText(locale, "checkout.coupon")}
                      optionalLabel={uiText(locale, "checkout.optional")}
                      shippingLabel={uiText(locale, "checkout.shipping")}
                    />
                  </section>

                  {/* Step 03: Payment Method & Active Gateways */}
                  <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-2xs sm:p-6">
                    <div className="mb-4 flex items-start gap-3">
                      <span
                        className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 font-mono text-xs font-bold text-[#0e5849] dark:bg-emerald-950/60 dark:text-emerald-300"
                        aria-hidden="true"
                      >
                        03
                      </span>
                      <div>
                        <h3 className="text-base font-bold text-foreground">{uiText(locale, "checkout.paymentTitle")}</h3>
                        <p className="text-xs text-muted-foreground">{uiText(locale, "checkout.paymentDescription")}</p>
                      </div>
                    </div>

                    <CheckoutPaymentFields
                      activeGateways={activeGateways}
                      canUseOnlineGateway={canUseOnlineGateway}
                      labels={{
                        paymentOption: uiText(locale, "checkout.paymentOption"),
                        cod: uiText(locale, "checkout.cod"),
                        onlinePayment: uiText(locale, "checkout.onlinePayment"),
                        codHint: uiText(locale, "checkout.codHint"),
                        onlineHint: uiText(locale, "checkout.onlineHint"),
                      }}
                      manualAccounts={manualAccounts}
                      onlineProviders={onlineProviders}
                    />
                  </section>

                  {/* Order Note */}
                  <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-2xs sm:p-6">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-foreground">
                        {uiText(locale, "checkout.orderNote")}
                      </span>
                      <textarea
                        name="customerNote"
                        placeholder={uiText(locale, "checkout.orderNotePlaceholder")}
                        rows={2}
                      />
                    </label>
                  </section>

                  {/* Submit Bar */}
                  <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border/80 bg-card p-5 shadow-2xs sm:flex-row sm:items-center sm:p-6">
                    <div className="space-y-1 text-xs text-muted-foreground">
                      {!canUseOnlineGateway ? <p>{uiText(locale, "checkout.gatewayNote")}</p> : null}
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="size-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                        <span>{uiText(locale, "checkout.submitProtection")}</span>
                      </span>
                    </div>

                    <CheckoutSubmitButton
                      disabled={!items.length || !shipping.length}
                      placeOrderLabel={uiText(locale, "checkout.placeOrder")}
                    />
                  </div>
                </form>
              </div>

              {/* Sticky Order Summary Sidebar */}
              <aside className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm lg:sticky lg:top-24 sm:p-6">
                <div className="flex items-start justify-between gap-2 border-b border-border/70 pb-3.5">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                      {uiText(locale, "checkout.eyebrow")}
                    </span>
                    <h2 className="text-base font-bold text-foreground">
                      {uiText(locale, "checkout.summary")}
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-foreground">
                    <ShoppingBag className="size-3" />
                    {new Intl.NumberFormat(numberLocale).format(totalUnits)}
                  </span>
                </div>

                <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                  {items.map((item) => {
                    const productName = localizedText(
                      locale,
                      item.variant.product.name,
                      item.variant.product.nameBn,
                    );
                    const variantName = localizedText(locale, item.variant.name, item.variant.nameBn);
                    const thumbUrl = item.variant.product.images[0]?.url;
                    return (
                      <div
                        className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-secondary/35 p-2.5"
                        key={item.id}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-card">
                            {thumbUrl ? (
                              <Image
                                alt={productName}
                                className="size-full object-cover"
                                height={44}
                                src={thumbUrl}
                                unoptimized
                                width={44}
                              />
                            ) : (
                              <Package className="size-4 text-muted-foreground" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <strong className="block truncate text-xs font-semibold text-foreground">
                              {productName}
                            </strong>
                            <span className="block truncate text-[11px] text-muted-foreground">
                              {variantName} · ×{new Intl.NumberFormat(numberLocale).format(item.quantity)}
                            </span>
                          </div>
                        </div>
                        <strong className="shrink-0 text-xs font-bold tabular-nums text-foreground">
                          {formatMoney(
                            lineTotal(item.variant.price.toString(), item.quantity),
                            "BDT",
                            numberLocale,
                          )}
                        </strong>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl border border-border/70 bg-secondary/30 px-3 py-2">
                    <span className="block text-[10px] font-medium text-muted-foreground">
                      {uiText(locale, "checkout.units")}
                    </span>
                    <strong className="text-sm font-bold tabular-nums text-foreground">
                      {new Intl.NumberFormat(numberLocale).format(totalUnits)}
                    </strong>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-secondary/30 px-3 py-2">
                    <span className="block text-[10px] font-medium text-muted-foreground">
                      {uiText(locale, "checkout.productLines")}
                    </span>
                    <strong className="text-sm font-bold tabular-nums text-foreground">
                      {new Intl.NumberFormat(numberLocale).format(items.length)}
                    </strong>
                  </div>
                </div>

                <CheckoutLiveTotals
                  deliveryLabel={uiText(locale, "checkout.shipping")}
                  discountLabel="Coupon discount"
                  subtotalLabel={uiText(locale, "cart.subtotal")}
                  taxLabel="Estimated tax"
                  totalLabel="Total payable"
                />

                <div className="flex items-start gap-2 rounded-xl border border-border/70 bg-secondary/35 p-3 text-[11px] text-muted-foreground">
                  <Truck className="mt-0.5 size-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                  <p>{uiText(locale, "checkout.finalNote")}</p>
                </div>
              </aside>
            </div>
          </CheckoutLiveProvider>
        </div>
      </div>
    </PublicShell>
  );
}
