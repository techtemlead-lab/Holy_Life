import Link from "next/link";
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

  const [summary, pagination, categories, brands] = await Promise.all([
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
  ]);

  const activeFilters = Boolean(selectedStatus || categoryId || brandId || selectedStock);
  const pageProducts = pagination.items;
  const pageWindow = buildPageWindow(pagination.page, pagination.totalPages);

  const buildPageHref = (targetPage: number) => {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    if (selectedStatus) qs.set("status", selectedStatus);
    if (categoryId) qs.set("categoryId", categoryId);
    if (brandId) qs.set("brandId", brandId);
    if (selectedStock) qs.set("stock", selectedStock);
    if (targetPage > 1) qs.set("page", String(targetPage));
    return qs.toString() ? `/admin/commerce/products?${qs.toString()}` : "/admin/commerce/products";
  };

  return (
    <div className="admin-page">
      <PageHeader
        actions={
          <ButtonLink href="/admin/commerce/products/create" icon="package">
            Add product
          </ButtonLink>
        }
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Commerce", href: "/admin/commerce" },
          { label: "Products" },
        ]}
        description="Catalog, variants, pricing and inventory."
        eyebrow="E-commerce"
        title="Product management"
      />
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
          helper="Needs attention"
          icon="inventory"
          label="Low stock"
          tone="warning"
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
        <ManagementSearch
          action="/admin/commerce/products"
          filterCount={4}
          hasActiveFilters={activeFilters}
          placeholder="Search product or SKU..."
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
        {pageProducts.length === 0 ? (
          <EmptyState
            description="Try changing the search or filters."
            icon="package"
            title="No matching products"
          />
        ) : (
          <>
            <div className="data-table-wrap">
              <Table className="data-table">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Product</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Default price</TableHead>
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
                    return (
                      <TableRow key={product.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Link className="shrink-0" href={`/admin/commerce/products/${product.id}`}>
                              <ProductThumbnail
                                alt={image?.altText ?? product.name}
                                src={image?.url ?? null}
                              />
                            </Link>
                            <div className="min-w-0">
                              <strong className="block truncate text-[13px] font-semibold text-foreground">
                                {product.name}
                              </strong>
                              <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                                {variant?.sku ?? "No SKU"}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="block text-[13px] font-medium text-foreground">
                            {product.category.name}
                          </span>
                          {product.brand ? (
                            <span className="mt-0.5 block text-xs text-muted-foreground">
                              {product.brand.name}
                            </span>
                          ) : null}
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-semibold tabular-nums text-foreground">
                          {variant ? formatMoney(variant.price.toString()) : "—"}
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
                            {totalStock} in stock
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <StatusBadge tone={product.status === "ACTIVE" ? "success" : "warning"}>
                            {product.status}
                          </StatusBadge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Link
                            className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:bg-secondary"
                            href={`/admin/commerce/products/${product.id}`}
                          >
                            Manage
                          </Link>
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
                className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3 text-xs text-muted-foreground"
              >
                <span>
                  Showing <strong className="text-foreground">{pagination.startItem}–{pagination.endItem}</strong> of{" "}
                  <strong className="text-foreground">{pagination.totalItems}</strong> products
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {pagination.hasPreviousPage ? (
                    <Link
                      className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 font-semibold text-foreground hover:bg-secondary"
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
                        className="inline-flex h-8 min-w-8 items-center justify-center rounded-md bg-primary px-2.5 font-mono font-semibold text-primary-foreground"
                        key={entry}
                      >
                        {entry}
                      </span>
                    ) : (
                      <Link
                        className="inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-border bg-card px-2.5 font-mono font-semibold text-foreground hover:bg-secondary"
                        href={buildPageHref(entry)}
                        key={entry}
                      >
                        {entry}
                      </Link>
                    ),
                  )}
                  {pagination.hasNextPage ? (
                    <Link
                      className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 font-semibold text-foreground hover:bg-secondary"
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
