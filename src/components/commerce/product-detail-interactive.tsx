/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { CheckCircle2, Minus, PackageX, Plus, ShoppingBag, Tag } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

type GalleryImage = {
  id: string;
  url: string;
  alt: string;
};

type SerializedVariant = {
  id: string;
  name: string;
  sku: string;
  price: number;
  compareAtPrice: number | null;
  stock: number;
};

function formatBdt(amount: number, numberLocale: string) {
  return `BDT ${new Intl.NumberFormat(numberLocale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

export function ProductDetailGallery({
  images,
  fallbackLabel,
  stock,
  savings,
  savingsPct,
  locale,
}: {
  images: GalleryImage[];
  fallbackLabel: string;
  stock: number;
  savings: number;
  savingsPct: number;
  locale: Locale;
}) {
  const isBn = locale === "bn";
  const [activeIndex, setActiveIndex] = useState(0);
  const current = images[activeIndex] ?? images[0] ?? null;

  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-card">
        {current ? (
          <img
            alt={current.alt}
            className="absolute inset-0 h-full w-full object-cover"
            decoding="async"
            loading="eager"
            src={current.url}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400">
            <ShoppingBag className="size-12 text-teal-600/70" />
            <span className="text-sm font-bold tracking-wide">{fallbackLabel}</span>
          </div>
        )}

        {/* Top-left stock pill */}
        {stock <= 0 ? (
          <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-xs font-bold text-white shadow-md">
            <PackageX className="size-3.5" />
            {isBn ? "স্টক নেই" : "Out of stock"}
          </span>
        ) : stock <= 5 ? (
          <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-white shadow-md">
            {isBn ? `মাত্র ${stock}টি বাকি` : `Only ${stock} left`}
          </span>
        ) : (
          <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-emerald-700 shadow-md backdrop-blur-sm">
            <CheckCircle2 className="size-3.5" />
            {isBn ? "স্টকে আছে" : "In stock"}
          </span>
        )}

        {/* Top-right savings pill */}
        {savings > 0 ? (
          <span className="absolute right-3.5 top-3.5 rounded-lg bg-[#DDF7E8] px-3 py-1 text-xs font-extrabold text-[#0F7B43] shadow-md">
            ৳{Math.round(savings)} OFF {savingsPct >= 5 ? `· -${savingsPct}%` : ""}
          </span>
        ) : (
          <span className="absolute right-3.5 top-3.5 rounded-lg bg-white/95 px-3 py-1 text-xs font-bold text-teal-800 shadow-md backdrop-blur-sm">
            {isBn ? "ভেরিফায়েড পণ্য" : "Verified"}
          </span>
        )}
      </div>

      {images.length > 1 ? (
        <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-5">
          {images.map((img, idx) => (
            <button
              aria-label={`View image ${idx + 1}`}
              className={cn(
                "relative aspect-square cursor-pointer overflow-hidden rounded-xl border-2 bg-white transition",
                activeIndex === idx
                  ? "border-[#0D9488] ring-2 ring-teal-500/20"
                  : "border-slate-200 hover:border-teal-300 dark:border-slate-700",
              )}
              key={img.id}
              onClick={() => setActiveIndex(idx)}
              type="button"
            >
              <img
                alt={img.alt}
                className="absolute inset-0 h-full w-full object-cover"
                decoding="async"
                loading="eager"
                src={img.url}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ProductVariantPicker({
  variants,
  locale,
  numberLocale,
}: {
  variants: SerializedVariant[];
  locale: Locale;
  numberLocale: string;
}) {
  const isBn = locale === "bn";
  const initialIndex = Math.max(
    0,
    variants.findIndex((v) => v.stock > 0),
  );
  const [selectedId, setSelectedId] = useState(variants[initialIndex]?.id ?? variants[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);

  const selected = variants.find((v) => v.id === selectedId) ?? variants[0];
  if (!selected) return null;

  const maxQty = selected.stock > 0 ? Math.min(100, selected.stock) : 1;
  const safeQty = Math.max(1, Math.min(quantity, maxQty));
  const savings =
    selected.compareAtPrice && selected.compareAtPrice > selected.price
      ? selected.compareAtPrice - selected.price
      : 0;
  const savingsPct =
    selected.compareAtPrice && selected.compareAtPrice > selected.price
      ? Math.round((savings / selected.compareAtPrice) * 100)
      : 0;
  const subtotal = selected.price * safeQty;

  const selectVariant = (variant: SerializedVariant) => {
    setSelectedId(variant.id);
    if (variant.stock > 0 && quantity > variant.stock) {
      setQuantity(Math.max(1, variant.stock));
    }
  };

  return (
    <div className="space-y-5">
      <input name="variantId" type="hidden" value={selected.id} />

      {/* Live Price Block */}
      <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <strong className="text-3xl font-extrabold tracking-tight tabular-nums text-slate-950 dark:text-white">
            {formatBdt(selected.price, numberLocale)}
          </strong>
          {selected.compareAtPrice && selected.compareAtPrice > selected.price ? (
            <del className="text-base font-medium tabular-nums text-slate-400">
              {formatBdt(selected.compareAtPrice, numberLocale)}
            </del>
          ) : null}
          {savings > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#DDF7E8] px-2.5 py-0.5 text-xs font-extrabold text-[#0F7B43]">
              <Tag className="size-3" />
              {isBn ? `সাশ্রয় ৳${Math.round(savings)}` : `Save ৳${Math.round(savings)}`}
              {savingsPct >= 5 ? ` (-${savingsPct}%)` : ""}
            </span>
          ) : null}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs font-semibold">
          {selected.stock > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="size-3.5" />
              {isBn
                ? `${new Intl.NumberFormat(numberLocale).format(selected.stock)}টি স্টকে উপলব্ধ`
                : `${new Intl.NumberFormat(numberLocale).format(selected.stock)} available in stock`}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
              <PackageX className="size-3.5" />
              {isBn ? "বর্তমানে স্টক নেই" : "Currently out of stock"}
            </span>
          )}
          <span className="text-slate-300 dark:text-slate-600">•</span>
          <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400">
            SKU: {selected.sku}
          </span>
        </div>
      </div>

      {/* Clickable Variant Option Cards (only shown when product has multiple active options) */}
      {variants.length > 1 ? (
        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {isBn ? "অপশন নির্বাচন করুন" : "Select Option"}
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {variants.map((variant) => {
              const isSelected = variant.id === selected.id;
              const disabled = variant.stock <= 0;
              return (
                <button
                  className={cn(
                    "flex cursor-pointer flex-col items-start gap-0.5 rounded-xl border-2 px-3.5 py-2.5 text-left transition",
                    isSelected
                      ? "border-[#0D9488] bg-teal-50/70 shadow-2xs dark:bg-teal-950/35"
                      : "border-slate-200 bg-white hover:border-teal-300 dark:border-slate-700 dark:bg-slate-900",
                    disabled && "cursor-not-allowed opacity-55",
                  )}
                  disabled={disabled}
                  key={variant.id}
                  onClick={() => selectVariant(variant)}
                  type="button"
                >
                  <span className="text-xs font-bold text-slate-950 dark:text-white">{variant.name}</span>
                  <span className="flex w-full items-center justify-between gap-2 text-[11px]">
                    <strong className="font-extrabold tabular-nums text-[#0D9488]">
                      {formatBdt(variant.price, numberLocale)}
                    </strong>
                    <span className={disabled ? "font-semibold text-rose-600" : "text-slate-500"}>
                      {disabled
                        ? isBn
                          ? "স্টক নেই"
                          : "Sold out"
                        : `${new Intl.NumberFormat(numberLocale).format(variant.stock)} ${isBn ? "টি" : "left"}`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Quantity Stepper + Live Subtotal */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <label
            className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400"
            htmlFor="pdp-quantity-input"
          >
            {isBn ? "পরিমাণ" : "Quantity"}
          </label>
          <div className="inline-flex h-11 items-center rounded-xl border border-slate-200 bg-white p-1 shadow-2xs dark:border-slate-700 dark:bg-slate-900">
            <button
              aria-label="Decrease quantity"
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
              disabled={safeQty <= 1 || selected.stock <= 0}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              type="button"
            >
              <Minus className="size-4" />
            </button>
            <input
              className="w-12 border-0 bg-transparent text-center text-sm font-extrabold tabular-nums text-slate-950 focus:outline-none dark:text-white [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              id="pdp-quantity-input"
              max={maxQty}
              min={1}
              name="quantity"
              onChange={(e) => {
                const parsed = Number.parseInt(e.target.value, 10);
                if (Number.isFinite(parsed)) setQuantity(Math.max(1, Math.min(parsed, maxQty)));
              }}
              type="number"
              value={safeQty}
            />
            <button
              aria-label="Increase quantity"
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
              disabled={safeQty >= maxQty || selected.stock <= 0}
              onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
              type="button"
            >
              <Plus className="size-4" />
            </button>
          </div>
        </div>

        <div className="text-right">
          <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-400">
            {isBn ? "সাবটোটাল" : "Subtotal"}
          </span>
          <strong className="text-xl font-extrabold tabular-nums text-slate-950 dark:text-white">
            {formatBdt(subtotal, numberLocale)}
          </strong>
        </div>
      </div>
    </div>
  );
}
