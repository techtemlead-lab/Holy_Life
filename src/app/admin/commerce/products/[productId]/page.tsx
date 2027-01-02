import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Boxes,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Layers,
  Package,
  ShoppingBag,
  Star,
} from "lucide-react";
import { CommercePageHero } from "@/components/commerce/commerce-ui";
import { ProductEditStudio } from "@/components/commerce/product-edit-studio";
import { ProductVariantsStudio } from "@/components/commerce/product-variants-studio";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUS_BADGE: Record<string, { label: string; cls: string; dot: string }> = {
  ACTIVE: {
    label: "Active",
    cls: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  DRAFT: {
    label: "Draft",
    cls: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    dot: "bg-amber-500",
  },
  INACTIVE: {
    label: "Inactive",
    cls: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
    dot: "bg-slate-400",
  },
  ARCHIVED: {
    label: "Archived",
    cls: "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300",
    dot: "bg-rose-500",
  },
};

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ productId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const session = await requirePermission(
    "commerce.catalog.product.view",
    "/admin/commerce/products",
  );
  const canEditProduct = hasPermission(session.user, "commerce.catalog.product.edit");
  const canManageTaxonomy = hasPermission(session.user, "commerce.catalog.category.manage");

  const { productId } = await params;
  const query = await searchParams;

  const [product, categories, brands] = await Promise.all([
    db.product.findUnique({
      where: { id: productId },
      include: {
        category: { select: { id: true, name: true, nameBn: true } },
        brand: { select: { id: true, name: true, nameBn: true } },
        variants: { orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] },
        images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }] },
        _count: { select: { reviews: true, orderItems: true } },
      },
    }),
    db.productCategory.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, nameBn: true },
    }),
    db.productBrand.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, nameBn: true },
    }),
  ]);

  if (!product) notFound();

  const primaryImage = product.images[0] ?? null;

  const serializedVariants = product.variants.map((variant) => ({
    id: variant.id,
    name: variant.name,
    nameBn: variant.nameBn,
    sku: variant.sku,
    price: Number(variant.price),
    compareAtPrice: variant.compareAtPrice ? Number(variant.compareAtPrice) : null,
    stockOnHand: variant.stockOnHand,
    lowStockAt: variant.lowStockAt,
    isDefault: variant.isDefault,
    isActive: variant.isActive,
  }));

  const defaultVariant = serializedVariants[0] ?? null;
  const totalStock = serializedVariants.reduce((sum, item) => sum + item.stockOnHand, 0);
  const activeVariants = serializedVariants.filter((item) => item.isActive).length;
  const hasLowStock = serializedVariants.some(
    (item) => item.stockOnHand > 0 && item.stockOnHand <= item.lowStockAt,
  );
  const minPrice = serializedVariants.length
    ? Math.min(...serializedVariants.map((item) => item.price))
    : 0;
  const maxPrice = serializedVariants.length
    ? Math.max(...serializedVariants.map((item) => item.price))
    : 0;
  const priceDisplay =
    serializedVariants.length === 0
      ? "৳0"
      : minPrice === maxPrice
        ? `৳${minPrice.toLocaleString("en-BD")}`
        : `৳${minPrice.toLocaleString("en-BD")} – ৳${maxPrice.toLocaleString("en-BD")}`;

  const statusMeta = STATUS_BADGE[product.status] ?? STATUS_BADGE.DRAFT!;
  const stockDot =
    totalStock <= 0 ? "bg-rose-500" : hasLowStock ? "bg-amber-500" : "bg-emerald-500";
  const stockText =
    totalStock <= 0
      ? "text-rose-700 dark:text-rose-400"
      : hasLowStock
        ? "text-amber-700 dark:text-amber-400"
        : "text-emerald-700 dark:text-emerald-400";

  return (
    <div className="admin-page space-y-5 pb-14">
      {/* Unified Executive Product Masthead */}
      <CommercePageHero className="p-0! sm:p-0! overflow-hidden">
        <div className="space-y-4 p-5 sm:p-6">
          {/* Breadcrumbs + Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-1.5 text-[12px] font-medium text-muted-foreground"
            >
              <Link className="transition hover:text-foreground" href="/admin">
                Admin
              </Link>
              <ChevronRight className="size-3.5 opacity-60" />
              <Link className="transition hover:text-foreground" href="/admin/commerce/products">
                Products
              </Link>
              <ChevronRight className="size-3.5 opacity-60" />
              <span className="font-semibold text-foreground">{product.category.name}</span>
            </nav>

            <div className="flex flex-wrap items-center gap-2">
              {product.status === "ACTIVE" ? (
                <Link
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 shadow-2xs transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                  href={`/shop/${product.slug}`}
                  rel="noreferrer"
                  target="_blank"
                >
                  View in shop
                  <ExternalLink className="size-3.5" />
                </Link>
              ) : null}
              <Link
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
                href="/admin/commerce/products/inventory"
              >
                <Boxes className="size-3.5 text-emerald-700 dark:text-emerald-400" />
                Inventory
              </Link>
              <Link
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
                href="/admin/commerce/products"
              >
                <ArrowLeft className="size-3.5" />
                Products
              </Link>
            </div>
          </div>

          {/* Product Identity Row */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative size-18 shrink-0 overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-emerald-50 to-slate-100 shadow-xs dark:from-emerald-950/40 dark:to-slate-900">
              {primaryImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt={primaryImage.altText ?? product.name}
                  className="h-full w-full object-cover"
                  src={primaryImage.url}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-muted-foreground/50">
                  <Package className="size-7" />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate font-[family-name:var(--font-display-stack)] text-[22px] font-bold leading-tight tracking-tight text-foreground sm:text-[25px]">
                  {product.name}
                </h1>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                    statusMeta.cls,
                  )}
                >
                  <span aria-hidden="true" className={cn("size-1.5 rounded-full", statusMeta.dot)} />
                  {statusMeta.label}
                </span>
                {product.isFeatured ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                    <Star className="size-3 fill-amber-500 text-amber-500" />
                    Featured
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
                <code className="rounded-md border border-border/70 bg-background/80 px-2 py-0.5 font-mono text-[11.5px] text-foreground">
                  /shop/{product.slug}
                </code>
                {product.brand ? (
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 font-medium text-foreground">
                    {product.brand.name}
                  </span>
                ) : null}
                {product.nameBn ? (
                  <span className="truncate text-muted-foreground">{product.nameBn}</span>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Integrated Compact Metric Strip */}
        <div className="grid grid-cols-2 divide-x divide-y divide-border/70 border-t border-border/70 bg-card/75 lg:grid-cols-4 lg:divide-y-0">
          <div className="flex items-center gap-3 px-5 py-3">
            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-emerald-100/75 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Package className="size-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                Price
              </span>
              <strong className="block truncate text-[15px] font-bold tabular-nums text-foreground">
                {priceDisplay}
              </strong>
            </div>
          </div>

          <div className="flex items-center gap-3 px-5 py-3">
            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
              <Boxes className="size-4 text-emerald-700 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                Total Stock
              </span>
              <strong className={cn("inline-flex items-center gap-1.5 text-[15px] font-bold tabular-nums", stockText)}>
                <span aria-hidden="true" className={cn("size-2 rounded-full", stockDot)} />
                {totalStock} units
              </strong>
            </div>
          </div>

          <div className="flex items-center gap-3 px-5 py-3">
            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
              <Layers className="size-4 text-emerald-700 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                Variants
              </span>
              <strong className="block text-[15px] font-bold tabular-nums text-foreground">
                {activeVariants}
                <span className="text-[12.5px] font-medium text-muted-foreground">
                  {" "}
                  / {serializedVariants.length} active
                </span>
              </strong>
            </div>
          </div>

          <div className="flex items-center gap-3 px-5 py-3">
            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
              <ShoppingBag className="size-4 text-emerald-700 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                Activity
              </span>
              <strong className="block truncate text-[14.5px] font-bold tabular-nums text-foreground">
                {product._count.orderItems} orders
                <span className="ml-1.5 text-[12px] font-medium text-muted-foreground">
                  · {product._count.reviews} reviews
                </span>
              </strong>
            </div>
          </div>
        </div>
      </CommercePageHero>

      {/* Flash Alerts */}
      {query.error ? (
        <div
          className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-medium text-rose-800 shadow-2xs dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
          role="alert"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{query.error}</span>
        </div>
      ) : null}
      {query.success ? (
        <div
          className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] font-medium text-emerald-900 shadow-2xs dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
          role="status"
        >
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
          <span>{query.success}</span>
        </div>
      ) : null}

      {/* Stacked Studio Layout (preserves V11.40 contract) */}
      <div className="commerce-product-editor-stack">
        <div className="commerce-product-catalog-card">
          <ProductEditStudio
            brands={brands}
            canEditProduct={canEditProduct}
            canManageTaxonomy={canManageTaxonomy}
            categories={categories}
            defaultVariant={defaultVariant}
            product={{
              id: product.id,
              name: product.name,
              nameBn: product.nameBn,
              slug: product.slug,
              categoryId: product.categoryId,
              brandId: product.brandId,
              status: product.status,
              isFeatured: product.isFeatured,
              shortDescription: product.shortDescription,
              shortDescriptionBn: product.shortDescriptionBn,
              description: product.description,
              descriptionBn: product.descriptionBn,
              primaryImage: primaryImage
                ? {
                    url: primaryImage.url,
                    altText: primaryImage.altText,
                    altTextBn: primaryImage.altTextBn,
                  }
                : null,
            }}
          />
        </div>

        <div className="commerce-product-variants-card">
          <ProductVariantsStudio
            canEditProduct={canEditProduct}
            productId={product.id}
            productName={product.name}
            variants={serializedVariants}
          />
        </div>
      </div>
    </div>
  );
}
