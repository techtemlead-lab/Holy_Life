"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Archive,
  Check,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  FileEdit,
  FileText,
  FolderPlus,
  Globe,
  Image as ImageIcon,
  ImagePlus,
  Link2,
  Loader2,
  Package,
  RefreshCw,
  RotateCcw,
  Save,
  ShoppingCart,
  Star,
  Store,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

type TaxonomyOption = {
  id: string;
  name: string;
  nameBn: string | null;
};

export type ProductStatusValue = "ACTIVE" | "DRAFT" | "INACTIVE" | "ARCHIVED";

export type EditableProductData = {
  id: string;
  name: string;
  nameBn: string | null;
  slug: string;
  categoryId: string;
  brandId: string | null;
  status: ProductStatusValue;
  isFeatured: boolean;
  shortDescription: string | null;
  shortDescriptionBn: string | null;
  description: string | null;
  descriptionBn: string | null;
  primaryImage: {
    url: string;
    altText: string | null;
    altTextBn: string | null;
  } | null;
};

export type PreviewVariantData = {
  name: string;
  sku: string;
  price: number;
  compareAtPrice: number | null;
  stockOnHand: number;
  lowStockAt: number;
} | null;

type EditorTab = "details" | "media" | "visibility";

const INPUT_CLASS =
  "h-10.5 w-full rounded-xl border border-input bg-background px-3.5 text-[13.5px] font-medium text-foreground shadow-2xs transition placeholder:font-normal placeholder:text-muted-foreground/70 focus:border-emerald-600 focus:outline-none focus:ring-3 focus:ring-emerald-600/15";

const TEXTAREA_CLASS =
  "w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-[13.5px] leading-relaxed text-foreground shadow-2xs transition placeholder:text-muted-foreground/70 focus:border-emerald-600 focus:outline-none focus:ring-3 focus:ring-emerald-600/15";

const LABEL_CLASS = "block text-[12.5px] font-semibold text-foreground";

function slugPreview(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ProductEditStudio({
  product,
  defaultVariant,
  categories,
  brands,
  canEditProduct = true,
  canManageTaxonomy = true,
}: {
  product: EditableProductData;
  defaultVariant: PreviewVariantData;
  categories: TaxonomyOption[];
  brands: TaxonomyOption[];
  canEditProduct?: boolean;
  canManageTaxonomy?: boolean;
}) {
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const quickDialogRef = useRef<HTMLDialogElement>(null);

  // Navigation & Language state
  const [activeTab, setActiveTab] = useState<EditorTab>("details");
  const [copyLang, setCopyLang] = useState<"en" | "bn">("en");
  const [previewLang, setPreviewLang] = useState<"en" | "bn">("en");

  // Taxonomy lists & quick-add modal
  const [categoryList, setCategoryList] = useState<TaxonomyOption[]>(categories);
  const [brandList, setBrandList] = useState<TaxonomyOption[]>(brands);
  const [quickAddTarget, setQuickAddTarget] = useState<"category" | "brand" | null>(null);
  const [quickName, setQuickName] = useState("");
  const [quickNameBn, setQuickNameBn] = useState("");
  const [quickSlug, setQuickSlug] = useState("");
  const [quickDisplayOrder, setQuickDisplayOrder] = useState("100");
  const [quickDescription, setQuickDescription] = useState("");
  const [quickSaving, setQuickSaving] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [taxonomyNotice, setTaxonomyNotice] = useState<string | null>(null);

  // Editable core fields
  const [name, setName] = useState(product.name);
  const [nameBn, setNameBn] = useState(product.nameBn ?? "");
  const [slug, setSlug] = useState(product.slug);
  const [categoryId, setCategoryId] = useState(product.categoryId);
  const [brandId, setBrandId] = useState(product.brandId ?? "");
  const [shortDescription, setShortDescription] = useState(product.shortDescription ?? "");
  const [shortDescriptionBn, setShortDescriptionBn] = useState(product.shortDescriptionBn ?? "");
  const [description, setDescription] = useState(product.description ?? "");
  const [descriptionBn, setDescriptionBn] = useState(product.descriptionBn ?? "");

  // Media fields
  const [photoMode, setPhotoMode] = useState<"upload" | "url">("upload");
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState(product.primaryImage?.altText ?? product.name);
  const [imageAltBn, setImageAltBn] = useState(
    product.primaryImage?.altTextBn ?? product.nameBn ?? "",
  );
  const [replacementPreview, setReplacementPreview] = useState("");
  const [pickedFile, setPickedFile] = useState<{ name: string; size: number } | null>(null);
  const [removePrimaryImage, setRemovePrimaryImage] = useState(false);
  const [dragging, setDragging] = useState(false);

  // Visibility fields
  const [status, setStatus] = useState<ProductStatusValue>(product.status);
  const [isFeatured, setIsFeatured] = useState(product.isFeatured);
  const [submitting, setSubmitting] = useState(false);

  const hasBanglaContent = Boolean(
    nameBn.trim() || shortDescriptionBn.trim() || descriptionBn.trim() || imageAltBn.trim(),
  );

  const hasUnsavedChanges = useMemo(() => {
    const initialAlt = product.primaryImage?.altText ?? product.name;
    const initialAltBn = product.primaryImage?.altTextBn ?? product.nameBn ?? "";
    return (
      name !== product.name ||
      nameBn !== (product.nameBn ?? "") ||
      slug !== product.slug ||
      categoryId !== product.categoryId ||
      brandId !== (product.brandId ?? "") ||
      shortDescription !== (product.shortDescription ?? "") ||
      shortDescriptionBn !== (product.shortDescriptionBn ?? "") ||
      description !== (product.description ?? "") ||
      descriptionBn !== (product.descriptionBn ?? "") ||
      imageAlt !== initialAlt ||
      imageAltBn !== initialAltBn ||
      status !== product.status ||
      isFeatured !== product.isFeatured ||
      removePrimaryImage ||
      Boolean(pickedFile) ||
      Boolean(imageUrl.trim())
    );
  }, [
    name,
    nameBn,
    slug,
    categoryId,
    brandId,
    shortDescription,
    shortDescriptionBn,
    description,
    descriptionBn,
    imageAlt,
    imageAltBn,
    status,
    isFeatured,
    removePrimaryImage,
    pickedFile,
    imageUrl,
    product,
  ]);

  const selectedCategory = useMemo(
    () => categoryList.find((item) => item.id === categoryId) ?? null,
    [categoryList, categoryId],
  );
  const selectedBrand = useMemo(
    () => brandList.find((item) => item.id === brandId) ?? null,
    [brandList, brandId],
  );

  const effectiveSlug = slug.trim() || slugPreview(name) || product.slug;
  const effectivePreviewPhoto =
    replacementPreview || (removePrimaryImage ? "" : (product.primaryImage?.url ?? ""));

  const numPrice = defaultVariant?.price ?? 0;
  const numCompare = defaultVariant?.compareAtPrice ?? 0;
  const savingsAmount = numCompare > numPrice && numPrice > 0 ? numCompare - numPrice : 0;
  const savingsPercent = savingsAmount > 0 ? Math.round((savingsAmount / numCompare) * 100) : 0;
  const numStock = defaultVariant?.stockOnHand ?? 0;
  const numLowThreshold = defaultVariant?.lowStockAt ?? 5;

  const stockState =
    numStock <= 0
      ? {
          label: "Out",
          cls: "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300",
          dot: "bg-rose-500",
        }
      : numStock <= numLowThreshold
        ? {
            label: `${numStock} left`,
            cls: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300",
            dot: "bg-amber-500",
          }
        : {
            label: `${numStock} left`,
            cls: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300",
            dot: "bg-emerald-500",
          };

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
          payload?.error ?? `Could not create ${quickAddTarget}. Check the name and slug.`,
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

  function clearReplacementInputs() {
    setImageUrl("");
    if (urlInputRef.current) urlInputRef.current.value = "";
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setPickedFile(null);
    setReplacementPreview("");
  }

  function handleResetChanges() {
    setName(product.name);
    setNameBn(product.nameBn ?? "");
    setSlug(product.slug);
    setCategoryId(product.categoryId);
    setBrandId(product.brandId ?? "");
    setShortDescription(product.shortDescription ?? "");
    setShortDescriptionBn(product.shortDescriptionBn ?? "");
    setDescription(product.description ?? "");
    setDescriptionBn(product.descriptionBn ?? "");
    setImageAlt(product.primaryImage?.altText ?? product.name);
    setImageAltBn(product.primaryImage?.altTextBn ?? product.nameBn ?? "");
    setStatus(product.status);
    setIsFeatured(product.isFeatured);
    setRemovePrimaryImage(false);
    clearReplacementInputs();
  }

  function handlePhotoModeChange(next: "upload" | "url") {
    setPhotoMode(next);
    if (next === "upload") {
      setImageUrl("");
      if (urlInputRef.current) urlInputRef.current.value = "";
      if (!pickedFile) setReplacementPreview("");
    } else {
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      setPickedFile(null);
      setReplacementPreview(imageUrl.trim());
    }
  }

  function applySelectedFile(file: File | undefined) {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (!file) {
      setPickedFile(null);
      setReplacementPreview("");
      return;
    }
    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;
    setPickedFile({ name: file.name, size: file.size });
    setReplacementPreview(nextUrl);
    setRemovePrimaryImage(false);
  }

  function handleRemoveToggle(checked: boolean) {
    setRemovePrimaryImage(checked);
    if (checked) clearReplacementInputs();
  }

  const previewTitle =
    previewLang === "bn" ? nameBn.trim() || name.trim() || product.name : name.trim() || product.name;
  const previewShort =
    previewLang === "bn"
      ? shortDescriptionBn.trim() || shortDescription.trim()
      : shortDescription.trim();
  const previewCat =
    previewLang === "bn"
      ? selectedCategory?.nameBn || selectedCategory?.name || "Uncategorized"
      : selectedCategory?.name || "Uncategorized";
  const previewBrand =
    previewLang === "bn"
      ? selectedBrand?.nameBn || selectedBrand?.name || null
      : selectedBrand?.name || null;

  return (
    <>
      <form
        action={`/api/admin/commerce/products/${product.id}`}
        className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12"
        encType="multipart/form-data"
        method="post"
        onSubmit={() => setSubmitting(true)}
      >
        <input name="status" type="hidden" value={status} />
        <input name="isFeatured" type="hidden" value={isFeatured ? "true" : "false"} />

        {/* LEFT 8 COLUMNS: Sleek Tabbed Editor Card */}
        <div className="overflow-hidden rounded-2xl border border-border/85 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-16px_rgb(15_23_42/12%)] xl:col-span-8">
          {/* Tab Bar + EN/BN Segmented Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 bg-muted/25 px-3 pt-2.5 pb-2.5 sm:px-4">
            <div aria-label="Editor sections" className="flex flex-wrap items-center gap-1" role="tablist">
              {[
                { id: "details" as const, label: "Details & Copy", icon: FileText },
                { id: "media" as const, label: "Media & Photo", icon: ImageIcon },
                { id: "visibility" as const, label: "Visibility & SEO", icon: Globe },
              ].map((tab) => {
                const IconComp = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    aria-selected={active}
                    className={cn(
                      "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-[12.5px] font-semibold transition",
                      active
                        ? "bg-card text-emerald-800 shadow-xs ring-1 ring-border/80 dark:text-emerald-300"
                        : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
                    )}
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    role="tab"
                    type="button"
                  >
                    <IconComp className="size-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="inline-flex rounded-lg border border-border bg-background p-0.5 shadow-2xs">
              <button
                className={cn(
                  "cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition",
                  copyLang === "en"
                    ? "bg-[#0c2e28] text-white! dark:bg-emerald-700"
                    : "text-muted-foreground hover:text-foreground",
                )}
                onClick={() => {
                  setCopyLang("en");
                  setPreviewLang("en");
                }}
                style={copyLang === "en" ? { color: "#ffffff" } : undefined}
                type="button"
              >
                EN
              </button>
              <button
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition",
                  copyLang === "bn"
                    ? "bg-[#0c2e28] text-white! dark:bg-emerald-700"
                    : "text-muted-foreground hover:text-foreground",
                )}
                onClick={() => {
                  setCopyLang("bn");
                  setPreviewLang("bn");
                }}
                style={copyLang === "bn" ? { color: "#ffffff" } : undefined}
                type="button"
              >
                <span>বাংলা</span>
                {hasBanglaContent && copyLang !== "bn" ? (
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500" />
                ) : null}
              </button>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            {/* TAB 1: Details & Copy */}
            <div className={cn("space-y-5", activeTab !== "details" && "hidden")}>
              {/* English Copy Fields */}
              <div className={cn("space-y-5", copyLang !== "en" && "hidden")}>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <label className={LABEL_CLASS} htmlFor="edit-product-name">
                      Product name <span className="text-rose-600">*</span>
                    </label>
                    <input
                      className={cn(INPUT_CLASS, "mt-1.5 text-[14.5px] font-semibold")}
                      id="edit-product-name"
                      maxLength={160}
                      name="name"
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Organic Extra Virgin Coconut Oil (500 ml)"
                      required
                      value={name}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label className={LABEL_CLASS} htmlFor="edit-product-category">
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
                      id="edit-product-category"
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
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label className={LABEL_CLASS} htmlFor="edit-product-brand">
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
                      id="edit-product-brand"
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
                      className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/85 px-3.5 py-2 text-[12.5px] font-medium text-emerald-900 md:col-span-2 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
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
                    <div className="flex items-center justify-between gap-2">
                      <label className={LABEL_CLASS} htmlFor="edit-product-slug">
                        URL slug <span className="text-rose-600">*</span>
                      </label>
                      <button
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-semibold text-muted-foreground transition hover:border-emerald-300 hover:text-emerald-800"
                        onClick={() => {
                          const generated = slugPreview(name);
                          if (generated) setSlug(generated);
                        }}
                        type="button"
                      >
                        <RefreshCw className="size-3" />
                        Sync from name
                      </button>
                    </div>
                    <div className="mt-1.5 flex overflow-hidden rounded-xl border border-input bg-background shadow-2xs focus-within:border-emerald-600 focus-within:ring-3 focus-within:ring-emerald-600/15">
                      <span className="inline-flex shrink-0 items-center border-r border-border bg-muted/45 px-3 font-mono text-[12px] text-muted-foreground">
                        /shop/
                      </span>
                      <input
                        className="h-10.5 min-w-0 flex-1 bg-transparent px-3 font-mono text-[13px] font-medium text-foreground focus:outline-none"
                        id="edit-product-slug"
                        maxLength={100}
                        name="slug"
                        onChange={(e) => setSlug(e.target.value)}
                        placeholder="product-url-slug"
                        required
                        value={slug}
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <div className="flex items-center justify-between">
                      <label className={LABEL_CLASS} htmlFor="edit-product-short-desc">
                        Short description
                      </label>
                      <span className="text-[11px] tabular-nums text-muted-foreground">
                        {shortDescription.length} / 300
                      </span>
                    </div>
                    <textarea
                      className={cn(TEXTAREA_CLASS, "mt-1.5")}
                      id="edit-product-short-desc"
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
                      <label className={LABEL_CLASS} htmlFor="edit-product-desc">
                        Full description
                      </label>
                      <span className="text-[11px] tabular-nums text-muted-foreground">
                        {description.length} / 5000
                      </span>
                    </div>
                    <textarea
                      className={cn(TEXTAREA_CLASS, "mt-1.5")}
                      id="edit-product-desc"
                      maxLength={5000}
                      name="description"
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Ingredients, benefits, usage instructions, storage guidance, and quality details"
                      rows={6}
                      value={description}
                    />
                  </div>
                </div>
              </div>

              {/* Bangla Copy Fields */}
              <div className={cn("space-y-4", copyLang !== "bn" && "hidden")}>
                <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/45 px-4 py-3 text-[12.5px] text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/25 dark:text-emerald-200">
                  বাংলা কপি আপডেট করলে বাংলা ভাষা সিলেক্ট করা ভিজিটররা শপে নিচের তথ্যগুলো দেখবেন। খালি রাখলে ইংরেজি তথ্য দেখানো হবে।
                </div>

                <div>
                  <label className={LABEL_CLASS} htmlFor="edit-product-name-bn">
                    পণ্যের নাম (বাংলা)
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 text-[14.5px] font-semibold")}
                    id="edit-product-name-bn"
                    maxLength={160}
                    name="nameBn"
                    onChange={(e) => setNameBn(e.target.value)}
                    placeholder="যেমন: অর্গানিক এক্সট্রা ভার্জিন নারিকেল তেল (৫০০ মি.লি.)"
                    value={nameBn}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className={LABEL_CLASS} htmlFor="edit-product-short-bn">
                      সংক্ষিপ্ত বিবরণ (বাংলা)
                    </label>
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {shortDescriptionBn.length} / 300
                    </span>
                  </div>
                  <textarea
                    className={cn(TEXTAREA_CLASS, "mt-1.5")}
                    id="edit-product-short-bn"
                    maxLength={300}
                    name="shortDescriptionBn"
                    onChange={(e) => setShortDescriptionBn(e.target.value)}
                    placeholder="শপ কার্ডে দেখানোর জন্য ১–২ লাইনের সংক্ষিপ্ত পরিচিতি"
                    rows={2}
                    value={shortDescriptionBn}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className={LABEL_CLASS} htmlFor="edit-product-desc-bn">
                      বিস্তারিত বিবরণ (বাংলা)
                    </label>
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {descriptionBn.length} / 5000
                    </span>
                  </div>
                  <textarea
                    className={cn(TEXTAREA_CLASS, "mt-1.5")}
                    id="edit-product-desc-bn"
                    maxLength={5000}
                    name="descriptionBn"
                    onChange={(e) => setDescriptionBn(e.target.value)}
                    placeholder="উপাদান, উপকারিতা, ব্যবহারবিধি ও সংরক্ষণ নির্দেশনা"
                    rows={6}
                    value={descriptionBn}
                  />
                </div>
              </div>
            </div>

            {/* TAB 2: Media & Photo */}
            <div className={cn("space-y-5", activeTab !== "media" && "hidden")}>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
                {/* Left: Current Photo Card */}
                <div className="space-y-3 md:col-span-5">
                  <span className={LABEL_CLASS}>Current storefront photo</span>
                  <div className="overflow-hidden rounded-2xl border border-border bg-secondary/20">
                    <div className="relative aspect-square w-full overflow-hidden bg-gradient-to-br from-emerald-50 to-slate-100 dark:from-emerald-950/35 dark:to-slate-900">
                      {product.primaryImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          alt={product.primaryImage.altText ?? product.name}
                          className={cn(
                            "h-full w-full object-cover transition",
                            removePrimaryImage && "opacity-25 grayscale",
                          )}
                          src={product.primaryImage.url}
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground">
                          <Package className="size-9 opacity-45" />
                          <span className="text-[12px] font-medium">No image uploaded yet</span>
                        </div>
                      )}
                      {removePrimaryImage ? (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="rounded-full bg-rose-600 px-3 py-1 text-[11.5px] font-bold text-white shadow-sm">
                            Removing on save
                          </span>
                        </div>
                      ) : null}
                    </div>

                    {product.primaryImage ? (
                      <div className="space-y-2.5 border-t border-border/70 bg-card p-3">
                        <p className="truncate font-mono text-[10.5px] text-muted-foreground">
                          {product.primaryImage.url}
                        </p>
                        <label
                          className={cn(
                            "flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-[12px] font-semibold transition",
                            removePrimaryImage
                              ? "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
                              : "border-border bg-background text-muted-foreground hover:border-rose-300 hover:text-rose-700",
                          )}
                        >
                          <input
                            checked={removePrimaryImage}
                            className="size-3.5 accent-rose-600"
                            name="removePrimaryImage"
                            onChange={(e) => handleRemoveToggle(e.target.checked)}
                            type="checkbox"
                          />
                          <Trash2 className="size-3.5" />
                          <span>Remove primary image</span>
                        </label>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Right: Upload / URL Switcher */}
                <div className="space-y-4 md:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={LABEL_CLASS}>
                      {product.primaryImage ? "Replace photo" : "Upload product photo"}
                    </span>
                    <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
                      <button
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition",
                          photoMode === "upload"
                            ? "bg-card text-foreground shadow-2xs"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                        onClick={() => handlePhotoModeChange("upload")}
                        type="button"
                      >
                        <Upload className="size-3.5" />
                        Upload
                      </button>
                      <button
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition",
                          photoMode === "url"
                            ? "bg-card text-foreground shadow-2xs"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                        onClick={() => handlePhotoModeChange("url")}
                        type="button"
                      >
                        <Link2 className="size-3.5" />
                        HTTPS URL
                      </button>
                    </div>
                  </div>

                  <div className={cn("space-y-2.5", photoMode !== "upload" && "hidden")}>
                    <label
                      className={cn(
                        "flex min-h-[208px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition",
                        dragging
                          ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30"
                          : "border-border bg-muted/20 hover:border-emerald-500/60 hover:bg-emerald-50/30",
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
                          Drop image here or click to browse
                        </p>
                        <p className="text-[12px] text-muted-foreground">
                          JPG, PNG, or WebP · Max 5 MB · 1000×1000px recommended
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
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2 text-[12.5px] font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                        <span className="truncate">
                          Ready: {pickedFile.name} ({formatBytes(pickedFile.size)})
                        </span>
                        <button
                          aria-label="Clear selected file"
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

                  <div className={cn("space-y-2", photoMode !== "url" && "hidden")}>
                    <label className={LABEL_CLASS} htmlFor="edit-product-image-url">
                      Image URL (HTTPS)
                    </label>
                    <input
                      className={INPUT_CLASS}
                      id="edit-product-image-url"
                      maxLength={2000}
                      name="imageUrl"
                      onChange={(e) => {
                        const next = e.target.value;
                        setImageUrl(next);
                        setReplacementPreview(next.trim());
                        if (next.trim()) setRemovePrimaryImage(false);
                      }}
                      placeholder="https://example.com/product-photo.jpg"
                      ref={urlInputRef}
                      type="text"
                      value={imageUrl}
                    />
                    <p className="text-[11.5px] text-muted-foreground">
                      The image is securely downloaded and stored in your platform media database on save.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-border/70 pt-5 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLASS} htmlFor="edit-product-image-alt">
                    Alt text (English)
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5")}
                    id="edit-product-image-alt"
                    maxLength={200}
                    name="imageAlt"
                    onChange={(e) => setImageAlt(e.target.value)}
                    placeholder="Accessible description for SEO"
                    value={imageAlt}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="edit-product-image-alt-bn">
                    ছবির বিকল্প লেখা (বাংলা)
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5")}
                    id="edit-product-image-alt-bn"
                    maxLength={200}
                    name="imageAltBn"
                    onChange={(e) => setImageAltBn(e.target.value)}
                    placeholder="ছবির সংক্ষিপ্ত বর্ণনা"
                    value={imageAltBn}
                  />
                </div>
              </div>
            </div>

            {/* TAB 3: Visibility & SEO */}
            <div className={cn("space-y-5", activeTab !== "visibility" && "hidden")}>
              <div className="space-y-2.5">
                <span className={LABEL_CLASS}>Storefront status</span>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {[
                    {
                      value: "ACTIVE" as const,
                      title: "Active in shop",
                      desc: "Visible to shoppers & open for orders",
                      icon: Store,
                    },
                    {
                      value: "DRAFT" as const,
                      title: "Draft",
                      desc: "Prepare copy & pricing before publishing",
                      icon: FileEdit,
                    },
                    {
                      value: "INACTIVE" as const,
                      title: "Inactive",
                      desc: "Temporarily hidden from storefront",
                      icon: EyeOff,
                    },
                    {
                      value: "ARCHIVED" as const,
                      title: "Archived",
                      desc: "Retired catalog entry kept for history",
                      icon: Archive,
                    },
                  ].map((opt) => {
                    const IconComp = opt.icon;
                    const active = status === opt.value;
                    return (
                      <button
                        className={cn(
                          "flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-left transition",
                          active
                            ? "border-emerald-600 bg-emerald-50/75 shadow-2xs dark:bg-emerald-950/50"
                            : "border-border bg-background hover:bg-muted/40",
                        )}
                        key={opt.value}
                        onClick={() => setStatus(opt.value)}
                        type="button"
                      >
                        <span
                          className={cn(
                            "mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg",
                            active
                              ? "bg-emerald-700 text-white"
                              : "bg-secondary text-muted-foreground",
                          )}
                        >
                          <IconComp className="size-4" />
                        </span>
                        <span className="min-w-0">
                          <strong className="block text-[13.5px] font-bold text-foreground">
                            {opt.title}
                          </strong>
                          <span className="text-[12px] text-muted-foreground">{opt.desc}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-secondary/25 p-4 transition hover:border-amber-300">
                <div className="flex items-center gap-3">
                  <div className="flex size-9.5 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300">
                    <Star className="size-4.5" />
                  </div>
                  <div>
                    <strong className="block text-[13.5px] font-semibold text-foreground">
                      Featured product
                    </strong>
                    <span className="text-[12px] text-muted-foreground">
                      Prioritize this item on the public homepage &amp; featured shop shelves.
                    </span>
                  </div>
                </div>
                <input
                  checked={isFeatured}
                  className="size-4.5 accent-emerald-600"
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  type="checkbox"
                />
              </label>

              {/* Search Engine / Storefront Snippet Preview */}
              <div className="space-y-2 rounded-xl border border-border/80 bg-muted/20 p-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Search Result Preview
                </span>
                <div className="rounded-lg border border-border/70 bg-card p-3.5">
                  <p className="font-mono text-[11.5px] text-emerald-700 dark:text-emerald-400">
                    /shop/{effectiveSlug}
                  </p>
                  <p className="mt-0.5 text-[15.5px] font-semibold text-sky-800 dark:text-sky-300">
                    {name.trim() || product.name} | Holy Life
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[12.5px] text-muted-foreground">
                    {shortDescription.trim() ||
                      description.trim().slice(0, 155) ||
                      `Buy ${name.trim() || product.name} online from Holy Life.`}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT 4 COLUMNS: Compact Above-the-Fold Live Preview + Smart Save Dock */}
        <aside className="space-y-3.5 xl:sticky xl:top-20 xl:col-span-4">
          <div className="overflow-hidden rounded-2xl border border-border/85 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-16px_rgb(15_23_42/12%)]">
            <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-muted/30 px-4 py-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Live Shop Preview
              </span>
              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-md border border-border bg-background p-0.5">
                  <button
                    className={cn(
                      "cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-bold transition",
                      previewLang === "en"
                        ? "bg-emerald-800 text-white!"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    onClick={() => setPreviewLang("en")}
                    style={previewLang === "en" ? { color: "#ffffff" } : undefined}
                    type="button"
                  >
                    EN
                  </button>
                  <button
                    className={cn(
                      "cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-bold transition",
                      previewLang === "bn"
                        ? "bg-emerald-800 text-white!"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    onClick={() => setPreviewLang("bn")}
                    style={previewLang === "bn" ? { color: "#ffffff" } : undefined}
                    type="button"
                  >
                    বাং
                  </button>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-bold",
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
            </div>

            <div className="p-3.5">
              <div className="overflow-hidden rounded-xl border border-border/80 bg-background">
                <div className="relative h-52 w-full overflow-hidden bg-gradient-to-br from-emerald-50 to-slate-100 dark:from-emerald-950/40 dark:to-slate-900">
                  {effectivePreviewPhoto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      alt={imageAlt || previewTitle}
                      className="h-full w-full object-cover"
                      src={effectivePreviewPhoto}
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-muted-foreground">
                      <Package className="size-9 opacity-45" />
                      <span className="text-[11.5px] font-medium">
                        {removePrimaryImage ? "Photo will be removed" : "Primary product photo"}
                      </span>
                    </div>
                  )}
                  <div className="absolute top-2 left-2 flex flex-wrap gap-1.5">
                    {isFeatured ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-950 shadow-xs">
                        <Star className="size-2.5 fill-current" />
                        Featured
                      </span>
                    ) : null}
                    {savingsPercent > 0 ? (
                      <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                        -{savingsPercent}%
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-2 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px] text-muted-foreground">
                    <span className="rounded-full bg-secondary px-2 py-0.5 font-semibold text-foreground">
                      {previewCat}
                    </span>
                    {previewBrand ? <span>{previewBrand}</span> : null}
                  </div>

                  <h3 className="line-clamp-2 text-[14px] font-bold leading-snug text-foreground">
                    {previewTitle}
                  </h3>

                  {previewShort ? (
                    <p className="line-clamp-2 text-[11.5px] leading-snug text-muted-foreground">
                      {previewShort}
                    </p>
                  ) : null}

                  {defaultVariant ? (
                    <div className="flex items-end justify-between border-t border-border/70 pt-2">
                      <div>
                        <div className="flex items-baseline gap-1.5">
                          <strong className="text-[17px] font-bold tabular-nums text-foreground">
                            ৳{numPrice.toLocaleString("en-BD")}
                          </strong>
                          {savingsPercent > 0 ? (
                            <span className="text-[11px] tabular-nums text-muted-foreground line-through">
                              ৳{numCompare.toLocaleString("en-BD")}
                            </span>
                          ) : null}
                        </div>
                        <code className="font-mono text-[10px] text-muted-foreground">
                          {defaultVariant.name} · {defaultVariant.sku}
                        </code>
                      </div>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                          stockState.cls,
                        )}
                      >
                        <span aria-hidden="true" className={cn("size-1.5 rounded-full", stockState.dot)} />
                        {stockState.label}
                      </span>
                    </div>
                  ) : null}

                  <div className="flex h-8.5 items-center justify-center gap-1.5 rounded-lg bg-[#0c2e28] text-[12px] font-semibold text-white opacity-95">
                    <ShoppingCart className="size-3.5" />
                    Add to cart
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Smart Save Dock */}
          <div className="space-y-3 rounded-2xl border border-border/85 bg-card p-3.5 shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-16px_rgb(15_23_42/12%)]">
            <div className="flex items-center justify-between gap-2 text-[12px]">
              {hasUnsavedChanges ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                  <span className="size-2 animate-pulse rounded-full bg-amber-500" />
                  Unsaved changes
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="size-3.5" />
                  Up to date
                </span>
              )}

              {hasUnsavedChanges ? (
                <button
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 text-[11.5px] font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                  onClick={handleResetChanges}
                  type="button"
                >
                  <RotateCcw className="size-3" />
                  Discard
                </button>
              ) : null}
            </div>

            <button
              className="inline-flex h-10.5 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-[13.5px] font-semibold text-white! shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-70"
              disabled={submitting || !canEditProduct}
              style={{ color: "#ffffff" }}
              type="submit"
            >
              {submitting ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              <span>
                {!canEditProduct
                  ? "View-only access"
                  : submitting
                    ? "Saving changes..."
                    : "Save Product Changes"}
              </span>
            </button>

            <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-[11.5px]">
              <a
                className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                href="#product-variants"
              >
                Jump to variants ↓
              </a>
              {status === "ACTIVE" ? (
                <Link
                  className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground"
                  href={`/shop/${effectiveSlug}`}
                  rel="noreferrer"
                  target="_blank"
                >
                  Live page
                  <ExternalLink className="size-3" />
                </Link>
              ) : null}
            </div>
          </div>
        </aside>
      </form>

      {/* Quick-add Category / Brand Modal (outside product form) */}
      <dialog
        aria-labelledby="edit-quick-taxonomy-title"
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
                  <h2
                    className="text-[15.5px] font-bold leading-snug text-foreground"
                    id="edit-quick-taxonomy-title"
                  >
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
                <div
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
                  role="alert"
                >
                  {quickError}
                </div>
              ) : null}

              <div>
                <label className={LABEL_CLASS} htmlFor="edit-quick-tax-name">
                  Name (English) <span className="text-rose-600">*</span>
                </label>
                <input
                  autoFocus
                  className={cn(INPUT_CLASS, "mt-1.5")}
                  id="edit-quick-tax-name"
                  maxLength={100}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder={
                    quickAddTarget === "category" ? "e.g., Herbal Oils" : "e.g., Holy Life Naturals"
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
                <label className={LABEL_CLASS} htmlFor="edit-quick-tax-name-bn">
                  নাম (বাংলা) <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <input
                  className={cn(INPUT_CLASS, "mt-1.5")}
                  id="edit-quick-tax-name-bn"
                  maxLength={100}
                  onChange={(e) => setQuickNameBn(e.target.value)}
                  placeholder={
                    quickAddTarget === "category" ? "যেমন: হার্বাল তেল" : "যেমন: হলি লাইফ ন্যাচারালস"
                  }
                  value={quickNameBn}
                />
              </div>

              <div
                className={cn(
                  "grid grid-cols-1 gap-4",
                  quickAddTarget === "category" && "sm:grid-cols-2",
                )}
              >
                <div>
                  <label className={LABEL_CLASS} htmlFor="edit-quick-tax-slug">
                    Custom slug <span className="font-normal text-muted-foreground">(optional)</span>
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 font-mono text-[13px]")}
                    id="edit-quick-tax-slug"
                    maxLength={100}
                    onChange={(e) => setQuickSlug(e.target.value)}
                    placeholder="auto-generated"
                    value={quickSlug}
                  />
                </div>

                {quickAddTarget === "category" ? (
                  <div>
                    <label className={LABEL_CLASS} htmlFor="edit-quick-tax-order">
                      Display order
                    </label>
                    <input
                      className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
                      id="edit-quick-tax-order"
                      min="0"
                      onChange={(e) => setQuickDisplayOrder(e.target.value)}
                      type="number"
                      value={quickDisplayOrder}
                    />
                  </div>
                ) : null}
              </div>

              <div>
                <label className={LABEL_CLASS} htmlFor="edit-quick-tax-description">
                  Description <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <textarea
                  className={cn(TEXTAREA_CLASS, "mt-1.5")}
                  id="edit-quick-tax-description"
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
                    {quickSaving ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Check className="size-3.5" />
                    )}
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
