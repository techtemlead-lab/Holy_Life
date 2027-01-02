"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Boxes,
  ChevronDown,
  ChevronUp,
  Info,
  Layers,
  Pencil,
  Plus,
  Save,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type EditableVariantData = {
  id: string;
  name: string;
  nameBn: string | null;
  sku: string;
  price: number;
  compareAtPrice: number | null;
  stockOnHand: number;
  lowStockAt: number;
  isDefault: boolean;
  isActive: boolean;
};

const INPUT_CLASS =
  "h-10 w-full rounded-xl border border-input bg-background px-3.5 text-[13.5px] font-medium text-foreground shadow-2xs transition placeholder:font-normal placeholder:text-muted-foreground/70 focus:border-emerald-600 focus:outline-none focus:ring-3 focus:ring-emerald-600/15";

const LABEL_CLASS = "block text-[12.5px] font-semibold text-foreground";

const VARIANT_PRESETS = ["Standard", "250 gm", "500 ml", "60 Capsules", "Pack of 2"] as const;

function generateSku(productName: string, variantName: string): string {
  const token = `${productName} ${variantName}`
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.slice(0, 4))
    .join("-");
  const suffix = String(Math.floor(1000 + Math.random() * 9000));
  return token ? `HL-${token}-${suffix}` : `HL-VAR-${suffix}`;
}

function VariantInlineEditor({
  productId,
  variant,
  canEditProduct,
  onClose,
}: {
  productId: string;
  variant: EditableVariantData;
  canEditProduct: boolean;
  onClose: () => void;
}) {
  const [price, setPrice] = useState(String(variant.price));
  const [compare, setCompare] = useState(variant.compareAtPrice ? String(variant.compareAtPrice) : "");
  const [isActive, setIsActive] = useState(variant.isActive);

  const nPrice = Math.max(0, Number(price) || 0);
  const nCompare = Math.max(0, Number(compare) || 0);
  const savings =
    nCompare > nPrice && nPrice > 0 ? Math.round(((nCompare - nPrice) / nCompare) * 100) : 0;

  return (
    <form
      action={`/api/admin/commerce/products/${productId}/variants/${variant.id}`}
      className="space-y-4 border-t border-border/70 bg-muted/25 p-4 sm:px-5"
      method="post"
    >
      <input name="isActive" type="hidden" value={isActive ? "true" : "false"} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className={LABEL_CLASS} htmlFor={`var-name-${variant.id}`}>
            Variant name (English) <span className="text-rose-600">*</span>
          </label>
          <input
            className={cn(INPUT_CLASS, "mt-1.5")}
            defaultValue={variant.name}
            id={`var-name-${variant.id}`}
            maxLength={100}
            name="name"
            required
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor={`var-name-bn-${variant.id}`}>
            ভ্যারিয়েন্ট নাম (বাংলা)
          </label>
          <input
            className={cn(INPUT_CLASS, "mt-1.5")}
            defaultValue={variant.nameBn ?? ""}
            id={`var-name-bn-${variant.id}`}
            maxLength={100}
            name="nameBn"
            placeholder="Optional Bangla label"
          />
        </div>

        <div>
          <span className={LABEL_CLASS}>Availability</span>
          <div className="mt-1.5 grid h-10 grid-cols-2 gap-1 rounded-xl border border-input bg-background p-1">
            <button
              className={cn(
                "cursor-pointer rounded-lg text-[12px] font-semibold transition",
                isActive
                  ? "bg-emerald-700 text-white!"
                  : "text-muted-foreground hover:text-foreground",
              )}
              onClick={() => setIsActive(true)}
              style={isActive ? { color: "#ffffff" } : undefined}
              type="button"
            >
              Active
            </button>
            <button
              className={cn(
                "cursor-pointer rounded-lg text-[12px] font-semibold transition",
                !isActive
                  ? "bg-slate-700 text-white!"
                  : "text-muted-foreground hover:text-foreground",
              )}
              onClick={() => setIsActive(false)}
              style={!isActive ? { color: "#ffffff" } : undefined}
              type="button"
            >
              Inactive
            </button>
          </div>
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor={`var-price-${variant.id}`}>
            Sale price (BDT) <span className="text-rose-600">*</span>
          </label>
          <input
            className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
            id={`var-price-${variant.id}`}
            min="0"
            name="price"
            onChange={(e) => setPrice(e.target.value)}
            required
            step="0.01"
            type="number"
            value={price}
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label className={LABEL_CLASS} htmlFor={`var-compare-${variant.id}`}>
              Compare-at price (BDT)
            </label>
            {savings > 0 ? (
              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                -{savings}% OFF
              </span>
            ) : null}
          </div>
          <input
            className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
            id={`var-compare-${variant.id}`}
            min="0"
            name="compareAtPrice"
            onChange={(e) => setCompare(e.target.value)}
            placeholder="Optional"
            step="0.01"
            type="number"
            value={compare}
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor={`var-low-${variant.id}`}>
            Low-stock alert threshold
          </label>
          <input
            className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
            defaultValue={variant.lowStockAt}
            id={`var-low-${variant.id}`}
            min="0"
            name="lowStockAt"
            type="number"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <Info className="size-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <span>
            Stock ({variant.stockOnHand}) is audited in{" "}
            <Link
              className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
              href="/admin/commerce/products/inventory"
            >
              Inventory
            </Link>
            .
          </span>
        </p>

        <div className="flex items-center gap-2">
          <button
            className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-background px-3 text-[12px] font-semibold text-foreground transition hover:bg-secondary"
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-[12.5px] font-semibold text-white! shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={!canEditProduct}
            style={{ color: "#ffffff" }}
            type="submit"
          >
            <Save className="size-3.5" />
            Save Variant
          </button>
        </div>
      </div>
    </form>
  );
}

export function ProductVariantsStudio({
  productId,
  productName,
  variants,
  canEditProduct = true,
}: {
  productId: string;
  productName: string;
  variants: EditableVariantData[];
  canEditProduct?: boolean;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const addDialogRef = useRef<HTMLDialogElement>(null);

  // Add-variant modal fields
  const [newName, setNewName] = useState("");
  const [newSku, setNewSku] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newCompare, setNewCompare] = useState("");

  const nPrice = Math.max(0, Number(newPrice) || 0);
  const nCompare = Math.max(0, Number(newCompare) || 0);
  const newSavings =
    nCompare > nPrice && nPrice > 0 ? Math.round(((nCompare - nPrice) / nCompare) * 100) : 0;

  useEffect(() => {
    const dialog = addDialogRef.current;
    if (!dialog) return;
    if (addModalOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [addModalOpen]);

  function openAddModal() {
    setNewName("");
    setNewSku("");
    setNewPrice("");
    setNewCompare("");
    setAddModalOpen(true);
  }

  return (
    <>
      <section
        className="overflow-hidden rounded-2xl border border-border/85 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-16px_rgb(15_23_42/12%)]"
        id="product-variants"
      >
        {/* Clean Editorial Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-muted/25 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
              <Layers className="size-4.5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[15.5px] font-bold tracking-tight text-foreground">
                  Variants &amp; Pricing
                </h2>
                <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                  {variants.length}
                </span>
              </div>
              <p className="text-[12px] text-muted-foreground">
                Pack sizes, SKUs, sale pricing, and low-stock alert levels.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[12px] font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
              href="/admin/commerce/products/inventory"
            >
              <Boxes className="size-3.5 text-emerald-700 dark:text-emerald-400" />
              Adjust stock
              <ArrowUpRight className="size-3 text-muted-foreground" />
            </Link>

            {canEditProduct ? (
              <button
                className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-lg bg-[#0c2e28] px-3.5 text-[12px] font-semibold text-white! shadow-2xs transition hover:bg-emerald-800 dark:bg-emerald-700"
                onClick={openAddModal}
                style={{ color: "#ffffff" }}
                type="button"
              >
                <Plus className="size-3.5" />
                Add variant
              </button>
            ) : null}
          </div>
        </div>

        {/* Variants Table-Style Rows */}
        {variants.length > 0 ? (
          <div className="divide-y divide-border/70">
            <div className="hidden grid-cols-12 gap-4 bg-muted/15 px-5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground md:grid">
              <div className="col-span-4">Variant &amp; SKU</div>
              <div className="col-span-3">Pricing</div>
              <div className="col-span-2">Stock</div>
              <div className="col-span-1">Status</div>
              <div className="col-span-2 text-right">Action</div>
            </div>

            {variants.map((variant) => {
              const isOpen = expandedId === variant.id;
              const discountPct =
                variant.compareAtPrice && variant.compareAtPrice > variant.price && variant.price > 0
                  ? Math.round(
                      ((variant.compareAtPrice - variant.price) / variant.compareAtPrice) * 100,
                    )
                  : 0;
              const stockTone =
                variant.stockOnHand <= 0
                  ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
                  : variant.stockOnHand <= variant.lowStockAt
                    ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300";
              const stockLabel =
                variant.stockOnHand <= 0
                  ? "Out"
                  : variant.stockOnHand <= variant.lowStockAt
                    ? `${variant.stockOnHand} low`
                    : `${variant.stockOnHand} in stock`;

              return (
                <div key={variant.id}>
                  <div
                    className={cn(
                      "grid grid-cols-1 items-center gap-3 px-5 py-3.5 transition md:grid-cols-12 md:gap-4",
                      isOpen ? "bg-emerald-50/40 dark:bg-emerald-950/20" : "hover:bg-muted/20",
                    )}
                  >
                    <div className="min-w-0 md:col-span-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <strong className="text-[14px] font-bold text-foreground">
                          {variant.name}
                        </strong>
                        {variant.nameBn ? (
                          <span className="text-[12px] text-muted-foreground">
                            / {variant.nameBn}
                          </span>
                        ) : null}
                        {variant.isDefault ? (
                          <span className="rounded-full bg-[#0c2e28] px-2 py-0.5 text-[10px] font-semibold text-white dark:bg-emerald-800">
                            Default
                          </span>
                        ) : null}
                      </div>
                      <code className="mt-1 inline-block rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                        {variant.sku}
                      </code>
                    </div>

                    <div className="md:col-span-3">
                      <div className="flex flex-wrap items-baseline gap-1.5">
                        <strong className="text-[15px] font-bold tabular-nums text-foreground">
                          ৳{variant.price.toLocaleString("en-BD")}
                        </strong>
                        {discountPct > 0 ? (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                            -{discountPct}%
                          </span>
                        ) : null}
                      </div>
                      {variant.compareAtPrice && variant.compareAtPrice > variant.price ? (
                        <span className="text-[11.5px] tabular-nums text-muted-foreground line-through">
                          ৳{variant.compareAtPrice.toLocaleString("en-BD")}
                        </span>
                      ) : null}
                    </div>

                    <div className="md:col-span-2">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                          stockTone,
                        )}
                      >
                        {stockLabel}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">
                        Alert ≤ {variant.lowStockAt}
                      </span>
                    </div>

                    <div className="md:col-span-1">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 text-[12px] font-semibold",
                          variant.isActive
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-muted-foreground",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "size-1.5 rounded-full",
                            variant.isActive ? "bg-emerald-500" : "bg-slate-400",
                          )}
                        />
                        {variant.isActive ? "Active" : "Off"}
                      </span>
                    </div>

                    <div className="flex md:col-span-2 md:justify-end">
                      <button
                        aria-expanded={isOpen}
                        className={cn(
                          "inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[12px] font-semibold transition",
                          isOpen
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "border-border bg-card text-foreground hover:bg-secondary",
                        )}
                        onClick={() => setExpandedId(isOpen ? null : variant.id)}
                        type="button"
                      >
                        <Pencil className="size-3.5" />
                        <span>{isOpen ? "Close" : "Edit"}</span>
                        {isOpen ? (
                          <ChevronUp className="size-3.5" />
                        ) : (
                          <ChevronDown className="size-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isOpen ? (
                    <VariantInlineEditor
                      canEditProduct={canEditProduct}
                      onClose={() => setExpandedId(null)}
                      productId={productId}
                      variant={variant}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Layers className="size-6" />
            </div>
            <p className="mt-3 text-[14.5px] font-bold text-foreground">No variants added yet</p>
            <p className="mt-1 max-w-sm text-[12.5px] text-muted-foreground">
              Add at least one SKU and price so shoppers can purchase this product in the store.
            </p>
            {canEditProduct ? (
              <button
                className="mt-4 inline-flex h-9.5 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-[13px] font-semibold text-white! shadow-xs transition hover:bg-emerald-800"
                onClick={openAddModal}
                style={{ color: "#ffffff" }}
                type="button"
              >
                <Plus className="size-4" />
                Add first variant
              </button>
            ) : null}
          </div>
        )}
      </section>

      {/* Native <dialog> Modal for Adding a New Variant */}
      <dialog
        aria-labelledby="add-variant-dialog-title"
        className="m-auto w-[min(94vw,600px)] rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-slate-950/55 backdrop:backdrop-blur-[2px]"
        onCancel={(e) => {
          e.preventDefault();
          setAddModalOpen(false);
        }}
        onClick={(e) => {
          if (e.target === addDialogRef.current) setAddModalOpen(false);
        }}
        ref={addDialogRef}
      >
        {addModalOpen ? (
          <div className="overflow-hidden rounded-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-emerald-200/70 bg-[#edf9f3] px-5 py-4 dark:border-emerald-900/50 dark:bg-emerald-950/35">
              <div className="flex items-center gap-3">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#0c2e28] text-white shadow-xs dark:bg-emerald-800">
                  <Plus className="size-4.5" />
                </span>
                <div>
                  <h2
                    className="text-[15.5px] font-bold leading-snug text-foreground"
                    id="add-variant-dialog-title"
                  >
                    Add New Variant
                  </h2>
                  <p className="text-[12px] text-muted-foreground">
                    Create a new pack size, SKU, price, and atomic opening stock.
                  </p>
                </div>
              </div>
              <button
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10"
                onClick={() => setAddModalOpen(false)}
                type="button"
              >
                <X className="size-4" />
              </button>
            </div>

            <form
              action={`/api/admin/commerce/products/${productId}/variants`}
              className="space-y-4 p-5"
              method="post"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS} htmlFor="modal-var-name">
                    Variant name (English) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    autoFocus
                    className={cn(INPUT_CLASS, "mt-1.5")}
                    id="modal-var-name"
                    maxLength={100}
                    name="name"
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g., 500 ml Bottle"
                    required
                    value={newName}
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {VARIANT_PRESETS.map((preset) => (
                      <button
                        className={cn(
                          "cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition",
                          newName === preset
                            ? "border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "border-border bg-background text-muted-foreground hover:text-foreground",
                        )}
                        key={preset}
                        onClick={() => setNewName(preset)}
                        type="button"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS} htmlFor="modal-var-name-bn">
                    ভ্যারিয়েন্ট নাম (বাংলা)
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5")}
                    id="modal-var-name-bn"
                    maxLength={100}
                    name="nameBn"
                    placeholder="যেমন: ৫০০ মি.লি. বোতল"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className={LABEL_CLASS} htmlFor="modal-var-sku">
                      SKU <span className="text-rose-600">*</span>
                    </label>
                    <button
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                      onClick={() => setNewSku(generateSku(productName, newName))}
                      type="button"
                    >
                      <Sparkles className="size-3" />
                      Generate SKU
                    </button>
                  </div>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 font-mono uppercase")}
                    id="modal-var-sku"
                    maxLength={80}
                    name="sku"
                    onChange={(e) => setNewSku(e.target.value.toUpperCase())}
                    placeholder="e.g., HL-OIL-500ML"
                    required
                    value={newSku}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS} htmlFor="modal-var-price">
                    Sale price (BDT) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
                    id="modal-var-price"
                    min="0"
                    name="price"
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="0.00"
                    required
                    step="0.01"
                    type="number"
                    value={newPrice}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className={LABEL_CLASS} htmlFor="modal-var-compare">
                      Compare-at price (BDT)
                    </label>
                    {newSavings > 0 ? (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                        -{newSavings}% OFF
                      </span>
                    ) : null}
                  </div>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
                    id="modal-var-compare"
                    min="0"
                    name="compareAtPrice"
                    onChange={(e) => setNewCompare(e.target.value)}
                    placeholder="Optional"
                    step="0.01"
                    type="number"
                    value={newCompare}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS} htmlFor="modal-var-stock">
                    Opening stock
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
                    defaultValue="0"
                    id="modal-var-stock"
                    min="0"
                    name="stockOnHand"
                    type="number"
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS} htmlFor="modal-var-low">
                    Low-stock alert threshold
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
                    defaultValue="5"
                    id="modal-var-low"
                    min="0"
                    name="lowStockAt"
                    type="number"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border/70 pt-4">
                <button
                  className="inline-flex h-9.5 cursor-pointer items-center justify-center rounded-lg border border-border bg-background px-4 text-[12.5px] font-semibold text-foreground transition hover:bg-secondary"
                  onClick={() => setAddModalOpen(false)}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="inline-flex h-9.5 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-[12.5px] font-semibold text-white! shadow-xs transition hover:bg-emerald-800"
                  style={{ color: "#ffffff" }}
                  type="submit"
                >
                  <Plus className="size-3.5" />
                  Add Variant
                </button>
              </div>
            </form>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
