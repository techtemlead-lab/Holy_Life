import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  FileText,
  ShieldCheck,
  ShoppingBag,
  Star,
} from "lucide-react";
import { ProductCard } from "@/components/commerce/product-card";
import {
  ProductDetailGallery,
  ProductVariantPicker,
} from "@/components/commerce/product-detail-interactive";
import { SaveButton } from "@/components/dashboard/save-button";
import { PublicShell } from "@/components/layout/public-shell";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { getCurrentSession } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { getStoreProduct, listStoreProducts } from "@/lib/commerce/queries";
import { availableStock } from "@/lib/commerce/stock";
import { isSavedItem } from "@/lib/dashboard/queries";
import { db } from "@/lib/db";
import { intlLocale } from "@/lib/i18n/config";
import { localizedOptionalText, localizedText } from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";
import { listActiveRuntimeGateways } from "@/lib/payments/gateway/runtime";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getStoreProduct(slug);
  if (!product) return { title: "Product" };
  return {
    title: product.name,
    description: product.shortDescription ?? product.description?.slice(0, 160) ?? undefined,
  };
}

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [{ slug }, query, session, preferences] = await Promise.all([
    params,
    searchParams,
    getCurrentSession(),
    getUiPreferences(),
  ]);
  const { locale } = preferences;
  const isBn = locale === "bn";
  const numberLocale = intlLocale(locale);
  const formatCount = (value: number) => new Intl.NumberFormat(numberLocale).format(value);

  const product = await getStoreProduct(slug);
  if (!product) notFound();

  const [saved, sameCategoryProducts, activeGateways, shippingMethods] = await Promise.all([
    session ? isSavedItem(session.user.id, "PRODUCT", product.id) : Promise.resolve(false),
    listStoreProducts({ category: product.category.slug }).catch(() => []),
    listActiveRuntimeGateways().catch(() => []),
    db.shippingMethod
      .findMany({
        where: { isActive: true },
        orderBy: [{ displayOrder: "asc" }, { fee: "asc" }],
      })
      .catch(() => []),
  ]);

  let relatedProducts = sameCategoryProducts
    .filter((item) => item.id !== product.id)
    .slice(0, 4);
  if (relatedProducts.length < 4) {
    const featuredFallback = await listStoreProducts({ featured: true }).catch(() => []);
    const seen = new Set([product.id, ...relatedProducts.map((p) => p.id)]);
    for (const item of featuredFallback) {
      if (seen.has(item.id)) continue;
      relatedProducts.push(item);
      seen.add(item.id);
      if (relatedProducts.length >= 4) break;
    }
  }
  relatedProducts = relatedProducts.slice(0, 4);

  const productName = localizedText(locale, product.name, product.nameBn);
  const productDescription =
    localizedOptionalText(locale, product.description, product.descriptionBn) ??
    localizedOptionalText(locale, product.shortDescription, product.shortDescriptionBn);
  const productShort = localizedOptionalText(
    locale,
    product.shortDescription,
    product.shortDescriptionBn,
  );
  const categoryName = localizedText(locale, product.category.name, product.category.nameBn);
  const brandName = product.brand ? localizedText(locale, product.brand.name, product.brand.nameBn) : null;

  const galleryImages = product.images.map((img) => ({
    id: img.id,
    url: img.url,
    alt: localizedOptionalText(locale, img.altText, img.altTextBn) ?? productName,
  }));

  const serializedVariants = product.variants.map((variant) => ({
    id: variant.id,
    name: localizedText(locale, variant.name, variant.nameBn),
    sku: variant.sku,
    price: Number(variant.price),
    compareAtPrice: variant.compareAtPrice ? Number(variant.compareAtPrice) : null,
    stock: availableStock(variant.stockOnHand, variant.reservedStock),
  }));

  const primaryVariant = serializedVariants[0];
  const totalAvailableStock = serializedVariants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);
  const anyInStock = serializedVariants.some((v) => v.stock > 0);
  const primarySavings =
    primaryVariant?.compareAtPrice && primaryVariant.compareAtPrice > primaryVariant.price
      ? primaryVariant.compareAtPrice - primaryVariant.price
      : 0;
  const primarySavingsPct =
    primaryVariant?.compareAtPrice && primaryVariant.compareAtPrice > primaryVariant.price
      ? Math.round((primarySavings / primaryVariant.compareAtPrice) * 100)
      : 0;

  const gatewayNames = activeGateways.map((g) => g.name);
  const paymentChipLabel = gatewayNames.length
    ? gatewayNames.slice(0, 2).join(" · ")
    : isBn
      ? "অনলাইন পেমেন্ট"
      : "Online Checkout";
  const paymentSpecValue = gatewayNames.length
    ? gatewayNames.join(", ")
    : isBn
      ? "চেকআউটে দেখুন"
      : "Shown at checkout";

  const firstShipping = shippingMethods[0] ?? null;
  const shippingChipLabel = firstShipping
    ? isBn
      ? `${formatMoney(firstShipping.fee.toString(), "BDT", numberLocale)} থেকে ডেলিভারি`
      : `From ${formatMoney(firstShipping.fee.toString(), "BDT", numberLocale)}`
    : isBn
      ? "ইনভয়েস সহ ডেলিভারি"
      : "Fast Delivery";
  const shippingSpecLines = shippingMethods.map((m) => {
    const days = localizedOptionalText(locale, m.estimatedDays, m.estimatedDaysBn);
    return `${localizedText(locale, m.name, m.nameBn)} — ${formatMoney(m.fee.toString(), "BDT", numberLocale)}${days ? ` (${days})` : ""}`;
  });

  const specRows: Array<{ label: string; value: string; lines?: string[] }> = [
    { label: isBn ? "বিভাগ" : "Category", value: categoryName },
    ...(brandName ? [{ label: isBn ? "ব্র্যান্ড" : "Brand", value: brandName }] : []),
    ...(primaryVariant
      ? [
          {
            label: isBn ? "অপশন / SKU" : "Option / SKU",
            value:
              serializedVariants.length > 1
                ? `${formatCount(serializedVariants.length)} ${isBn ? "অপশন" : "options"} · ${primaryVariant.sku}`
                : `${primaryVariant.name} · ${primaryVariant.sku}`,
          },
        ]
      : []),
    {
      label: isBn ? "স্টক" : "Stock",
      value:
        totalAvailableStock > 0
          ? isBn
            ? `${formatCount(totalAvailableStock)}টি উপলব্ধ`
            : `${formatCount(totalAvailableStock)} available`
          : isBn
            ? "স্টক নেই"
            : "Out of stock",
    },
    ...(shippingSpecLines.length
      ? [{ label: isBn ? "ডেলিভারি" : "Delivery", value: shippingSpecLines[0], lines: shippingSpecLines }]
      : []),
    { label: isBn ? "পেমেন্ট" : "Payment", value: paymentSpecValue },
  ];

  const reviewCount = product.reviews.length;
  const averageRating = reviewCount
    ? product.reviews.reduce((sum, item) => sum + item.rating, 0) / reviewCount
    : 0;

  return (
    <PublicShell>
      <div className="product-detail-v2 bg-white text-[#111A18] dark:bg-background dark:text-foreground">
        {/* 1. Calm Warm-Stone Breadcrumb Strip */}
        <div className="border-b border-[#E3DFD4] bg-[#FAF9F5] py-3.5 dark:border-slate-800 dark:bg-card/30">
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#5B6A65] dark:text-slate-400"
            >
              <Link className="transition hover:text-[#0C2E28]" href="/">
                {isBn ? "হোম" : "Home"}
              </Link>
              <ChevronRight className="size-3.5 text-[#86928D]" />
              <Link className="transition hover:text-[#0C2E28]" href="/shop">
                {uiText(locale, "commerce.shopEyebrow")}
              </Link>
              <ChevronRight className="size-3.5 text-[#86928D]" />
              <Link
                className="transition hover:text-[#0C2E28]"
                href={`/shop?category=${encodeURIComponent(product.category.slug)}`}
              >
                {categoryName}
              </Link>
              <ChevronRight className="size-3.5 text-[#86928D]" />
              <span className="max-w-[260px] truncate font-semibold text-[#111A18] dark:text-white">
                {productName}
              </span>
            </nav>

            <Link
              className="inline-flex items-center gap-1.5 border-b border-[#0C2E28]/35 pb-0.5 text-xs font-semibold !text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-teal-400/50 dark:!text-teal-200"
              href="/shop"
            >
              <ArrowLeft className="size-3.5" />
              <span>{uiText(locale, "commerce.backShop")}</span>
            </Link>
          </div>
        </div>

        {/* 2. Primary 2-Column Editorial Product Showcase */}
        <section className="border-b border-[#E3DFD4] bg-white py-10 sm:py-14 dark:border-slate-800 dark:bg-background">
          <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 items-start gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
            {/* Left Gallery + Unified Hairline Trust Strip */}
            <div className="space-y-4 lg:col-span-6">
              <ProductDetailGallery
                fallbackLabel={categoryName}
                images={galleryImages}
                locale={locale}
                savings={primarySavings}
                savingsPct={primarySavingsPct}
                stock={primaryVariant?.stock ?? 0}
              />

              <div className="grid grid-cols-1 divide-y divide-[#E3DFD4] overflow-hidden rounded-xl border border-[#E3DFD4] bg-[#FAF9F5] sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-card">
                {[
                  {
                    Icon: ShieldCheck,
                    kicker: isBn ? "স্টক" : "Inventory",
                    label:
                      totalAvailableStock > 0
                        ? isBn
                          ? `${formatCount(totalAvailableStock)}টি স্টকে`
                          : `${formatCount(totalAvailableStock)} In Stock`
                        : isBn
                          ? "স্টক নেই"
                          : "Out of Stock",
                  },
                  {
                    Icon: CreditCard,
                    kicker: isBn ? "পেমেন্ট" : "Payment",
                    label: paymentChipLabel,
                  },
                  {
                    Icon: FileText,
                    kicker: isBn ? "ডেলিভারি" : "Delivery",
                    label: shippingChipLabel,
                  },
                ].map((chip) => {
                  const ChipIcon = chip.Icon;
                  return (
                    <div className="flex items-start gap-3 p-4" key={chip.kicker}>
                      <ChipIcon className="mt-0.5 size-4 shrink-0 text-[#0D9488]" strokeWidth={1.7} />
                      <div className="min-w-0">
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7A8782]">
                          {chip.kicker}
                        </span>
                        <strong className="mt-0.5 block truncate text-xs font-semibold text-[#111A18] dark:text-slate-100">
                          {chip.label}
                        </strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Clean Purchase Panel */}
            <div className="lg:col-span-6">
              <Card className="rounded-xl border border-[#E3DFD4] bg-white p-6 shadow-none sm:p-8 dark:border-slate-800 dark:bg-card">
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        className="font-semibold uppercase tracking-[0.14em] text-[#0D9488] transition hover:text-[#0C2E28]"
                        href={`/shop?category=${encodeURIComponent(product.category.slug)}`}
                      >
                        {categoryName}
                      </Link>
                      {brandName ? (
                        <span className="text-[#7A8782]">· {brandName}</span>
                      ) : null}
                    </div>

                    <a
                      className="font-medium text-[#5B6A65] transition hover:text-[#0C2E28] dark:text-slate-400"
                      href="#reviews"
                    >
                      {averageRating
                        ? `★ ${averageRating.toFixed(1)} (${formatCount(reviewCount)})`
                        : uiText(locale, "commerce.newProduct")}
                    </a>
                  </div>

                  <div>
                    <h1 className="font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-[38px] sm:leading-[1.1] dark:text-[#F5F3EE]">
                      {productName}
                    </h1>
                    {productShort ? (
                      <p className="mt-2.5 text-sm leading-relaxed text-[#4F5E59] sm:text-[15px] dark:text-slate-300">
                        {productShort}
                      </p>
                    ) : null}
                  </div>

                  <Separator className="bg-[#ECE8DE] dark:bg-slate-800" />

                  <div className="commerce-purchase-panel space-y-5">
                    {query.error ? (
                      <div
                        className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                        role="alert"
                      >
                        <AlertCircle className="size-4 shrink-0 text-rose-600" />
                        <span>{query.error}</span>
                      </div>
                    ) : null}

                    {query.success ? (
                      <div
                        aria-live="polite"
                        className="commerce-product-feedback flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                        role="status"
                      >
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                          <span>{query.success}</span>
                        </div>
                        <Link
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3.5 py-1.5 text-xs font-semibold !text-white transition hover:opacity-95"
                          href="/cart"
                          style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                        >
                          <ShoppingBag className="size-3.5" />
                          <span>{uiText(locale, "commerce.viewCart")} →</span>
                        </Link>
                      </div>
                    ) : null}

                    <form
                      action="/api/commerce/cart/add"
                      className="commerce-add-form commerce-add-form-polished space-y-5"
                      method="post"
                    >
                      <input name="returnSlug" type="hidden" value={product.slug} />

                      <ProductVariantPicker
                        locale={locale}
                        numberLocale={numberLocale}
                        variants={serializedVariants}
                      />

                      <button
                        className="commerce-add-cart-button inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold !text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-55"
                        disabled={!anyInStock}
                        style={{
                          color: "#ffffff",
                          backgroundColor: anyInStock ? "#0D9488" : "#94a3b8",
                        }}
                        type="submit"
                      >
                        <ShoppingBag className="size-4" />
                        <span>
                          {anyInStock
                            ? uiText(locale, "commerce.addCart")
                            : uiText(locale, "commerce.outOfStock")}
                        </span>
                      </button>
                    </form>

                    <div className="commerce-purchase-support space-y-3 pt-1">
                      <SaveButton
                        className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#D7D2C5] bg-white px-4 text-xs font-semibold text-[#111A18] transition hover:border-[#0C2E28] hover:bg-[#F7F5EF] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        itemType="PRODUCT"
                        referenceId={product.id}
                        returnTo={`/shop/${product.slug}`}
                        saved={saved}
                      />

                      <div className="commerce-trust-list commerce-trust-list-polished flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs font-medium text-[#5B6A65] dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="size-3.5 text-[#0D9488]" />
                          {isBn ? "নিরাপদ অনলাইন পেমেন্ট" : "Protected online checkout"}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="size-3.5 text-[#0D9488]" />
                          {isBn ? "আসল ও স্টকে থাকা পণ্য" : "Authentic wellness essentials"}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="size-3.5 text-[#0D9488]" />
                          {isBn ? "স্বচ্ছ নির্ধারিত মূল্য" : "Transparent final pricing"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* 3. Unified About & Specifications Split */}
        <section className="border-b border-[#E3DFD4] bg-[#FAF9F5] py-12 sm:py-14 dark:border-slate-800 dark:bg-card/25">
          <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
            <Card className="grid grid-cols-1 divide-y divide-[#E3DFD4] overflow-hidden rounded-xl border border-[#E3DFD4] bg-white p-0 shadow-none lg:grid-cols-12 lg:divide-x lg:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-card">
              {productDescription ? (
                <div className="p-6 sm:p-8 lg:col-span-7">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
                    {isBn ? "সংক্ষিপ্ত বিবরণ" : "Overview"}
                  </span>
                  <h2 className="mt-1.5 font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-3xl dark:text-[#F5F3EE]">
                    {isBn ? "পণ্যের বিস্তারিত বিবরণ" : "About this product"}
                  </h2>
                  <p className="mt-4 whitespace-pre-line text-sm leading-7 text-[#4F5E59] sm:text-[15px] dark:text-slate-300">
                    {productDescription}
                  </p>
                </div>
              ) : null}

              <div
                className={`bg-[#FCFBF8] p-6 sm:p-8 dark:bg-card ${
                  productDescription ? "lg:col-span-5" : "lg:col-span-12"
                }`}
              >
                <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
                  {isBn ? "বৈশিষ্ট্য" : "Details"}
                </span>
                <h2 className="mt-1.5 font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-3xl dark:text-[#F5F3EE]">
                  {isBn ? "পণ্যের তথ্য" : "Product specifications"}
                </h2>
                <dl className="mt-4 divide-y divide-[#EAE5DA] text-sm dark:divide-slate-800">
                  {specRows.map((row) => (
                    <div className="flex items-start justify-between gap-4 py-3" key={row.label}>
                      <dt className="shrink-0 text-[#5B6A65] dark:text-slate-400">{row.label}</dt>
                      <dd className="text-right font-semibold text-[#111A18] dark:text-white">
                        {row.lines && row.lines.length > 1 ? (
                          <ul className="space-y-1 text-xs font-medium">
                            {row.lines.map((line) => (
                              <li key={line}>{line}</li>
                            ))}
                          </ul>
                        ) : (
                          row.value
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </Card>
          </div>
        </section>

        {/* 4. Editorial Customer Reviews */}
        <section
          className="border-b border-[#E3DFD4] bg-white py-12 sm:py-14 dark:border-slate-800 dark:bg-background"
          id="reviews"
        >
          <div className="mx-auto w-full max-w-[1440px] space-y-8 px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E3DFD4] pb-5 dark:border-slate-800">
              <div className="space-y-1.5">
                <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
                  {isBn ? "মতামত" : "Feedback"}
                </span>
                <h2 className="font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#111A18] dark:text-[#F5F3EE]">
                  {uiText(locale, "commerce.customerReviews")}
                </h2>
                <p className="text-sm text-[#5B6A65] dark:text-slate-400">
                  {reviewCount
                    ? isBn
                      ? `${formatCount(reviewCount)}টি যাচাইকৃত রিভিউ`
                      : `Based on ${formatCount(reviewCount)} published ${reviewCount === 1 ? "review" : "reviews"}`
                    : uiText(locale, "commerce.noReviews")}
                </p>
              </div>

              {reviewCount > 0 ? (
                <div className="inline-flex items-center gap-2.5 rounded-xl border border-[#E3DFD4] bg-[#FAF9F5] px-4 py-2.5 dark:border-slate-800 dark:bg-card">
                  <strong className="font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium tabular-nums text-[#111A18] dark:text-white">
                    {averageRating.toFixed(1)}
                  </strong>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        className={
                          star <= Math.round(averageRating)
                            ? "size-4 fill-amber-500 text-amber-500"
                            : "size-4 text-[#DDD8CB]"
                        }
                        key={star}
                      />
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {product.reviews.length ? (
              <div className="grid grid-cols-1 overflow-hidden rounded-xl border-l border-t border-[#E3DFD4] bg-white md:grid-cols-2 lg:grid-cols-3 dark:border-slate-800 dark:bg-card">
                {product.reviews.map((review) => {
                  const initials =
                    review.user.name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() ?? "")
                      .join("") || "U";
                  return (
                    <div
                      className="border-b border-r border-[#E3DFD4] p-6 dark:border-slate-800"
                      key={review.id}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <span className="inline-flex size-9 items-center justify-center rounded-full bg-[#0C2E28] font-[family-name:var(--font-editorial),Georgia,serif] text-xs font-medium text-white">
                            {initials}
                          </span>
                          <div>
                            <strong className="block text-sm font-semibold text-[#111A18] dark:text-white">
                              {review.user.name}
                            </strong>
                            <span className="text-[11px] text-[#7A8782]">
                              {new Intl.DateTimeFormat(numberLocale, {
                                dateStyle: "medium",
                              }).format(new Date(review.createdAt))}
                            </span>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-400">
                          ★ {review.rating}.0
                        </span>
                      </div>
                      {review.title ? (
                        <h3 className="mt-3.5 text-sm font-semibold text-[#111A18] dark:text-white">
                          {review.title}
                        </h3>
                      ) : null}
                      {review.body ? (
                        <p className="mt-1.5 text-sm leading-relaxed text-[#4F5E59] dark:text-slate-300">
                          {review.body}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#D7D2C5] bg-[#FAF9F5] px-6 py-10 text-center dark:border-slate-700 dark:bg-card">
                <Star className="mx-auto size-6 text-[#86928D]" />
                <p className="mt-2 text-sm font-medium text-[#5B6A65] dark:text-slate-400">
                  {uiText(locale, "commerce.noReviews")}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 5. Related Products in Unified Hairline Strip */}
        {relatedProducts.length ? (
          <section className="bg-[#FAF9F5] py-12 sm:py-16 dark:bg-card/25">
            <div className="mx-auto w-full max-w-[1440px] space-y-8 px-4 sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E3DFD4] pb-5 dark:border-slate-800">
                <div className="space-y-1.5">
                  <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
                    {isBn ? "হেলথস্টোর" : "Apothecary"}
                  </span>
                  <h2 className="font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#111A18] dark:text-[#F5F3EE]">
                    {isBn ? "আপনার আরও পছন্দ হতে পারে" : "You may also like"}
                  </h2>
                </div>
                <Link
                  className="group inline-flex items-center gap-1.5 border-b border-[#0C2E28]/40 pb-1 text-xs font-semibold uppercase tracking-[0.1em] !text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-teal-400/50 dark:!text-teal-200"
                  href="/shop"
                >
                  <span>{isBn ? "সব পণ্য দেখুন" : "Browse all"}</span>
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 overflow-hidden rounded-xl border-l border-t border-[#E3DFD4] bg-white sm:grid-cols-2 xl:grid-cols-4 dark:border-slate-800 dark:bg-card">
                {relatedProducts.map((item, idx) => (
                  <ProductCard index={idx} key={item.id} locale={locale} product={item} />
                ))}
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </PublicShell>
  );
}
