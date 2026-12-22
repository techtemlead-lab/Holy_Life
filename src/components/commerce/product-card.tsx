/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Plus, ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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

export function ProductCard({
  product,
  locale = "en",
  index,
}: {
  product: StoreProduct;
  locale?: Locale;
  index?: number;
}) {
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
  const savingsPct = compareNum > priceNum ? Math.round(((compareNum - priceNum) / compareNum) * 100) : 0;

  const name = localizedText(locale, product.name, product.nameBn);
  const categoryName = localizedText(locale, product.category.name, product.category.nameBn);
  const brandName = product.brand ? localizedText(locale, product.brand.name, product.brand.nameBn) : null;
  const imageAlt = image ? localizedOptionalText(locale, image.altText, image.altTextBn) ?? name : name;
  const extraOptions = Math.max(0, product.variants.length - 1);
  const num = index !== undefined ? String(index + 1).padStart(2, "0") : null;

  return (
    <article className="group flex h-full flex-col justify-between border-b border-r border-[#E3DFD4] bg-white p-5 transition-colors hover:bg-[#F7F5EF] dark:border-slate-800 dark:bg-card dark:hover:bg-slate-900/50">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex min-w-0 items-center gap-2">
            {num ? (
              <span className="font-mono font-semibold text-[#7A8782]">{num}</span>
            ) : (
              <span className="truncate font-semibold uppercase tracking-[0.1em] text-[#0D9488]">
                {categoryName}
              </span>
            )}
            {stock <= 0 ? (
              <Badge
                className="h-5 shrink-0 rounded-full border-rose-200 bg-rose-50 px-2 text-[10px] font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
                variant="outline"
              >
                {uiText(locale, "commerce.outOfStock")}
              </Badge>
            ) : savingsPct >= 5 ? (
              <Badge
                className="h-5 shrink-0 rounded-full border-teal-200 bg-teal-50/80 px-2 font-mono text-[10px] font-medium text-[#0F766E] dark:border-teal-900 dark:bg-teal-950/60 dark:text-teal-300"
                variant="outline"
              >
                -{formatCount(savingsPct)}%
              </Badge>
            ) : stock <= 5 ? (
              <Badge
                className="h-5 shrink-0 rounded-full border-amber-200 bg-amber-50 px-2 text-[10px] font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
                variant="outline"
              >
                {isBn ? `মাত্র ${formatCount(stock)}টি` : `Only ${formatCount(stock)} left`}
              </Badge>
            ) : null}
          </div>
          <Link aria-label={name} className="shrink-0" href={`/shop/${product.slug}`}>
            <ArrowUpRight className="size-4 text-[#0C2E28]/60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#0D9488] dark:text-slate-400" />
          </Link>
        </div>

        <Link
          aria-label={name}
          className="relative block aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#EFECE3] dark:bg-slate-800"
          href={`/shop/${product.slug}`}
        >
          {image ? (
            <img
              alt={imageAlt}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              decoding="async"
              loading="eager"
              src={image.url}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-400">
              <ShoppingBag className="size-7 text-[#0D9488]" />
              <span className="text-[11px] font-medium">{categoryName}</span>
            </div>
          )}
        </Link>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="truncate text-[#5B6A65] dark:text-slate-400">
              {categoryName}
              {brandName ? ` · ${brandName}` : ""}
            </span>
            <span
              aria-label={`${average.toFixed(1)} out of 5`}
              className="commerce-rating shrink-0 font-medium text-[#7A8782] dark:text-slate-400"
            >
              {average
                ? `★ ${average.toFixed(1)} (${formatCount(product.reviews.length)})`
                : uiText(locale, "commerce.newProduct")}
            </span>
          </div>

          <h2 className="line-clamp-2 min-h-[2.65rem] text-[17px] font-semibold leading-snug tracking-tight text-[#111A18] dark:text-white">
            <Link className="transition-colors hover:text-[#0D9488]" href={`/shop/${product.slug}`}>
              {name}
            </Link>
          </h2>
        </div>
      </div>

      <div className="mt-4 space-y-3 pt-1">
        <div className="commerce-price-row flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <strong className="text-[15px] font-bold tabular-nums text-[#111A18] dark:text-white">
              {formatMoney(variant.price.toString(), "BDT", numberLocale)}
            </strong>
            {compareNum > priceNum ? (
              <del className="text-xs tabular-nums text-[#7A8782]">
                {formatMoney(variant.compareAtPrice!.toString(), "BDT", numberLocale)}
              </del>
            ) : null}
          </div>
          {extraOptions > 0 ? (
            <span className="font-mono text-[10.5px] font-medium text-[#7A8782]">
              +{formatCount(extraOptions)} {isBn ? "অপশন" : "opts"}
            </span>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-2.5 border-t border-[#ECE8DE] pt-3 dark:border-slate-800">
          <Link
            className="inline-flex items-center gap-1 text-xs font-semibold !text-[#0C2E28] transition hover:!text-[#0D9488] dark:!text-teal-300"
            href={`/shop/${product.slug}`}
          >
            <span>{isBn ? "বিস্তারিত" : "Details"}</span>
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>

          <form action="/api/commerce/cart/add" className="m-0" method="post">
            <input name="variantId" type="hidden" value={variant.id} />
            <input name="quantity" type="hidden" value="1" />
            <button
              className="inline-flex h-8.5 cursor-pointer items-center justify-center gap-1 rounded-lg px-3 text-xs font-semibold !text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-55"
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
    </article>
  );
}
