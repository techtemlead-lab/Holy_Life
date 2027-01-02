"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  ExternalLink,
  EyeOff,
  FileEdit,
  FolderPlus,
  ImagePlus,
  Languages,
  Link2,
  Loader2,
  Package,
  ShoppingCart,
  Sparkles,
  Star,
  Store,
  Tag,
  Upload,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

type TaxonomyOption = {
  id: string;
  name: string;
  nameBn: string | null;
};

type ProductStatusValue = "ACTIVE" | "DRAFT" | "INACTIVE";

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-input bg-background px-3.5 text-[14px] font-medium text-foreground shadow-2xs transition placeholder:font-normal placeholder:text-muted-foreground/70 focus:border-emerald-600 focus:outline-none focus:ring-3 focus:ring-emerald-600/15";

const TEXTAREA_CLASS =
  "w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-[14px] text-foreground shadow-2xs transition placeholder:text-muted-foreground/70 focus:border-emerald-600 focus:outline-none focus:ring-3 focus:ring-emerald-600/15";

const LABEL_CLASS = "block text-[13px] font-semibold text-foreground";

const VARIANT_PRESETS = ["Standard", "250 gm", "500 ml", "60 Capsules", "Pack of 2"] as const;

function slugPreview(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function generateSku(name: string): string {
  const token = name
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.slice(0, 4))
    .join("-");
  const suffix = String(Math.floor(1000 + Math.random() * 9000));
  return token ? `HL-${token}-${suffix}` : `HL-PROD-${suffix}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function SectionHeader({
  number,
  title,
  subtitle,
  pill,
  done,
  action,
}: {
  number: string;
  title: string;
  subtitle: string;
  pill?: string;
  done?: boolean;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-200/70 bg-[#edf9f3] px-5 py-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/35">
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={cn(
            "inline-flex size-9 shrink-0 items-center justify-center rounded-lg font-[family-name:var(--font-display-stack)] text-[13px] font-bold text-white shadow-xs",
            done ? "bg-emerald-600" : "bg-[#0c2e28] dark:bg-emerald-800",
          )}
        >
          {done ? <Check className="size-4 stroke-[2.5]" /> : number}
        </span>
        <div className="min-w-0">
          <h2 className="text-[15.5px] font-bold leading-snug tracking-tight text-foreground">
            {title}
          </h2>
          <p className="text-[12.5px] leading-snug text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {action}
        {pill ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500" />
            {pill}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function ProductCreateStudio({
  categories,
  brands,
  canManageTaxonomy = true,
}: {
  categories: TaxonomyOption[];
  brands: TaxonomyOption[];
  canManageTaxonomy?: boolean;
}) {
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const quickDialogRef = useRef<HTMLDialogElement>(null);

  // Local taxonomy lists so newly added categories/brands appear immediately
  const [categoryList, setCategoryList] = useState<TaxonomyOption[]>(categories);
  const [brandList, setBrandList] = useState<TaxonomyOption[]>(brands);

  // Quick-add modal state
  const [quickAddTarget, setQuickAddTarget] = useState<"category" | "brand" | null>(null);
  const [quickName, setQuickName] = useState("");
  const [quickNameBn, setQuickNameBn] = useState("");
  const [quickSlug, setQuickSlug] = useState("");
  const [quickDisplayOrder, setQuickDisplayOrder] = useState("100");
  const [quickDescription, setQuickDescription] = useState("");
  const [quickSaving, setQuickSaving] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [taxonomyNotice, setTaxonomyNotice] = useState<string | null>(null);

  // Core copy
  const [name, setName] = useState("");
  const [nameBn, setNameBn] = useState("");
  const [slug, setSlug] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [brandId, setBrandId] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [shortDescriptionBn, setShortDescriptionBn] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionBn, setDescriptionBn] = useState("");
  const [showBangla, setShowBangla] = useState(false);

  // Media
  const [photoMode, setPhotoMode] = useState<"upload" | "url">("upload");
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [imageAltBn, setImageAltBn] = useState("");
  const [photoPreview, setPhotoPreview] = useState("");
  const [pickedFile, setPickedFile] = useState<{ name: string; size: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  // Variant & pricing
  const [sku, setSku] = useState("");
  const [variantName, setVariantName] = useState("Standard");
  const [variantNameBn, setVariantNameBn] = useState("");
  const [price, setPrice] = useState("");
  const [compareAtPrice, setCompareAtPrice] = useState("");
  const [stockOnHand, setStockOnHand] = useState("0");
  const [lowStockAt, setLowStockAt] = useState("5");

  // Visibility
  const [status, setStatus] = useState<ProductStatusValue>("ACTIVE");
  const [isFeatured, setIsFeatured] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const selectedCategoryName = useMemo(
    () => categoryList.find((item) => item.id === categoryId)?.name ?? "Uncategorized",
    [categoryList, categoryId],
  );
  const selectedBrandName = useMemo(
    () => brandList.find((item) => item.id === brandId)?.name ?? null,
    [brandList, brandId],
  );

  useEffect(() => {
    const dialog = quickDialogRef.current;
    if (!dialog) return;
    if (quickAddTarget !== null) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [quickAddTarget]);

  function openQuickModal(target: "category" | "brand") {
    setQuickName("");
    setQuickNameBn("");
    setQuickSlug("");
    setQuickDisplayOrder("100");
    setQuickDescription("");
    setQuickError(null);
    setQuickAddTarget(target);
  }

  function closeQuickModal() {
    if (quickSaving) return;
    setQuickAddTarget(null);
    setQuickError(null);
  }

  async function handleQuickTaxonomySubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quickAddTarget || quickSaving) return;
    const trimmedName = quickName.trim();
    if (!trimmedName) {
      setQuickError("Name is required.");
      return;
    }

    setQuickSaving(true);
    setQuickError(null);
    try {
      const formData = new FormData();
      formData.set("name", trimmedName);
      if (quickNameBn.trim()) formData.set("nameBn", quickNameBn.trim());
      if (quickSlug.trim()) formData.set("slug", quickSlug.trim());
      if (quickDescription.trim()) formData.set("description", quickDescription.trim());
      if (quickAddTarget === "category") {
        formData.set("displayOrder", quickDisplayOrder.trim() || "100");
      }

      const endpoint =
        quickAddTarget === "category"
          ? "/api/admin/commerce/categories"
          : "/api/admin/commerce/brands";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: formData,
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; category?: TaxonomyOption; brand?: TaxonomyOption }
        | null;

      if (!response.ok || !payload?.ok) {
        setQuickError(
          payload?.error ??
            `Could not create ${quickAddTarget}. Check the name and slug.`,
        );
        return;
      }

      const created = quickAddTarget === "category" ? payload.category : payload.brand;
      if (!created) {
        setQuickError(`Unexpected response while creating ${quickAddTarget}.`);
        return;
      }

      if (quickAddTarget === "category") {
        setCategoryList((prev) => [...prev, created]);
        setCategoryId(created.id);
        setTaxonomyNotice(`Category "${created.name}" created and selected.`);
      } else {
        setBrandList((prev) => [...prev, created]);
        setBrandId(created.id);
        setTaxonomyNotice(`Brand "${created.name}" created and selected.`);
      }

      setQuickAddTarget(null);
      setQuickName("");
      setQuickNameBn("");
      setQuickSlug("");
      setQuickDisplayOrder("100");
      setQuickDescription("");
    } catch {
      setQuickError(`Network error while creating ${quickAddTarget}. Please try again.`);
    } finally {
      setQuickSaving(false);
    }
  }

  const effectiveSlug = slug.trim() || slugPreview(name) || "new-product";
  const numPrice = Math.max(0, Number(price) || 0);
  const numCompare = Math.max(0, Number(compareAtPrice) || 0);
  const savingsAmount = numCompare > numPrice && numPrice > 0 ? numCompare - numPrice : 0;
  const savingsPercent = savingsAmount > 0 ? Math.round((savingsAmount / numCompare) * 100) : 0;
  const numStock = Math.max(0, Number.parseInt(stockOnHand || "0", 10) || 0);
  const numLowThreshold = Math.max(0, Number.parseInt(lowStockAt || "5", 10) || 0);

  const identityDone = name.trim().length >= 2 && Boolean(categoryId);
  const photoDone = Boolean(photoPreview);
  const pricingDone = sku.trim().length >= 2 && numPrice > 0;
  const visibilityDone = true;

  const checklist = [
    { label: "Product name", done: name.trim().length >= 2 },
    { label: "Category selected", done: Boolean(categoryId) },
    { label: "Primary photo added", done: Boolean(photoPreview) },
    { label: "SKU assigned", done: sku.trim().length >= 2 },
    { label: "Sale price set", done: numPrice > 0 },
  ];
  const completedCount = checklist.filter((item) => item.done).length;
  const progressPct = Math.round((completedCount / checklist.length) * 100);

  function handlePhotoModeChange(next: "upload" | "url") {
    setPhotoMode(next);
    if (next === "upload") {
      setImageUrl("");
      if (urlInputRef.current) urlInputRef.current.value = "";
      if (!pickedFile) setPhotoPreview("");
    } else {
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      setPickedFile(null);
      setPhotoPreview(imageUrl.trim());
    }
  }

  function applySelectedFile(file: File | undefined) {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (!file) {
      setPickedFile(null);
      setPhotoPreview("");
      return;
    }
    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;
    setPickedFile({ name: file.name, size: file.size });
    setPhotoPreview(nextUrl);
  }

  const stockState =
    numStock <= 0
      ? { label: "Out of stock", cls: "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300", dot: "bg-rose-500" }
      : numStock <= numLowThreshold
        ? { label: "Low stock", cls: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300", dot: "bg-amber-500" }
        : { label: "In stock", cls: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300", dot: "bg-emerald-500" };

  return (
    <>
    <form
      action="/api/admin/commerce/products"
      className="space-y-5"
      encType="multipart/form-data"
      method="post"
      onSubmit={() => setSubmitting(true)}
    >
      <input name="status" type="hidden" value={status} />

      {/* Section Jump Bar + Bangla Toggle */}
      <nav
        aria-label="Product form sections"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-card p-2 shadow-2xs"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "product-identity", num: "01", label: "Identity", done: identityDone },
            { id: "product-photo", num: "02", label: "Photo", done: photoDone },
            { id: "product-pricing", num: "03", label: "Pricing & SKU", done: pricingDone },
            { id: "product-visibility", num: "04", label: "Visibility", done: visibilityDone },
          ].map((step) => (
            <a
              className="inline-flex items-center gap-2 rounded-lg border border-transparent px-3 py-1.5 text-[12.5px] font-semibold text-foreground transition hover:border-emerald-200 hover:bg-emerald-50/70 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/40"
              href={`#${step.id}`}
              key={step.id}
            >
              <span
                className={cn(
                  "inline-flex size-5 items-center justify-center rounded-md text-[10.5px] font-bold",
                  step.done ? "bg-emerald-600 text-white" : "bg-secondary text-muted-foreground",
                )}
              >
                {step.done ? <Check className="size-3 stroke-[3]" /> : step.num}
              </span>
              <span>{step.label}</span>
            </a>
          ))}
        </div>

        <button
          aria-expanded={showBangla}
          className={cn(
            "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition",
            showBangla
              ? "border-emerald-600/40 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
              : "border-border bg-background text-muted-foreground hover:text-foreground",
          )}
          onClick={() => setShowBangla((prev) => !prev)}
          type="button"
        >
          <Languages className="size-3.5" />
          <span>{showBangla ? "Hide বাংলা fields" : "+ বাংলা fields"}</span>
        </button>
      </nav>

      {/* Main 2-Column Grid */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* LEFT 8 COLUMNS */}
        <div className="space-y-6 xl:col-span-8">
          {/* SECTION 01: Identity & Copy */}
          <section
            className="overflow-hidden rounded-2xl border border-border/85 bg-card shadow-xs"
            id="product-identity"
          >
            <SectionHeader
              done={identityDone}
              number="01"
              pill="Visible in Public Shop"
              subtitle="Define the product name, category, brand, slug, and storefront copy."
              title="Product Identity & Catalog Copy"
            />

            <div className="space-y-5 p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label className={LABEL_CLASS} htmlFor="product-name">
                    Product name (English) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5")}
                    id="product-name"
                    maxLength={160}
                    name="name"
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Organic Extra Virgin Coconut Oil (500 ml)"
                    required
                    value={name}
                  />
                  <p className="mt-1.5 text-[12px] text-muted-foreground">
                    Store URL:{" "}
                    <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11.5px] text-foreground">
                      /shop/{effectiveSlug}
                    </code>
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className={LABEL_CLASS} htmlFor="product-category">
                      Category <span className="text-rose-600">*</span>
                    </label>
                    {canManageTaxonomy ? (
                      <button
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        onClick={() => openQuickModal("category")}
                        type="button"
                      >
                        <FolderPlus className="size-3" />
                        + Add category
                      </button>
                    ) : null}
                  </div>
                  <select
                    className={cn(INPUT_CLASS, "mt-1.5")}
                    id="product-category"
                    name="categoryId"
                    onChange={(e) => setCategoryId(e.target.value)}
                    required
                    value={categoryId}
                  >
                    <option value="">Select category</option>
                    {categoryList.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                        {item.nameBn ? ` — ${item.nameBn}` : ""}
                      </option>
                    ))}
                  </select>
                  {categoryList.length === 0 && canManageTaxonomy ? (
                    <p className="mt-1 text-[11.5px] text-amber-700 dark:text-amber-400">
                      No categories yet — click <strong>+ Add category</strong> to create one now.
                    </p>
                  ) : null}
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className={LABEL_CLASS} htmlFor="product-brand">
                      Brand <span className="font-normal text-muted-foreground">(optional)</span>
                    </label>
                    {canManageTaxonomy ? (
                      <button
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        onClick={() => openQuickModal("brand")}
                        type="button"
                      >
                        <Tag className="size-3" />
                        + Add brand
                      </button>
                    ) : null}
                  </div>
                  <select
                    className={cn(INPUT_CLASS, "mt-1.5")}
                    id="product-brand"
                    name="brandId"
                    onChange={(e) => setBrandId(e.target.value)}
                    value={brandId}
                  >
                    <option value="">No brand</option>
                    {brandList.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                        {item.nameBn ? ` — ${item.nameBn}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {taxonomyNotice ? (
                  <div
                    className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2 text-[12.5px] font-medium text-emerald-900 md:col-span-2 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                    role="status"
                  >
                    <span className="inline-flex items-center gap-2">
                      <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                      {taxonomyNotice}
                    </span>
                    <button
                      aria-label="Dismiss notice"
                      className="rounded p-0.5 hover:bg-emerald-200/60 dark:hover:bg-emerald-900/60"
                      onClick={() => setTaxonomyNotice(null)}
                      type="button"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ) : null}

                <div className="md:col-span-2">
                  <label className={LABEL_CLASS} htmlFor="product-slug">
                    Custom URL slug <span className="font-normal text-muted-foreground">(optional)</span>
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 font-mono text-[13px]")}
                    id="product-slug"
                    maxLength={100}
                    name="slug"
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="leave-blank-to-auto-generate"
                    value={slug}
                  />
                </div>

                <div className="md:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className={LABEL_CLASS} htmlFor="product-short-desc">
                      Short description
                    </label>
                    <span className="text-[11.5px] tabular-nums text-muted-foreground">
                      {shortDescription.length} / 300
                    </span>
                  </div>
                  <textarea
                    className={cn(TEXTAREA_CLASS, "mt-1.5")}
                    id="product-short-desc"
                    maxLength={300}
                    name="shortDescription"
                    onChange={(e) => setShortDescription(e.target.value)}
                    placeholder="Concise 1–2 line summary displayed on shop cards and search results"
                    rows={2}
                    value={shortDescription}
                  />
                </div>

                <div className="md:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className={LABEL_CLASS} htmlFor="product-desc">
                      Full description
                    </label>
                    <span className="text-[11.5px] tabular-nums text-muted-foreground">
                      {description.length} / 5000
                    </span>
                  </div>
                  <textarea
                    className={cn(TEXTAREA_CLASS, "mt-1.5")}
                    id="product-desc"
                    maxLength={5000}
                    name="description"
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ingredients, benefits, usage instructions, storage guidance, and quality details"
                    rows={5}
                    value={description}
                  />
                </div>
              </div>

              {/* Collapsible Bangla Panel (always mounted so inputs submit cleanly) */}
              <div
                className={cn(
                  "space-y-4 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20",
                  !showBangla && "hidden",
                )}
              >
                <div className="flex items-center gap-2 text-[12.5px] font-bold text-emerald-900 dark:text-emerald-200">
                  <Languages className="size-4" />
                  <span>বাংলা ক্যাটালগ তথ্য (Optional Bangla Storefront Copy)</span>
                </div>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className={LABEL_CLASS} htmlFor="product-name-bn">
                      পণ্যের নাম (বাংলা)
                    </label>
                    <input
                      className={cn(INPUT_CLASS, "mt-1.5")}
                      id="product-name-bn"
                      maxLength={160}
                      name="nameBn"
                      onChange={(e) => setNameBn(e.target.value)}
                      placeholder="যেমন: অর্গানিক এক্সট্রা ভার্জিন নারিকেল তেল (৫০০ মি.লি.)"
                      value={nameBn}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS} htmlFor="product-short-bn">
                      সংক্ষিপ্ত বিবরণ (বাংলা)
                    </label>
                    <textarea
                      className={cn(TEXTAREA_CLASS, "mt-1.5")}
                      id="product-short-bn"
                      maxLength={300}
                      name="shortDescriptionBn"
                      onChange={(e) => setShortDescriptionBn(e.target.value)}
                      placeholder="শপ কার্ডে দেখানোর জন্য সংক্ষিপ্ত পরিচিতি"
                      rows={2}
                      value={shortDescriptionBn}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS} htmlFor="product-desc-bn">
                      বিস্তারিত বিবরণ (বাংলা)
                    </label>
                    <textarea
                      className={cn(TEXTAREA_CLASS, "mt-1.5")}
                      id="product-desc-bn"
                      maxLength={5000}
                      name="descriptionBn"
                      onChange={(e) => setDescriptionBn(e.target.value)}
                      placeholder="উপাদান, উপকারিতা, ব্যবহারবিধি ও সংরক্ষণ নির্দেশনা"
                      rows={4}
                      value={descriptionBn}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 02: Primary Product Photo */}
          <section
            className="overflow-hidden rounded-2xl border border-border/85 bg-card shadow-xs"
            id="product-photo"
          >
            <SectionHeader
              done={photoDone}
              number="02"
              subtitle="Upload a crisp product image from your device or paste an HTTPS image link."
              title="Primary Product Photo"
            />

            <div className="space-y-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={LABEL_CLASS}>Photo source</span>
                <div className="inline-flex rounded-xl border border-border bg-muted/60 p-1">
                  <button
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition",
                      photoMode === "upload"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    onClick={() => handlePhotoModeChange("upload")}
                    type="button"
                  >
                    <Upload className="size-3.5" />
                    Upload Image
                  </button>
                  <button
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition",
                      photoMode === "url"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    onClick={() => handlePhotoModeChange("url")}
                    type="button"
                  >
                    <Link2 className="size-3.5" />
                    Image URL
                  </button>
                </div>
              </div>

              <div className={cn("space-y-2.5", photoMode !== "upload" && "hidden")}>
                <label
                  className={cn(
                    "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition",
                    dragging
                      ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30"
                      : "border-border bg-muted/25 hover:border-emerald-500/60 hover:bg-emerald-50/30",
                  )}
                  htmlFor={fileInputId}
                  onDragLeave={() => setDragging(false)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file && fileInputRef.current) {
                      const dt = new DataTransfer();
                      dt.items.add(file);
                      fileInputRef.current.files = dt.files;
                      applySelectedFile(file);
                    }
                  }}
                >
                  <div className="flex size-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                    <ImagePlus className="size-6" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-[13.5px] font-semibold text-foreground">
                      Drop product photo here or click to browse
                    </p>
                    <p className="text-[12px] text-muted-foreground">
                      JPG, PNG, or WebP · Max 5 MB · Square 1000×1000px looks sharpest
                    </p>
                  </div>
                </label>
                <input
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  id={fileInputId}
                  name="imageFile"
                  onChange={(e) => applySelectedFile(e.target.files?.[0])}
                  ref={fileInputRef}
                  type="file"
                />
                {pickedFile ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-[12.5px] font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                    <span className="truncate">
                      {pickedFile.name} ({formatBytes(pickedFile.size)})
                    </span>
                    <button
                      aria-label="Remove selected photo"
                      className="rounded p-1 hover:bg-emerald-200/60"
                      onClick={() => {
                        if (fileInputRef.current) fileInputRef.current.value = "";
                        applySelectedFile(undefined);
                      }}
                      type="button"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ) : null}
              </div>

              <div className={cn("space-y-1.5", photoMode !== "url" && "hidden")}>
                <label className={LABEL_CLASS} htmlFor="product-image-url">
                  HTTPS Image URL
                </label>
                <input
                  className={INPUT_CLASS}
                  id="product-image-url"
                  maxLength={2000}
                  name="imageUrl"
                  onChange={(e) => {
                    const next = e.target.value;
                    setImageUrl(next);
                    setPhotoPreview(next.trim());
                  }}
                  placeholder="https://example.com/product-photo.jpg"
                  ref={urlInputRef}
                  type="text"
                  value={imageUrl}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-border/70 pt-4 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLASS} htmlFor="product-image-alt">
                    Image alt text (English)
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5")}
                    id="product-image-alt"
                    maxLength={200}
                    name="imageAlt"
                    onChange={(e) => setImageAlt(e.target.value)}
                    placeholder="Accessible description for SEO"
                    value={imageAlt}
                  />
                </div>
                <div className={cn(!showBangla && "hidden")}>
                  <label className={LABEL_CLASS} htmlFor="product-image-alt-bn">
                    ছবির বিকল্প লেখা (বাংলা)
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5")}
                    id="product-image-alt-bn"
                    maxLength={200}
                    name="imageAltBn"
                    onChange={(e) => setImageAltBn(e.target.value)}
                    placeholder="ছবির সংক্ষিপ্ত বর্ণনা"
                    value={imageAltBn}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 03: Default Variant, Pricing & Opening Stock */}
          <section
            className="overflow-hidden rounded-2xl border border-border/85 bg-card shadow-xs"
            id="product-pricing"
          >
            <SectionHeader
              done={pricingDone}
              number="03"
              subtitle="SKU and opening stock are created atomically with movement ledger history."
              title="Default Variant, Pricing & Opening Stock"
            />

            <div className="space-y-5 p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className={LABEL_CLASS} htmlFor="product-sku">
                      SKU <span className="text-rose-600">*</span>
                    </label>
                    <button
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                      onClick={() => setSku(generateSku(name))}
                      type="button"
                    >
                      <Sparkles className="size-3" />
                      Generate SKU
                    </button>
                  </div>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 font-mono uppercase")}
                    id="product-sku"
                    maxLength={80}
                    name="sku"
                    onChange={(e) => setSku(e.target.value.toUpperCase())}
                    placeholder="e.g., HL-OIL-500ML"
                    required
                    value={sku}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS} htmlFor="product-variant-name">
                    Variant name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5")}
                    id="product-variant-name"
                    maxLength={100}
                    name="variantName"
                    onChange={(e) => setVariantName(e.target.value)}
                    placeholder="Standard"
                    required
                    value={variantName}
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {VARIANT_PRESETS.map((preset) => (
                      <button
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[11px] font-medium transition",
                          variantName === preset
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "border-border text-muted-foreground hover:text-foreground",
                        )}
                        key={preset}
                        onClick={() => setVariantName(preset)}
                        type="button"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={cn("md:col-span-2", !showBangla && "hidden")}>
                  <label className={LABEL_CLASS} htmlFor="product-variant-bn">
                    ভ্যারিয়েন্ট নাম (বাংলা)
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5")}
                    id="product-variant-bn"
                    maxLength={100}
                    name="variantNameBn"
                    onChange={(e) => setVariantNameBn(e.target.value)}
                    placeholder="স্ট্যান্ডার্ড"
                    value={variantNameBn}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS} htmlFor="product-price">
                    Sale price (BDT) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
                    id="product-price"
                    min="0"
                    name="price"
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="e.g., 650"
                    required
                    step="0.01"
                    type="number"
                    value={price}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className={LABEL_CLASS} htmlFor="product-compare-price">
                      Compare-at price (BDT)
                    </label>
                    {savingsPercent > 0 ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                        Save ৳{savingsAmount} · {savingsPercent}% OFF
                      </span>
                    ) : null}
                  </div>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
                    id="product-compare-price"
                    min="0"
                    name="compareAtPrice"
                    onChange={(e) => setCompareAtPrice(e.target.value)}
                    placeholder="Optional original price"
                    step="0.01"
                    type="number"
                    value={compareAtPrice}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className={LABEL_CLASS} htmlFor="product-stock">
                      Opening stock
                    </label>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold",
                        stockState.cls,
                      )}
                    >
                      <span aria-hidden="true" className={cn("size-1.5 rounded-full", stockState.dot)} />
                      {stockState.label}
                    </span>
                  </div>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
                    id="product-stock"
                    min="0"
                    name="stockOnHand"
                    onChange={(e) => setStockOnHand(e.target.value)}
                    type="number"
                    value={stockOnHand}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS} htmlFor="product-low-stock">
                    Low-stock alert threshold
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
                    id="product-low-stock"
                    min="0"
                    name="lowStockAt"
                    onChange={(e) => setLowStockAt(e.target.value)}
                    type="number"
                    value={lowStockAt}
                  />
                  <p className="mt-1 text-[11.5px] text-muted-foreground">
                    Inventory warns automatically when stock drops to or below this number.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 04: Visibility & Placement */}
          <section
            className="overflow-hidden rounded-2xl border border-border/85 bg-card shadow-xs"
            id="product-visibility"
          >
            <SectionHeader
              done={visibilityDone}
              number="04"
              subtitle="Control storefront visibility and featured catalog placement."
              title="Visibility & Placement"
            />

            <div className="space-y-4 p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {[
                  {
                    value: "ACTIVE" as const,
                    title: "Active in shop",
                    desc: "Visible & purchasable now",
                    icon: Store,
                  },
                  {
                    value: "DRAFT" as const,
                    title: "Save as draft",
                    desc: "Prepare before publishing",
                    icon: FileEdit,
                  },
                  {
                    value: "INACTIVE" as const,
                    title: "Hidden / inactive",
                    desc: "Not shown in storefront",
                    icon: EyeOff,
                  },
                ].map((opt) => {
                  const IconComp = opt.icon;
                  const active = status === opt.value;
                  return (
                    <button
                      className={cn(
                        "rounded-xl border p-3.5 text-left transition",
                        active
                          ? "border-emerald-600 bg-emerald-50/75 shadow-2xs dark:bg-emerald-950/50"
                          : "border-border bg-background hover:bg-muted/40",
                      )}
                      key={opt.value}
                      onClick={() => setStatus(opt.value)}
                      type="button"
                    >
                      <IconComp
                        className={cn(
                          "size-4",
                          active ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground",
                        )}
                      />
                      <strong className="mt-2 block text-[13px] font-bold text-foreground">
                        {opt.title}
                      </strong>
                      <span className="text-[11.5px] text-muted-foreground">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-secondary/25 p-4 transition hover:border-amber-300">
                <div className="flex items-center gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300">
                    <Star className="size-4" />
                  </div>
                  <div>
                    <strong className="block text-[13.5px] font-semibold text-foreground">
                      Featured product
                    </strong>
                    <span className="text-[12px] text-muted-foreground">
                      Highlight this product earlier in the public shop &amp; homepage shelves.
                    </span>
                  </div>
                </div>
                <input
                  checked={isFeatured}
                  className="size-4.5 accent-emerald-600"
                  name="isFeatured"
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  type="checkbox"
                />
              </label>
            </div>
          </section>
        </div>

        {/* RIGHT 4 COLUMNS: Sticky Live Shop Preview & Submit */}
        <aside className="space-y-4 xl:sticky xl:top-20 xl:col-span-4">
          <div className="overflow-hidden rounded-2xl border border-border/85 bg-card shadow-sm">
            <div className="flex items-center justify-between border-b border-border/70 bg-muted/35 px-4 py-2.5">
              <span className="text-[11.5px] font-bold uppercase tracking-wider text-muted-foreground">
                Live Shop Preview
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
                  status === "ACTIVE"
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                    : status === "DRAFT"
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                      : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
                )}
              >
                {status}
              </span>
            </div>

            <div className="p-4">
              <div className="overflow-hidden rounded-xl border border-border/80 bg-background">
                <div className="relative aspect-square w-full overflow-hidden bg-gradient-to-br from-emerald-50 to-slate-100 dark:from-emerald-950/40 dark:to-slate-900">
                  {photoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      alt={imageAlt || name || "Product preview"}
                      className="h-full w-full object-cover"
                      src={photoPreview}
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground">
                      <Package className="size-10 opacity-50" />
                      <span className="text-[12px] font-medium">Primary product photo</span>
                    </div>
                  )}
                  <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                    {isFeatured ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10.5px] font-bold text-slate-950 shadow-xs">
                        <Star className="size-2.5 fill-current" />
                        Featured
                      </span>
                    ) : null}
                    {savingsPercent > 0 ? (
                      <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10.5px] font-bold text-white shadow-xs">
                        -{savingsPercent}%
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-2.5 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
                    <span className="rounded-full bg-secondary px-2 py-0.5 font-medium text-foreground">
                      {selectedCategoryName}
                    </span>
                    {selectedBrandName ? <span>{selectedBrandName}</span> : null}
                  </div>

                  <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-foreground">
                    {name.trim() || "Your Product Name"}
                  </h3>

                  {shortDescription.trim() ? (
                    <p className="line-clamp-2 text-[12px] text-muted-foreground">
                      {shortDescription}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded bg-secondary px-1.5 py-0.5 font-medium text-foreground">
                      {variantName || "Standard"}
                    </span>
                    {sku.trim() ? (
                      <code className="rounded bg-secondary/70 px-1.5 py-0.5 font-mono text-muted-foreground">
                        {sku}
                      </code>
                    ) : null}
                  </div>

                  <div className="flex items-end justify-between border-t border-border/70 pt-2.5">
                    <div>
                      <strong className="block text-[18px] font-bold tabular-nums text-foreground">
                        {numPrice > 0 ? `৳${numPrice.toLocaleString("en-BD")}` : "৳0"}
                      </strong>
                      {savingsPercent > 0 ? (
                        <span className="text-[11.5px] tabular-nums text-muted-foreground line-through">
                          ৳{numCompare.toLocaleString("en-BD")}
                        </span>
                      ) : null}
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold",
                        stockState.cls,
                      )}
                    >
                      <span aria-hidden="true" className={cn("size-1.5 rounded-full", stockState.dot)} />
                      {numStock > 0 ? `${numStock} left` : "Out"}
                    </span>
                  </div>

                  <div className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#0c2e28] text-[12.5px] font-semibold text-white opacity-90">
                    <ShoppingCart className="size-3.5" />
                    Add to cart
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Readiness Checklist + Submit CTA */}
          <div className="space-y-4 rounded-2xl border border-border/85 bg-card p-4 shadow-sm">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[12.5px]">
                <strong className="font-semibold text-foreground">Catalog readiness</strong>
                <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {completedCount}/{checklist.length}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <ul className="space-y-1.5 pt-1">
                {checklist.map((item) => (
                  <li className="flex items-center gap-2 text-[12.5px]" key={item.label}>
                    {item.done ? (
                      <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Circle className="size-4 shrink-0 text-muted-foreground/60" />
                    )}
                    <span className={item.done ? "font-medium text-foreground" : "text-muted-foreground"}>
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-[14px] font-semibold text-white! shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-70"
              disabled={submitting}
              style={{ color: "#ffffff" }}
              type="submit"
            >
              {submitting ? <Loader2 className="size-4 animate-spin" /> : <Package className="size-4" />}
              <span>{submitting ? "Creating product..." : "Create Product"}</span>
            </button>
          </div>
        </aside>
      </div>
    </form>

    <dialog
      aria-labelledby="quick-taxonomy-title"
      className="m-auto w-[min(92vw,520px)] rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-slate-950/55 backdrop:backdrop-blur-[2px]"
      onCancel={(e) => {
        e.preventDefault();
        closeQuickModal();
      }}
      onClick={(e) => {
        if (e.target === quickDialogRef.current) closeQuickModal();
      }}
      ref={quickDialogRef}
    >
      {quickAddTarget ? (
        <div className="overflow-hidden rounded-2xl">
          <div className="flex items-start justify-between gap-3 border-b border-emerald-200/70 bg-[#edf9f3] px-5 py-4 dark:border-emerald-900/50 dark:bg-emerald-950/35">
            <div className="flex items-center gap-3">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#0c2e28] text-white shadow-xs dark:bg-emerald-800">
                {quickAddTarget === "category" ? (
                  <FolderPlus className="size-4.5" />
                ) : (
                  <Tag className="size-4.5" />
                )}
              </span>
              <div>
                <h2 className="text-[15.5px] font-bold leading-snug text-foreground" id="quick-taxonomy-title">
                  {quickAddTarget === "category" ? "Add New Category" : "Add New Brand"}
                </h2>
                <p className="text-[12px] text-muted-foreground">
                  Creates immediately and selects it for this product.
                </p>
              </div>
            </div>
            <button
              aria-label="Close modal"
              className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10"
              disabled={quickSaving}
              onClick={closeQuickModal}
              type="button"
            >
              <X className="size-4" />
            </button>
          </div>

          <form className="space-y-4 p-5" onSubmit={handleQuickTaxonomySubmit}>
            {quickError ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200" role="alert">
                {quickError}
              </div>
            ) : null}

            <div>
              <label className={LABEL_CLASS} htmlFor="quick-tax-name">
                Name (English) <span className="text-rose-600">*</span>
              </label>
              <input
                autoFocus
                className={cn(INPUT_CLASS, "mt-1.5")}
                id="quick-tax-name"
                maxLength={100}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder={
                  quickAddTarget === "category"
                    ? "e.g., Herbal Oils"
                    : "e.g., Holy Life Naturals"
                }
                required
                value={quickName}
              />
              <p className="mt-1 text-[11.5px] text-muted-foreground">
                Slug preview:{" "}
                <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                  {slugPreview(quickSlug || quickName) || "auto-generated"}
                </code>
              </p>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="quick-tax-name-bn">
                নাম (বাংলা) <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <input
                className={cn(INPUT_CLASS, "mt-1.5")}
                id="quick-tax-name-bn"
                maxLength={100}
                onChange={(e) => setQuickNameBn(e.target.value)}
                placeholder={
                  quickAddTarget === "category"
                    ? "যেমন: হার্বাল তেল"
                    : "যেমন: হলি লাইফ ন্যাচারালস"
                }
                value={quickNameBn}
              />
            </div>

            <div className={cn("grid grid-cols-1 gap-4", quickAddTarget === "category" && "sm:grid-cols-2")}>
              <div>
                <label className={LABEL_CLASS} htmlFor="quick-tax-slug">
                  Custom slug <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <input
                  className={cn(INPUT_CLASS, "mt-1.5 font-mono text-[13px]")}
                  id="quick-tax-slug"
                  maxLength={100}
                  onChange={(e) => setQuickSlug(e.target.value)}
                  placeholder="auto-generated"
                  value={quickSlug}
                />
              </div>

              {quickAddTarget === "category" ? (
                <div>
                  <label className={LABEL_CLASS} htmlFor="quick-tax-order">
                    Display order
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
                    id="quick-tax-order"
                    min="0"
                    onChange={(e) => setQuickDisplayOrder(e.target.value)}
                    type="number"
                    value={quickDisplayOrder}
                  />
                </div>
              ) : null}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="quick-tax-description">
                Description <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <textarea
                className={cn(TEXTAREA_CLASS, "mt-1.5")}
                id="quick-tax-description"
                maxLength={500}
                onChange={(e) => setQuickDescription(e.target.value)}
                placeholder={`Short note about this ${quickAddTarget}`}
                rows={2}
                value={quickDescription}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
              <Link
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                href={
                  quickAddTarget === "category"
                    ? "/admin/commerce/products/categories"
                    : "/admin/commerce/products/brands"
                }
                rel="noreferrer"
                target="_blank"
              >
                {quickAddTarget === "category" ? "Manage all categories" : "Manage all brands"}
                <ExternalLink className="size-3" />
              </Link>
              <div className="flex items-center gap-2">
                <button
                  className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-background px-3.5 text-[12.5px] font-semibold text-foreground transition hover:bg-secondary disabled:opacity-60"
                  disabled={quickSaving}
                  onClick={closeQuickModal}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-[12.5px] font-semibold text-white! shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-70"
                  disabled={quickSaving}
                  style={{ color: "#ffffff" }}
                  type="submit"
                >
                  {quickSaving ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                  <span>{quickSaving ? "Saving..." : "Save & Select"}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </dialog>
    </>
  );
}
