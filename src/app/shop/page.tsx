/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  FileText,
  PackageSearch,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { ProductCard } from "@/components/commerce/product-card";
import { PublicShell } from "@/components/layout/public-shell";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { Separator } from "@/components/ui/separator";
import { getCurrentSession } from "@/lib/auth/session";
import { getCartQuantity, listStoreProducts } from "@/lib/commerce/queries";
import { availableStock } from "@/lib/commerce/stock";
import { db } from "@/lib/db";
import { intlLocale } from "@/lib/i18n/config";
import { localizedText } from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Healthy Shop",
  description: "Shop trusted wellness, nutrition and health-support products.",
};

type ShopQuery = {
  category?: string;
  q?: string;
  sort?: string;
  stock?: string;
  success?: string;
  error?: string;
};

function buildShopHref(params: Record<string, string | undefined>) {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value && value.trim()) sp.set(key, value.trim());
  }
  const qs = sp.toString();
  return qs ? `/shop?${qs}` : "/shop";
}

function productPrimaryPrice(product: { variants: Array<{ price: { toString(): string } }> }) {
  const raw = product.variants[0]?.price;
  return raw ? Number(raw.toString()) : 0;
}

function productAverageRating(product: { reviews: Array<{ rating: number }> }) {
  if (!product.reviews.length) return 0;
  return product.reviews.reduce((sum, item) => sum + item.rating, 0) / product.reviews.length;
}

function productHasStock(product: { variants: Array<{ stockOnHand: number; reservedStock: number }> }) {
  return product.variants.some((v) => availableStock(v.stockOnHand, v.reservedStock) > 0);
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<ShopQuery> }) {
  const query = await searchParams;
  const sort = query.sort ?? "featured";
  const stockFilter = query.stock ?? "all";
  const activeCategorySlug = query.category?.trim() || "";
  const searchTerm = query.q?.trim() || "";

  const [{ locale }, session, rawProducts, categories] = await Promise.all([
    getUiPreferences(),
    getCurrentSession(),
    listStoreProducts({ category: activeCategorySlug || undefined, q: searchTerm || undefined }),
    db.productCategory.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { products: { where: { status: "ACTIVE" } } } } },
    }),
  ]);

  const cartQuantity = session ? await getCartQuantity(session.user.id) : 0;
  const isBn = locale === "bn";
  const numberLocale = intlLocale(locale);
  const formatCount = (value: number) => new Intl.NumberFormat(numberLocale).format(value);

  const inStockCount = rawProducts.filter(productHasStock).length;
  const filteredProducts =
    stockFilter === "in-stock" ? rawProducts.filter(productHasStock) : rawProducts;

  const products = [...filteredProducts].sort((a, b) => {
    if (sort === "price-asc") return productPrimaryPrice(a) - productPrimaryPrice(b);
    if (sort === "price-desc") return productPrimaryPrice(b) - productPrimaryPrice(a);
    if (sort === "rating") return productAverageRating(b) - productAverageRating(a);
    return 0;
  });

  const activeCategory = categories.find((cat) => cat.slug === activeCategorySlug) ?? null;
  const hasActiveFilters = Boolean(searchTerm || activeCategorySlug || stockFilter === "in-stock" || sort !== "featured");
  const totalCatalogCount = categories.reduce((sum, cat) => sum + cat._count.products, 0);

  return (
    <PublicShell>
      <div className="bg-slate-50/40 dark:bg-background">
        {/* 1. Vibrant Storefront Banner */}
        <section className="pt-4 sm:pt-5">
          <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-4 lg:px-5">
            <div
              className="relative overflow-hidden rounded-3xl px-6 py-7 shadow-lg shadow-emerald-950/10 sm:px-10 sm:py-9"
              style={{
                background: "linear-gradient(118deg, #067A62 0%, #0EA37C 54%, #38C9A4 100%)",
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full bg-emerald-200/25 blur-3xl"
              />
              <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 flex-1 space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/35 bg-white/20 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
                      <ShieldCheck className="size-3.5 text-amber-200" />
                      {isBn ? "স্টক ভেরিফায়েড · বিকাশ ও কার্ড পেমেন্ট" : "Stock Verified · bKash & Card"}
                    </span>
                    <span className="hidden rounded-full border border-white/30 bg-white/15 px-3 py-1 text-[11px] font-semibold text-white/95 sm:inline-flex">
                      {formatCount(totalCatalogCount || rawProducts.length)} {isBn ? "টি পণ্য" : "Products"} ·{" "}
                      {formatCount(inStockCount)} {isBn ? "স্টকে" : "In Stock"}
                    </span>
                  </div>

                  <div
                    className="information-first-hero"
                    style={{
                      padding: 0,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-start",
                      gap: "10px",
                    }}
                  >
                    <h1 className="m-0 text-balance text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[42px] lg:leading-[1.1]">
                      {uiText(locale, "commerce.shopEyebrow")}
                    </h1>
                    <p className="m-0 max-w-xl text-sm leading-relaxed text-white/90 sm:text-base">
                      {isBn
                        ? "স্টক-নিয়ন্ত্রিত পুষ্টি, ভিটামিন ও দৈনন্দিন সুস্থতার পণ্য—সরাসরি অনলাইন অর্ডার ও ১-পৃষ্ঠার ইনভয়েস।"
                        : "Stock-verified supplements, nutrition, and daily wellness essentials with bKash checkout and 1-page A4 invoices."}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-full px-5 text-sm font-extrabold shadow-md transition hover:scale-[1.02]"
                      href="/cart"
                      style={{ color: "#066651", backgroundColor: "#ffffff" }}
                    >
                      <ShoppingBag className="size-4" />
                      <span>{uiText(locale, "commerce.viewCart")}</span>
                      {cartQuantity > 0 ? (
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0D9488] px-1.5 text-[10px] font-bold text-white">
                          {cartQuantity > 99 ? "99+" : cartQuantity}
                        </span>
                      ) : null}
                    </Link>
                    <Link
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-white/55 bg-white/15 px-5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/25"
                      href="/dashboard/shopping/orders"
                      style={{ color: "#ffffff" }}
                    >
                      <span>{uiText(locale, "commerce.myOrders")}</span>
                      <ArrowRight className="size-4" />
                    </Link>
                  </div>
                </div>

                <div className="hidden shrink-0 lg:block">
                  <div className="relative aspect-[4/3] w-[300px] overflow-hidden rounded-2xl border-4 border-white/90 bg-[#CEE3CE] shadow-xl">
                    <img
                      alt={isBn ? "হলি লাইফ হেলদি শপ পণ্যসমূহ" : "Holy Life verified wellness essentials"}
                      className="absolute inset-0 h-full w-full object-cover"
                      decoding="async"
                      loading="eager"
                      src="/home/service-shop.jpg"
                      style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "62% center" }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Main Catalog Workspace */}
        <section className="mx-auto w-full max-w-[1440px] space-y-5 px-3 pb-14 pt-5 sm:px-4 lg:px-5">
          {/* Quick Add-to-Cart Flash Alert */}
          {query.success ? (
            <div
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
              role="status"
            >
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                <span>{query.success}</span>
              </span>
              <Link
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white transition hover:opacity-95"
                href="/cart"
                style={{ color: "#ffffff", backgroundColor: "#047857" }}
              >
                <ShoppingBag className="size-3.5" />
                <span>{uiText(locale, "commerce.viewCart")}</span>
              </Link>
            </div>
          ) : null}

          {query.error ? (
            <div
              aria-live="polite"
              className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
              role="alert"
            >
              <AlertCircle className="size-4 shrink-0 text-rose-600" />
              <span>{query.error}</span>
            </div>
          ) : null}

          {/* 2-Column Storefront: Sticky Left Sidebar + Right Product Grid */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[276px_minmax(0,1fr)]">
            {/* Left Sticky Filters & Categories Sidebar */}
            <aside className="lg:sticky lg:top-24">
              <div className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-card">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="inline-flex items-center gap-2 text-sm font-extrabold tracking-tight text-slate-950 dark:text-white">
                    <SlidersHorizontal className="size-4 text-[#0D9488]" />
                    <span>{isBn ? "ফিল্টার ও বিভাগ" : "Filters & Categories"}</span>
                  </h2>
                  {hasActiveFilters ? (
                    <Link
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      href="/shop"
                    >
                      <RotateCcw className="size-3" />
                      <span>{isBn ? "রিসেট" : "Reset"}</span>
                    </Link>
                  ) : null}
                </div>

                {/* Live Auto-Filter Controls */}
                <AutoFilterForm className="space-y-3.5">
                  <input name="category" type="hidden" value={activeCategorySlug} />

                  <div className="space-y-1.5">
                    <label
                      className="block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                      htmlFor="shop-filter-q"
                    >
                      {uiText(locale, "commerce.searchProducts")}
                    </label>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                      <input
                        aria-label={uiText(locale, "commerce.searchProducts")}
                        className="h-9.5 w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-9 pr-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        defaultValue={searchTerm}
                        id="shop-filter-q"
                        name="q"
                        placeholder={uiText(locale, "commerce.searchProductPlaceholder")}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      className="block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                      htmlFor="shop-filter-sort"
                    >
                      {isBn ? "সাজান" : "Sort by"}
                    </label>
                    <select
                      aria-label={isBn ? "সাজান" : "Sort products"}
                      className="h-9.5 w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3 text-sm font-medium text-slate-900 focus:border-[#0D9488] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      defaultValue={sort}
                      id="shop-filter-sort"
                      name="sort"
                    >
                      <option value="featured">{isBn ? "ফিচার্ড অনুযায়ী" : "Featured"}</option>
                      <option value="price-asc">{isBn ? "দাম: কম থেকে বেশি" : "Price: Low to High"}</option>
                      <option value="price-desc">{isBn ? "দাম: বেশি থেকে কম" : "Price: High to Low"}</option>
                      <option value="rating">{isBn ? "সর্বোচ্চ রেটিং" : "Top Rated"}</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      className="block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                      htmlFor="shop-filter-stock"
                    >
                      {isBn ? "স্টক অবস্থা" : "Availability"}
                    </label>
                    <select
                      aria-label={isBn ? "স্টক অবস্থা" : "Stock filter"}
                      className="h-9.5 w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3 text-sm font-medium text-slate-900 focus:border-[#0D9488] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      defaultValue={stockFilter}
                      id="shop-filter-stock"
                      name="stock"
                    >
                      <option value="all">{isBn ? "সব পণ্য" : "All Stock"}</option>
                      <option value="in-stock">{isBn ? "শুধু স্টকে আছে" : "In Stock Only"}</option>
                    </select>
                  </div>
                </AutoFilterForm>

                <Separator className="bg-slate-100 dark:bg-slate-800" />

                {/* Vertical Categories Navigation */}
                <div className="space-y-2.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {isBn ? "বিভাগসমূহ" : "Categories"}
                  </h3>
                  <nav
                    aria-label={isBn ? "পণ্যের বিভাগ" : "Product categories"}
                    className="grid grid-cols-2 gap-1.5 lg:flex lg:flex-col lg:gap-1"
                  >
                    <Link
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition",
                        !activeCategorySlug
                          ? "shadow-xs"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
                      )}
                      href={buildShopHref({
                        q: searchTerm || undefined,
                        sort: sort !== "featured" ? sort : undefined,
                        stock: stockFilter !== "all" ? stockFilter : undefined,
                      })}
                      style={!activeCategorySlug ? { color: "#ffffff", backgroundColor: "#0D9488" } : undefined}
                    >
                      <span className="truncate">{uiText(locale, "commerce.allCategories")}</span>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                          !activeCategorySlug
                            ? "bg-white/25 text-white"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
                        )}
                      >
                        {formatCount(totalCatalogCount)}
                      </span>
                    </Link>

                    {categories.map((cat) => {
                      const isSelected = activeCategorySlug === cat.slug;
                      return (
                        <Link
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition",
                            isSelected
                              ? "shadow-xs"
                              : "text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
                          )}
                          href={buildShopHref({
                            category: cat.slug,
                            q: searchTerm || undefined,
                            sort: sort !== "featured" ? sort : undefined,
                            stock: stockFilter !== "all" ? stockFilter : undefined,
                          })}
                          key={cat.id}
                          style={isSelected ? { color: "#ffffff", backgroundColor: "#0D9488" } : undefined}
                        >
                          <span className="truncate">{localizedText(locale, cat.name, cat.nameBn)}</span>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                              isSelected
                                ? "bg-white/25 text-white"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
                            )}
                          >
                            {formatCount(cat._count.products)}
                          </span>
                        </Link>
                      );
                    })}
                  </nav>
                </div>
              </div>
            </aside>

            {/* Right Product Catalog Column */}
            <div className="min-w-0 space-y-4">
              {/* Result Count & Active Filter Chips */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs dark:border-slate-800 dark:bg-card">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-extrabold tracking-tight text-slate-950 sm:text-lg dark:text-white">
                    {formatCount(products.length)}{" "}
                    {uiText(locale, products.length === 1 ? "commerce.product" : "commerce.products")}
                  </h2>
                  {activeCategory ? (
                    <Link
                      className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-800 transition hover:bg-teal-100 dark:bg-teal-950/50 dark:text-teal-300"
                      href={buildShopHref({
                        q: searchTerm || undefined,
                        sort: sort !== "featured" ? sort : undefined,
                        stock: stockFilter !== "all" ? stockFilter : undefined,
                      })}
                    >
                      <Sparkles className="size-3" />
                      <span>{localizedText(locale, activeCategory.name, activeCategory.nameBn)}</span>
                      <X className="size-3" />
                    </Link>
                  ) : null}
                  {searchTerm ? (
                    <Link
                      className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                      href={buildShopHref({
                        category: activeCategorySlug || undefined,
                        sort: sort !== "featured" ? sort : undefined,
                        stock: stockFilter !== "all" ? stockFilter : undefined,
                      })}
                    >
                      <span>&ldquo;{searchTerm}&rdquo;</span>
                      <X className="size-3" />
                    </Link>
                  ) : null}
                  {stockFilter === "in-stock" ? (
                    <Link
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300"
                      href={buildShopHref({
                        category: activeCategorySlug || undefined,
                        q: searchTerm || undefined,
                        sort: sort !== "featured" ? sort : undefined,
                      })}
                    >
                      <span>{isBn ? "স্টকে আছে" : "In stock only"}</span>
                      <X className="size-3" />
                    </Link>
                  ) : null}
                </div>

                <Link
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D9488] hover:underline"
                  href="/cart"
                >
                  <ShoppingBag className="size-3.5" />
                  <span>
                    {uiText(locale, "commerce.cart")}
                    {cartQuantity > 0 ? ` (${formatCount(cartQuantity)})` : ""}
                  </span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>

              {/* 3-Column Responsive Product Grid alongside Sidebar */}
              {products.length ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {products.map((product) => (
                    <ProductCard key={product.id} locale={locale} product={product} />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-card">
                  <span className="mb-3 inline-flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800">
                    <PackageSearch className="size-7" />
                  </span>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {uiText(locale, "commerce.noProducts")}
                  </h2>
                  <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                    {uiText(locale, "commerce.trySearch")}
                  </p>
                  <Link
                    className="mt-5 inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-5 text-sm font-bold text-white shadow-xs transition hover:opacity-95"
                    href="/shop"
                    style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                  >
                    <RotateCcw className="size-4" />
                    <span>{uiText(locale, "commerce.resetFilters")}</span>
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Compact Trust Strip */}
          <div className="grid grid-cols-1 gap-3 pt-4 md:grid-cols-3">
            {[
              {
                Icon: ShieldCheck,
                titleEn: "Verified Inventory & Stock",
                titleBn: "ভেরিফায়েড স্টক ও মান নিয়ন্ত্রণ",
                descEn: "Every product is tracked live with accurate available stock counts.",
                descBn: "প্রতিটি পণ্যের লাইভ স্টক ও গুণগত মান নিশ্চিত করা হয়।",
                tint: "bg-emerald-50 text-emerald-700 border-emerald-100",
              },
              {
                Icon: CreditCard,
                titleEn: "bKash & SSLCommerz Checkout",
                titleBn: "বিকাশ ও কার্ডে নিরাপদ পেমেন্ট",
                descEn: "Pay smoothly via bKash, cards, Nagad, Rocket, or active gateways.",
                descBn: "বিকাশ, কার্ড, নগদ, রকেট ও অনলাইন গেটওয়ে দিয়ে সহজ পেমেন্ট।",
                tint: "bg-sky-50 text-sky-700 border-sky-100",
              },
              {
                Icon: FileText,
                titleEn: "1-Page Official A4 Invoices",
                titleBn: "১-পৃষ্ঠার অফিসিয়াল A4 ইনভয়েস",
                descEn: "Product photos, delivery stepper, and single-page printable invoices.",
                descBn: "পণ্যের ছবিসহ অর্ডার ট্র্যাকিং ও ১-পৃষ্ঠার প্রিন্টযোগ্য ইনভয়েস।",
                tint: "bg-purple-50 text-[#86198F] border-purple-100",
              },
            ].map((item) => {
              const TrustIcon = item.Icon;
              return (
                <div
                  className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-card"
                  key={item.titleEn}
                >
                  <span
                    className={cn(
                      "inline-flex size-10 shrink-0 items-center justify-center rounded-xl border",
                      item.tint,
                    )}
                  >
                    <TrustIcon className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <strong className="block text-sm font-bold text-slate-900 dark:text-white">
                      {isBn ? item.titleBn : item.titleEn}
                    </strong>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {isBn ? item.descBn : item.descEn}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
