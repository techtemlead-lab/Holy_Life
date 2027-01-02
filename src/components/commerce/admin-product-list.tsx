import Link from "next/link";
import { ArrowUpRight, Boxes, FolderTree, Plus, Tag } from "lucide-react";
import { CommerceFilterPills, CommercePageHero } from "@/components/commerce/commerce-ui";
import { ProductThumbnail } from "@/components/commerce/product-thumbnail";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ButtonLink,
  EmptyState,
  ManagementSearch,
  MetricCard,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { formatMoney } from "@/lib/commerce/money";
import { buildPageWindow } from "@/lib/commerce/pagination";
import {
  ADMIN_PRODUCTS_PAGE_SIZE,
  commerceSummary,
  listAdminProductsPaginated,
} from "@/lib/commerce/queries";
import { db } from "@/lib/db";

export async function AdminProductList({
  error,
  success,
  query,
  status,
  categoryId,
  brandId,
  stock,
  page = 1,
}: {
  error?: string;
  success?: string;
  query: string;
  status: string;
  categoryId: string;
  brandId: string;
  stock: string;
  page?: number;
}) {
  const q = query.trim().slice(0, 120);
  const selectedStatus = ["ACTIVE", "DRAFT"].includes(status) ? status : "";
  const selectedStock = ["IN", "LOW", "OUT"].includes(stock) ? stock : "";

  const [summary, pagination, categories, brands, draftCount, outOfStockSkuCount] =
    await Promise.all([
      commerceSummary(),
      listAdminProductsPaginated({
        q,
        status: selectedStatus,
        categoryId,
        brandId,
        stock: selectedStock,
        page,
        pageSize: ADMIN_PRODUCTS_PAGE_SIZE,
      }),
      db.productCategory.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
        take: 200,
      }),
      db.productBrand.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
        take: 200,
      }),
      db.product.count({ where: { status: "DRAFT" } }),
      db.productVariant.count({
        where: {
          isActive: true,
          stockOnHand: { lte: 0 },
          product: { status: { not: "ARCHIVED" } },
        },
      }),
    ]);

  const activeFilters = Boolean(selectedStatus || categoryId || brandId || selectedStock);
  const pageProducts = pagination.items;
  const pageWindow = buildPageWindow(pagination.page, pagination.totalPages);

  const buildFilterHref = (overrides: { status?: string; stock?: string; page?: number }) => {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    const nextStatus = overrides.status !== undefined ? overrides.status : selectedStatus;
    const nextStock = overrides.stock !== undefined ? overrides.stock : selectedStock;
    const nextPage = overrides.page ?? 1;
    if (nextStatus) qs.set("status", nextStatus);
    if (categoryId) qs.set("categoryId", categoryId);
    if (brandId) qs.set("brandId", brandId);
    if (nextStock) qs.set("stock", nextStock);
    if (nextPage > 1) qs.set("page", String(nextPage));
    return qs.toString() ? `/admin/commerce/products?${qs.toString()}` : "/admin/commerce/products";
  };

  const buildPageHref = (targetPage: number) => buildFilterHref({ page: targetPage });

  return (
    <div className="admin-page space-y-5 pb-8">
      <CommercePageHero>
        <PageHeader
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
                href="/admin/commerce/products/categories"
              >
                <FolderTree className="size-3.5 text-emerald-700 dark:text-emerald-400" />
                Categories
              </Link>
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
                href="/admin/commerce/products/brands"
              >
                <Tag className="size-3.5 text-sky-700 dark:text-sky-400" />
                Brands
              </Link>
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
                href="/admin/commerce/products/inventory"
              >
                <Boxes className="size-3.5 text-amber-700 dark:text-amber-400" />
                Inventory
              </Link>
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white! shadow-xs transition hover:bg-emerald-800"
                href="/admin/commerce/products/create"
                style={{ color: "#ffffff" }}
              >
                <Plus className="size-3.5" />
                Add product
              </Link>
            </div>
          }
          breadcrumbs={[
            { label: "Admin", href: "/admin" },
            { label: "Commerce", href: "/admin/commerce" },
            { label: "Products" },
          ]}
          description="Manage your store catalog, pricing, variants, thumbnails, and live stock availability."
          eyebrow="E-commerce"
          title="Product management"
        />
      </CommercePageHero>

      <div className="metric-grid">
        <MetricCard
          helper="Not archived"
          icon="package"
          label="Products"
          tone="commerce"
          value={String(summary.products)}
        />
        <MetricCard
          helper="Visible in shop"
          icon="shop"
          label="Active"
          tone="success"
          value={String(summary.activeProducts)}
        />
        <MetricCard
          helper="Needs restocking"
          icon="inventory"
          label="Low stock"
          tone={summary.lowStock > 0 ? "warning" : "success"}
          value={String(summary.lowStock)}
        />
        <MetricCard
          helper="All time"
          icon="cart"
          label="Orders"
          tone="neutral"
          value={String(summary.totalOrders)}
        />
      </div>

      {error ? <div className="form-alert error">{error}</div> : null}
      {success ? <div className="form-alert success">{success}</div> : null}

      <SectionCard
        description={`${pagination.totalItems} matching product record${pagination.totalItems === 1 ? "" : "s"}`}
        title="Catalog"
      >
        <div className="mb-3 space-y-3">
          <CommerceFilterPills
            ariaLabel="Product quick filters"
            items={[
              {
                key: "all",
                label: "All",
                href: buildFilterHref({ status: "", stock: "" }),
                active: !selectedStatus && !selectedStock,
                count: summary.products,
              },
              {
                key: "active",
                label: "Active",
                href: buildFilterHref({ status: "ACTIVE", stock: "" }),
                active: selectedStatus === "ACTIVE" && !selectedStock,
                count: summary.activeProducts,
                dotColor: "emerald",
              },
              {
                key: "draft",
                label: "Draft",
                href: buildFilterHref({ status: "DRAFT", stock: "" }),
                active: selectedStatus === "DRAFT" && !selectedStock,
                count: draftCount,
                dotColor: "amber",
              },
              {
                key: "low",
                label: "Low stock",
                href: buildFilterHref({ status: "", stock: "LOW" }),
                active: selectedStock === "LOW",
                count: summary.lowStock,
                dotColor: "amber",
              },
              {
                key: "out",
                label: "Out of stock",
                href: buildFilterHref({ status: "", stock: "OUT" }),
                active: selectedStock === "OUT",
                count: outOfStockSkuCount,
                dotColor: "rose",
              },
            ]}
          />

          <ManagementSearch
            action="/admin/commerce/products"
            filterCount={4}
            hasActiveFilters={activeFilters}
            placeholder="Search product, name or SKU..."
            query={q}
            resultLabel={`${pagination.startItem}–${pagination.endItem} of ${pagination.totalItems}`}
          >
            <select
              aria-label="Filter products by status"
              className="management-filter-control"
              defaultValue={selectedStatus}
              name="status"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="DRAFT">Draft</option>
            </select>
            <select
              aria-label="Filter products by category"
              className="management-filter-control"
              defaultValue={categoryId}
              name="categoryId"
            >
              <option value="">All categories</option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter products by brand"
              className="management-filter-control"
              defaultValue={brandId}
              name="brandId"
            >
              <option value="">All brands</option>
              <option value="NONE">No brand</option>
              {brands.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter products by stock"
              className="management-filter-control"
              defaultValue={selectedStock}
              name="stock"
            >
              <option value="">All stock</option>
              <option value="IN">In stock</option>
              <option value="LOW">Low stock</option>
              <option value="OUT">Out of stock</option>
            </select>
          </ManagementSearch>
        </div>

        {pageProducts.length === 0 ? (
          <EmptyState
            action={<ButtonLink href="/admin/commerce/products/create">Add product</ButtonLink>}
            description="Try adjusting your search or filter pills, or add a new product."
            icon="package"
            title="No matching products"
          />
        ) : (
          <>
            <div className="data-table-wrap overflow-hidden rounded-xl border border-border/80">
              <Table className="data-table">
                <TableHeader className="bg-muted/40">
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Product</TableHead>
                    <TableHead>Category &amp; brand</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pageProducts.map((product) => {
                    const variant = product.variants[0];
                    const image = product.images[0] ?? null;
                    const totalStock = product.variants.reduce((sum, item) => sum + item.stockOnHand, 0);
                    const hasDiscount =
                      variant?.compareAtPrice &&
                      Number(variant.compareAtPrice) > Number(variant.price);

                    return (
                      <TableRow className="transition-colors hover:bg-muted/25" key={product.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Link className="shrink-0" href={`/admin/commerce/products/${product.id}`}>
                              <ProductThumbnail
                                alt={image?.altText ?? product.name}
                                src={image?.url ?? null}
                              />
                            </Link>
                            <div className="min-w-0 max-w-[260px]">
                              <Link
                                className="block truncate text-[13.5px] font-semibold text-foreground transition hover:text-emerald-700 dark:hover:text-emerald-300"
                                href={`/admin/commerce/products/${product.id}`}
                              >
                                {product.name}
                              </Link>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10.5px] text-muted-foreground">
                                  {variant?.sku ?? "No SKU"}
                                </span>
                                <span className="text-[11px] text-muted-foreground">
                                  {product.variants.length}{" "}
                                  {product.variants.length === 1 ? "variant" : "variants"}
                                </span>
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Link
                            className="inline-flex rounded-full border border-border/80 bg-secondary/60 px-2.5 py-0.5 text-[11.5px] font-medium text-foreground transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-800 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-200"
                            href={`/admin/commerce/products?categoryId=${product.categoryId}`}
                          >
                            {product.category.name}
                          </Link>
                          {product.brand ? (
                            <Link
                              className="mt-1 block text-xs text-muted-foreground transition hover:text-foreground"
                              href={`/admin/commerce/products?brandId=${product.brandId}`}
                            >
                              {product.brand.name}
                            </Link>
                          ) : null}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {variant ? (
                            <div>
                              <strong className="block text-[13.5px] font-bold tabular-nums text-foreground">
                                {formatMoney(variant.price.toString())}
                              </strong>
                              {hasDiscount ? (
                                <span className="text-[11px] tabular-nums text-muted-foreground line-through">
                                  {formatMoney(variant.compareAtPrice!.toString())}
                                </span>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge
                            variant={
                              totalStock <= 0
                                ? "destructive"
                                : totalStock <= 5
                                  ? "warning"
                                  : "secondary"
                            }
                          >
                            {totalStock <= 0
                              ? "Out of stock"
                              : totalStock <= 5
                                ? `Low: ${totalStock}`
                                : `${totalStock} in stock`}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <StatusBadge tone={product.status === "ACTIVE" ? "success" : "warning"}>
                            {product.status}
                          </StatusBadge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {product.status === "ACTIVE" ? (
                              <Link
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-[11.5px] font-medium text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                                href={`/shop/${product.slug}`}
                                target="_blank"
                                title="View in live shop"
                              >
                                <span>Live</span>
                                <ArrowUpRight className="size-3" />
                              </Link>
                            ) : null}
                            <Link
                              className="inline-flex h-8 items-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                              href={`/admin/commerce/products/${product.id}`}
                            >
                              Manage
                            </Link>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            {pagination.totalPages > 1 ? (
              <nav
                aria-label="Pagination"
                className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3.5 text-xs text-muted-foreground"
              >
                <span>
                  Showing{" "}
                  <strong className="text-foreground">
                    {pagination.startItem}–{pagination.endItem}
                  </strong>{" "}
                  of <strong className="text-foreground">{pagination.totalItems}</strong> products
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {pagination.hasPreviousPage ? (
                    <Link
                      className="inline-flex h-8 items-center rounded-lg border border-border bg-card px-3 font-semibold text-foreground transition hover:bg-secondary"
                      href={buildPageHref(pagination.page - 1)}
                    >
                      Previous
                    </Link>
                  ) : null}
                  {pageWindow.map((entry, idx) =>
                    entry === "ellipsis" ? (
                      <span
                        className="inline-flex h-8 min-w-6 items-center justify-center font-mono text-xs text-muted-foreground"
                        key={`ellipsis-${idx}`}
                      >
                        …
                      </span>
                    ) : entry === pagination.page ? (
                      <span
                        aria-current="page"
                        className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-emerald-700 px-2.5 font-mono font-semibold text-white"
                        key={entry}
                      >
                        {entry}
                      </span>
                    ) : (
                      <Link
                        className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg border border-border bg-card px-2.5 font-mono font-semibold text-foreground transition hover:bg-secondary"
                        href={buildPageHref(entry)}
                        key={entry}
                      >
                        {entry}
                      </Link>
                    ),
                  )}
                  {pagination.hasNextPage ? (
                    <Link
                      className="inline-flex h-8 items-center rounded-lg border border-border bg-card px-3 font-semibold text-foreground transition hover:bg-secondary"
                      href={buildPageHref(pagination.page + 1)}
                    >
                      Next
                    </Link>
                  ) : null}
                </div>
              </nav>
            ) : null}
          </>
        )}
      </SectionCard>
    </div>
  );
}
