/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { CheckCircle2, PackageX, Plus, ShoppingBag, Star } from "lucide-react";
import { Card } from "@/components/ui/card";
import { formatMoney } from "@/lib/commerce/money";
import { availableStock } from "@/lib/commerce/stock";
import { intlLocale, type Locale } from "@/lib/i18n/config";
import { localizedOptionalText, localizedText } from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";

type StoreProduct = {
  id: string;
  slug: string;
  name: string;
  nameBn: string | null;
  shortDescription: string | null;
  shortDescriptionBn: string | null;
  category: { name: string; nameBn: string | null };
  brand: { name: string; nameBn: string | null } | null;
  images: Array<{ url: string; altText: string | null; altTextBn: string | null }>;
  variants: Array<{
    id: string;
    name: string;
    nameBn: string | null;
    price: { toString(): string };
    compareAtPrice: { toString(): string } | null;
    stockOnHand: number;
    reservedStock: number;
  }>;
  reviews: Array<{ rating: number }>;
};

export function ProductCard({ product, locale = "en" }: { product: StoreProduct; locale?: Locale }) {
  const variant = product.variants[0];
  if (!variant) return null;

  const isBn = locale === "bn";
  const numberLocale = intlLocale(locale);
  const formatCount = (value: number) => new Intl.NumberFormat(numberLocale).format(value);
  const image = product.images[0];
  const average = product.reviews.length
    ? product.reviews.reduce((sum, item) => sum + item.rating, 0) / product.reviews.length
    : 0;
  const stock = availableStock(variant.stockOnHand, variant.reservedStock);
  const priceNum = Number(variant.price);
  const compareNum = variant.compareAtPrice ? Number(variant.compareAtPrice) : 0;
  const savings = compareNum > priceNum ? Math.round(compareNum - priceNum) : 0;
  const savingsPct = compareNum > priceNum ? Math.round(((compareNum - priceNum) / compareNum) * 100) : 0;

  const name = localizedText(locale, product.name, product.nameBn);
  const categoryName = localizedText(locale, product.category.name, product.category.nameBn);
  const brandName = product.brand ? localizedText(locale, product.brand.name, product.brand.nameBn) : null;
  const imageAlt = image ? localizedOptionalText(locale, image.altText, image.altTextBn) ?? name : name;
  const extraOptions = Math.max(0, product.variants.length - 1);

  return (
    <Card className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-400 hover:shadow-lg dark:border-slate-800 dark:bg-card">
      <Link
        aria-label={name}
        className="relative block aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
        href={`/shop/${product.slug}`}
      >
        {image ? (
          <img
            alt={imageAlt}
            className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
            decoding="async"
            loading="eager"
            src={image.url}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-400">
            <ShoppingBag className="size-8 text-teal-600/70" />
            <span className="text-[11px] font-semibold">{categoryName}</span>
          </div>
        )}

        {/* Top-left stock status badge */}
        {stock <= 0 ? (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
            <PackageX className="size-3" />
            {uiText(locale, "commerce.outOfStock")}
          </span>
        ) : stock <= 5 ? (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
            {isBn ? `মাত্র ${formatCount(stock)}টি বাকি` : `Only ${formatCount(stock)} left`}
          </span>
        ) : (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-emerald-700 shadow-2xs backdrop-blur-xs">
            <CheckCircle2 className="size-3" />
            {isBn ? "স্টকে আছে" : "In stock"}
          </span>
        )}

        {/* Top-right savings / verified badge */}
        {savings > 0 ? (
          <span className="absolute right-2 top-2 rounded-md bg-[#DDF7E8] px-2 py-0.5 text-[10px] font-extrabold text-[#0F7B43] shadow-2xs">
            ৳{formatCount(savings)} OFF {savingsPct >= 5 ? `· -${savingsPct}%` : ""}
          </span>
        ) : (
          <span className="absolute right-2 top-2 rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-bold text-teal-800 shadow-2xs backdrop-blur-xs">
            {isBn ? "ভেরিফায়েড" : "Verified"}
          </span>
        )}
      </Link>

      <div className="mt-3 flex flex-1 flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[10.5px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {categoryName}
              {brandName ? ` · ${brandName}` : ""}
            </span>
            <div
              aria-label={`${average.toFixed(1)} out of 5`}
              className="commerce-rating inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-bold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
            >
              {average ? (
                <>
                  <Star className="size-3 fill-amber-500 text-amber-500" />
                  <span>
                    {average.toFixed(1)} ({formatCount(product.reviews.length)})
                  </span>
                </>
              ) : (
                <span>{uiText(locale, "commerce.newProduct")}</span>
              )}
            </div>
          </div>

          <h2 className="line-clamp-2 min-h-[2.6rem] text-[15px] font-bold leading-snug text-slate-950 dark:text-white">
            <Link className="transition hover:text-[#0D9488]" href={`/shop/${product.slug}`}>
              {name}
            </Link>
          </h2>
        </div>

        <div className="space-y-3 pt-1">
          <div className="commerce-price-row flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-2">
              <strong className="text-lg font-extrabold tabular-nums text-slate-950 dark:text-white">
                {formatMoney(variant.price.toString(), "BDT", numberLocale)}
              </strong>
              {compareNum > priceNum ? (
                <del className="text-xs font-medium tabular-nums text-slate-400">
                  {formatMoney(variant.compareAtPrice!.toString(), "BDT", numberLocale)}
                </del>
              ) : null}
            </div>
            {extraOptions > 0 ? (
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                +{formatCount(extraOptions)} {isBn ? "অপশন" : "opts"}
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Link
              className="inline-flex h-9 items-center justify-center rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50/60 hover:text-teal-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              href={`/shop/${product.slug}`}
            >
              {isBn ? "বিস্তারিত" : "Details"}
            </Link>

            <form action="/api/commerce/cart/add" className="m-0" method="post">
              <input name="variantId" type="hidden" value={variant.id} />
              <input name="quantity" type="hidden" value="1" />
              <button
                className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1 rounded-xl px-2 text-xs font-bold text-white shadow-xs transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={stock <= 0}
                style={{ color: "#ffffff", backgroundColor: stock <= 0 ? "#94a3b8" : "#0D9488" }}
                type="submit"
              >
                <Plus className="size-3.5" />
                <span>{stock <= 0 ? (isBn ? "স্টক নেই" : "Sold out") : isBn ? "কার্টে যোগ" : "Add"}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </Card>
  );
}
