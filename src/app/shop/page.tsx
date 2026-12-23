import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  PackageSearch,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { ProductCard } from "@/components/commerce/product-card";
import { PublicShell } from "@/components/layout/public-shell";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { MobileFilterDrawer } from "@/components/ui/mobile-filter-drawer";
import { Separator } from "@/components/ui/separator";
import { getCurrentSession } from "@/lib/auth/session";
import { buildPageWindow, parsePageNumber } from "@/lib/commerce/pagination";
import {
  getCartQuantity,
  listStoreProductsPaginated,
  STORE_PRODUCTS_PAGE_SIZE,
  type StoreSortOption,
  type StoreStockFilter,
} from "@/lib/commerce/queries";
import { db } from "@/lib/db";
import { pickLocalized } from "@/lib/cms/site-content";
import { getWebsiteContent } from "@/lib/cms/site-content-service";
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
  page?: string;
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

function normalizeSort(value?: string): StoreSortOption {
  return value === "price-asc" || value === "price-desc" || value === "rating" ? value : "featured";
}

function normalizeStock(value?: string): StoreStockFilter {
  return value === "in-stock" ? "in-stock" : "all";
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<ShopQuery> }) {
  const query = await searchParams;
  const sort = normalizeSort(query.sort);
  const stockFilter = normalizeStock(query.stock);
  const activeCategorySlug = query.category?.trim() || "";
  const searchTerm = query.q?.trim() || "";
  const requestedPage = parsePageNumber(query.page);

  const [{ locale }, session, pagination, categories, siteContent] = await Promise.all([
    getUiPreferences(),
    getCurrentSession(),
    listStoreProductsPaginated({
      category: activeCategorySlug || undefined,
      q: searchTerm || undefined,
      sort,
      stock: stockFilter,
      page: requestedPage,
      pageSize: STORE_PRODUCTS_PAGE_SIZE,
    }),
    db.productCategory.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { products: { where: { status: "ACTIVE" } } } } },
    }),
    getWebsiteContent(),
  ]);

  const products = pagination.items;
  const cartQuantity = session ? await getCartQuantity(session.user.id) : 0;
  const isBn = locale === "bn";
  const numberLocale = intlLocale(locale);
  const formatCount = (value: number) => new Intl.NumberFormat(numberLocale).format(value);

  const activeCategory = categories.find((cat) => cat.slug === activeCategorySlug) ?? null;
  const hasActiveFilters = Boolean(searchTerm || activeCategorySlug || stockFilter === "in-stock" || sort !== "featured");
  const activeFilterCount = [
    Boolean(searchTerm),
    Boolean(activeCategorySlug),
    stockFilter === "in-stock",
    sort !== "featured",
  ].filter(Boolean).length;
  const totalCatalogCount = categories.reduce((sum, cat) => sum + cat._count.products, 0);
  const pageWindow = buildPageWindow(pagination.page, pagination.totalPages);
  const pageHref = (targetPage: number) =>
    buildShopHref({
      category: activeCategorySlug || undefined,
      q: searchTerm || undefined,
      sort: sort !== "featured" ? sort : undefined,
      stock: stockFilter !== "all" ? stockFilter : undefined,
      page: targetPage > 1 ? String(targetPage) : undefined,
    });

  const renderFilterPanel = (idPrefix: "desktop" | "mobile") => {
    const isDrawer = idPrefix === "mobile";
    return (
      <div
        className={cn(
          "space-y-5",
          !isDrawer &&
            "rounded-xl border border-[#E3DFD4] bg-[#FAF9F5] p-5 dark:border-slate-800 dark:bg-card",
        )}
      >
        {!isDrawer ? (
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#111A18] dark:text-white">
              <SlidersHorizontal className="size-3.5 text-[#0D9488]" />
              <span>{isBn ? "ফিল্টার ও বিভাগ" : "Filters & Categories"}</span>
            </h2>
            {hasActiveFilters ? (
              <Link
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                href="/shop"
              >
                <RotateCcw className="size-3" />
                <span>{isBn ? "রিসেট" : "Reset"}</span>
              </Link>
            ) : null}
          </div>
        ) : null}

        <AutoFilterForm className="space-y-3.5">
          <input name="category" type="hidden" value={activeCategorySlug} />

          <div className="space-y-1.5">
            <label
              className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400"
              htmlFor={`${idPrefix}-shop-filter-q`}
            >
              {uiText(locale, "commerce.searchProducts")}
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7A8782]" />
              <input
                aria-label={uiText(locale, "commerce.searchProducts")}
                className="h-10 w-full rounded-lg border border-[#D7D2C5] bg-white pl-9 pr-3 text-sm font-medium text-[#111A18] placeholder:text-[#86928D] focus:border-[#0C2E28] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                defaultValue={searchTerm}
                id={`${idPrefix}-shop-filter-q`}
                name="q"
                placeholder={uiText(locale, "commerce.searchProductPlaceholder")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400"
              htmlFor={`${idPrefix}-shop-filter-sort`}
            >
              {isBn ? "সাজান" : "Sort by"}
            </label>
            <select
              aria-label={isBn ? "সাজান" : "Sort products"}
              className="h-10 w-full rounded-lg border border-[#D7D2C5] bg-white px-3 text-sm font-medium text-[#111A18] focus:border-[#0C2E28] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              defaultValue={sort}
              id={`${idPrefix}-shop-filter-sort`}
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
              className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400"
              htmlFor={`${idPrefix}-shop-filter-stock`}
            >
              {isBn ? "স্টক অবস্থা" : "Availability"}
            </label>
            <select
              aria-label={isBn ? "স্টক অবস্থা" : "Stock filter"}
              className="h-10 w-full rounded-lg border border-[#D7D2C5] bg-white px-3 text-sm font-medium text-[#111A18] focus:border-[#0C2E28] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              defaultValue={stockFilter}
              id={`${idPrefix}-shop-filter-stock`}
              name="stock"
            >
              <option value="all">{isBn ? "সব পণ্য" : "All Stock"}</option>
              <option value="in-stock">{isBn ? "শুধু স্টকে আছে" : "In Stock Only"}</option>
            </select>
          </div>
        </AutoFilterForm>

        <Separator className="bg-[#E3DFD4] dark:bg-slate-800" />

        <div className="space-y-2.5">
          <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400">
            {isBn ? "বিভাগসমূহ" : "Categories"}
          </h3>
          <nav
            aria-label={isBn ? "পণ্যের বিভাগ" : "Product categories"}
            className={cn(isDrawer ? "flex flex-col gap-1" : "grid grid-cols-2 gap-1.5 lg:flex lg:flex-col lg:gap-1")}
          >
            <Link
              className={cn(
                "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition",
                !activeCategorySlug
                  ? "bg-[#0C2E28] !text-white"
                  : "text-[#3E4C47] hover:bg-white hover:text-[#111A18] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
              )}
              href={buildShopHref({
                q: searchTerm || undefined,
                sort: sort !== "featured" ? sort : undefined,
                stock: stockFilter !== "all" ? stockFilter : undefined,
              })}
              style={!activeCategorySlug ? { color: "#ffffff", backgroundColor: "#0C2E28" } : undefined}
            >
              <span className="truncate">{uiText(locale, "commerce.allCategories")}</span>
              <span
                className={cn(
                  "shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                  !activeCategorySlug
                    ? "bg-white/20 text-white"
                    : "bg-[#EFECE3] text-[#5B6A65] dark:bg-slate-800 dark:text-slate-300",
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
                    "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition",
                    isSelected
                      ? "bg-[#0C2E28] !text-white"
                      : "text-[#3E4C47] hover:bg-white hover:text-[#111A18] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
                  )}
                  href={buildShopHref({
                    category: cat.slug,
                    q: searchTerm || undefined,
                    sort: sort !== "featured" ? sort : undefined,
                    stock: stockFilter !== "all" ? stockFilter : undefined,
                  })}
                  key={cat.id}
                  style={isSelected ? { color: "#ffffff", backgroundColor: "#0C2E28" } : undefined}
                >
                  <span className="truncate">{localizedText(locale, cat.name, cat.nameBn)}</span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                      isSelected
                        ? "bg-white/20 text-white"
                        : "bg-[#EFECE3] text-[#5B6A65] dark:bg-slate-800 dark:text-slate-300",
                    )}
                  >
                    {formatCount(cat._count.products)}
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-[#E3DFD4] pt-4 dark:border-slate-800">
            <Link
              className="flex items-center justify-between gap-2 rounded-lg border border-[#D7E3DF] bg-[#F2F7F5] px-3 py-2 text-xs font-semibold text-[#0E5A4C] transition hover:bg-[#E7F1EE]"
              href="/track-order"
            >
              <span>{isBn ? "অর্ডার ট্র্যাক করুন" : "Track your order"}</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </div>
    );
  };

  return (
    <PublicShell>
      <div className="bg-white text-[#111A18] dark:bg-background dark:text-foreground">
        {/* Main Catalog Workspace */}
        <section className="mx-auto w-full max-w-[1440px] space-y-10 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {/* Quick Add-to-Cart Flash Alert */}
          {query.success ? (
            <div
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
              role="status"
            >
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                <span>{query.success}</span>
              </span>
              <Link
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3.5 py-1.5 text-xs font-semibold !text-white transition hover:opacity-95"
                href="/cart"
                style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
              >
                <ShoppingBag className="size-3.5" />
                <span>{uiText(locale, "commerce.viewCart")}</span>
              </Link>
            </div>
          ) : null}

          {query.error ? (
            <div
              aria-live="polite"
              className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
              role="alert"
            >
              <AlertCircle className="size-4 shrink-0 text-rose-600" />
              <span>{query.error}</span>
            </div>
          ) : null}

          {/* 2-Column Storefront: Warm-Stone Left Sidebar (Desktop) + Mobile Filter Drawer */}
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[276px_minmax(0,1fr)]">
            <aside className="hidden lg:block lg:sticky lg:top-24">
              {renderFilterPanel("desktop")}
            </aside>

            <div className="min-w-0 space-y-5">
              {/* Editorial Result Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3DFD4] pb-4 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1
                    className="information-first-hero m-0 font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-3xl dark:text-[#F5F3EE]"
                    style={{ padding: 0 }}
                  >
                    {pickLocalized(locale, siteContent.pageHeaders.shopTitle, uiText(locale, "commerce.shopEyebrow"))}
                  </h1>
                  <span className="rounded-full border border-[#E3DFD4] bg-[#FAF9F5] px-2.5 py-0.5 font-mono text-xs font-medium text-[#5B6A65] dark:border-slate-700 dark:bg-card dark:text-slate-300">
                    {formatCount(pagination.totalItems)}{" "}
                    {uiText(locale, pagination.totalItems === 1 ? "commerce.product" : "commerce.products")}
                  </span>
                  {pagination.totalPages > 1 ? (
                    <span className="font-mono text-xs text-[#7A8782] dark:text-slate-400">
                      {isBn
                        ? `${formatCount(pagination.startItem)}–${formatCount(pagination.endItem)} দেখানো হচ্ছে`
                        : `Showing ${formatCount(pagination.startItem)}–${formatCount(pagination.endItem)}`}
                    </span>
                  ) : null}
                  {activeCategory ? (
                    <Link
                      className="inline-flex items-center gap-1 rounded-full border border-[#E3DFD4] bg-[#F7F5EF] px-2.5 py-0.5 text-xs font-semibold text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-slate-700 dark:bg-slate-900 dark:text-teal-200"
                      href={buildShopHref({
                        q: searchTerm || undefined,
                        sort: sort !== "featured" ? sort : undefined,
                        stock: stockFilter !== "all" ? stockFilter : undefined,
                      })}
                    >
                      <span>{localizedText(locale, activeCategory.name, activeCategory.nameBn)}</span>
                      <X className="size-3" />
                    </Link>
                  ) : null}
                  {searchTerm ? (
                    <Link
                      className="inline-flex items-center gap-1 rounded-full border border-[#E3DFD4] bg-[#F7F5EF] px-2.5 py-0.5 text-xs font-medium text-[#3E4C47] transition hover:border-[#0C2E28] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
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
                      className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50/70 px-2.5 py-0.5 text-xs font-semibold text-[#0F766E] transition hover:border-[#0D9488] dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-300"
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

                <div className="flex flex-wrap items-center gap-3">
                  <MobileFilterDrawer
                    activeCount={activeFilterCount}
                    closeLabel={isBn ? "ফিল্টার বন্ধ করুন" : "Close filters"}
                    resetHref="/shop"
                    resetLabel={isBn ? "রিসেট" : "Reset"}
                    resultLabel={
                      isBn
                        ? `${formatCount(pagination.totalItems)}টি পণ্য দেখুন`
                        : `Show ${formatCount(pagination.totalItems)} ${pagination.totalItems === 1 ? "product" : "products"}`
                    }
                    title={isBn ? "ফিল্টার ও বিভাগ" : "Filters & Categories"}
                    triggerLabel={isBn ? "ফিল্টার" : "Filters"}
                  >
                    {renderFilterPanel("mobile")}
                  </MobileFilterDrawer>
                  <Link
                    className="group inline-flex items-center gap-1 border-b border-[#0C2E28]/35 pb-0.5 text-xs font-semibold !text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-teal-400/50 dark:!text-teal-200"
                    href="/dashboard/shopping/orders"
                  >
                    <span>{uiText(locale, "commerce.myOrders")}</span>
                  </Link>
                  <Link
                    className="group inline-flex items-center gap-1.5 border-b border-[#0C2E28]/35 pb-0.5 text-xs font-semibold !text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-teal-400/50 dark:!text-teal-200"
                    href="/cart"
                  >
                    <span>
                      {uiText(locale, "commerce.cart")}
                      {cartQuantity > 0 ? ` (${formatCount(cartQuantity)})` : ""}
                    </span>
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>

              {/* Unified Hairline Product Matrix */}
              {products.length ? (
                <>
                  <div className="grid grid-cols-1 overflow-hidden rounded-xl border-l border-t border-[#E3DFD4] bg-white sm:grid-cols-2 xl:grid-cols-3 dark:border-slate-800 dark:bg-card">
                    {products.map((product, index) => (
                      <ProductCard
                        index={pagination.skip + index}
                        key={product.id}
                        locale={locale}
                        product={product}
                      />
                    ))}
                  </div>

                  {pagination.totalPages > 1 ? (
                    <nav
                      aria-label="Pagination"
                      className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E3DFD4] pt-5 dark:border-slate-800"
                    >
                      <p className="text-xs font-medium text-[#5B6A65] dark:text-slate-400">
                        {isBn
                          ? `${formatCount(pagination.totalItems)}টি পণ্যের মধ্যে ${formatCount(pagination.startItem)}–${formatCount(pagination.endItem)} দেখানো হচ্ছে`
                          : `Showing ${formatCount(pagination.startItem)}–${formatCount(pagination.endItem)} of ${formatCount(pagination.totalItems)} products`}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {pagination.hasPreviousPage ? (
                          <Link
                            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#E3DFD4] bg-[#FAF9F5] px-3 text-xs font-semibold text-[#111A18] transition hover:border-[#0C2E28] hover:bg-[#F7F5EF] dark:border-slate-700 dark:bg-card dark:text-slate-200"
                            href={pageHref(pagination.page - 1)}
                          >
                            <ChevronLeft className="size-3.5" />
                            <span>{isBn ? "পূর্ববর্তী" : "Previous"}</span>
                          </Link>
                        ) : (
                          <span
                            aria-disabled="true"
                            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#ECE8DE] bg-[#FAF9F5]/60 px-3 text-xs font-medium text-[#9CA7A2] dark:border-slate-800 dark:bg-card/50"
                          >
                            <ChevronLeft className="size-3.5" />
                            <span>{isBn ? "পূর্ববর্তী" : "Previous"}</span>
                          </span>
                        )}

                        {pageWindow.map((entry, idx) =>
                          entry === "ellipsis" ? (
                            <span
                              className="inline-flex h-9 min-w-8 items-center justify-center px-1 font-mono text-xs text-[#7A8782]"
                              key={`ellipsis-${idx}`}
                            >
                              …
                            </span>
                          ) : entry === pagination.page ? (
                            <span
                              aria-current="page"
                              className="inline-flex h-9 min-w-9 items-center justify-center rounded-lg bg-[#0C2E28] px-3 font-mono text-xs font-semibold text-white"
                              key={entry}
                            >
                              {formatCount(entry)}
                            </span>
                          ) : (
                            <Link
                              className="inline-flex h-9 min-w-9 items-center justify-center rounded-lg border border-[#E3DFD4] bg-[#FAF9F5] px-3 font-mono text-xs font-semibold text-[#111A18] transition hover:border-[#0C2E28] hover:bg-[#F7F5EF] dark:border-slate-700 dark:bg-card dark:text-slate-200"
                              href={pageHref(entry)}
                              key={entry}
                            >
                              {formatCount(entry)}
                            </Link>
                          ),
                        )}

                        {pagination.hasNextPage ? (
                          <Link
                            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#E3DFD4] bg-[#FAF9F5] px-3 text-xs font-semibold text-[#111A18] transition hover:border-[#0C2E28] hover:bg-[#F7F5EF] dark:border-slate-700 dark:bg-card dark:text-slate-200"
                            href={pageHref(pagination.page + 1)}
                          >
                            <span>{isBn ? "পরবর্তী" : "Next"}</span>
                            <ChevronRight className="size-3.5" />
                          </Link>
                        ) : (
                          <span
                            aria-disabled="true"
                            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#ECE8DE] bg-[#FAF9F5]/60 px-3 text-xs font-medium text-[#9CA7A2] dark:border-slate-800 dark:bg-card/50"
                          >
                            <span>{isBn ? "পরবর্তী" : "Next"}</span>
                            <ChevronRight className="size-3.5" />
                          </span>
                        )}
                      </div>
                    </nav>
                  ) : null}
                </>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D7D2C5] bg-[#FAF9F5] px-6 py-16 text-center dark:border-slate-700 dark:bg-card">
                  <span className="mb-3 inline-flex size-12 items-center justify-center rounded-xl border border-[#E3DFD4] bg-white text-[#0D9488] dark:border-slate-700 dark:bg-slate-900">
                    <PackageSearch className="size-6" />
                  </span>
                  <h2 className="text-lg font-semibold text-[#111A18] dark:text-white">
                    {uiText(locale, "commerce.noProducts")}
                  </h2>
                  <p className="mt-1 max-w-md text-sm text-[#5B6A65] dark:text-slate-400">
                    {uiText(locale, "commerce.trySearch")}
                  </p>
                  <Link
                    className="mt-5 inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-5 text-xs font-semibold !text-white transition hover:opacity-95"
                    href="/shop"
                    style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                  >
                    <RotateCcw className="size-3.5" />
                    <span>{uiText(locale, "commerce.resetFilters")}</span>
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Unified Architectural 3-Column Trust Strip */}
          <div className="grid grid-cols-1 divide-y divide-[#E3DFD4] overflow-hidden rounded-xl border border-[#E3DFD4] bg-[#FAF9F5] md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-card">
            {[
              {
                num: "01",
                Icon: ShieldCheck,
                titleEn: "Verified Inventory & Stock",
                titleBn: "ভেরিফায়েড স্টক ও মান নিয়ন্ত্রণ",
                descEn: "Every product is tracked live with accurate available stock counts.",
                descBn: "প্রতিটি পণ্যের লাইভ স্টক ও গুণগত মান নিশ্চিত করা হয়।",
              },
              {
                num: "02",
                Icon: CreditCard,
                titleEn: "bKash & SSLCommerz Checkout",
                titleBn: "বিকাশ ও কার্ডে নিরাপদ পেমেন্ট",
                descEn: "Pay smoothly via bKash, cards, Nagad, Rocket, or active gateways.",
                descBn: "বিকাশ, কার্ড, নগদ, রকেট ও অনলাইন গেটওয়ে দিয়ে সহজ পেমেন্ট।",
              },
              {
                num: "03",
                Icon: FileText,
                titleEn: "1-Page Official A4 Invoices",
                titleBn: "১-পৃষ্ঠার অফিসিয়াল A4 ইনভয়েস",
                descEn: "Product photos, delivery stepper, and single-page printable invoices.",
                descBn: "পণ্যের ছবিসহ অর্ডার ট্র্যাকিং ও ১-পৃষ্ঠার প্রিন্টযোগ্য ইনভয়েস।",
              },
            ].map((item) => {
              const TrustIcon = item.Icon;
              return (
                <div className="flex flex-col justify-between gap-4 p-6" key={item.num}>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-[#7A8782]">
                      {item.num}
                    </span>
                    <TrustIcon className="size-4 text-[#0D9488]" strokeWidth={1.7} />
                  </div>
                  <div>
                    <strong className="block text-[15px] font-semibold text-[#111A18] dark:text-white">
                      {isBn ? item.titleBn : item.titleEn}
                    </strong>
                    <p className="mt-1 text-xs leading-relaxed text-[#5B6A65] dark:text-slate-400">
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
