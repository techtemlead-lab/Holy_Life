import Link from "next/link";
import { ProductThumbnail } from "@/components/commerce/product-thumbnail";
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
import { commerceSummary } from "@/lib/commerce/queries";
import { db } from "@/lib/db";

const PAGE_SIZE = 20;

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

  const [summary, rawProducts, categories, brands] = await Promise.all([
    commerceSummary(),
    db.product.findMany({
      where: {
        status: { not: "ARCHIVED" },
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { nameBn: { contains: q, mode: "insensitive" } },
                { slug: { contains: q, mode: "insensitive" } },
                { category: { name: { contains: q, mode: "insensitive" } } },
                { brand: { name: { contains: q, mode: "insensitive" } } },
                { variants: { some: { sku: { contains: q, mode: "insensitive" } } } },
              ],
            }
          : {}),
      },
      include: {
        category: true,
        brand: true,
        images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }], take: 1 },
        variants: { orderBy: [{ isDefault: "desc" }, { price: "asc" }] },
      },
      orderBy: { updatedAt: "desc" },
      take: 250,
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

  const products = rawProducts.filter((product) => {
    if (selectedStatus && product.status !== selectedStatus) return false;
    if (categoryId && product.categoryId !== categoryId) return false;
    if (brandId === "NONE" && product.brandId) return false;
    if (brandId && brandId !== "NONE" && product.brandId !== brandId) return false;
    const totalStock = product.variants.reduce((sum, item) => sum + item.stockOnHand, 0);
    const low = product.variants.some(
      (item) => item.stockOnHand > 0 && item.stockOnHand <= item.lowStockAt,
    );
    if (selectedStock === "OUT" && totalStock > 0) return false;
    if (selectedStock === "IN" && totalStock <= 0) return false;
    if (selectedStock === "LOW" && !low) return false;
    return true;
  });

  const activeFilters = Boolean(selectedStatus || categoryId || brandId || selectedStock);
  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const pageProducts = products.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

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
        description={`${products.length} matching product record${products.length === 1 ? "" : "s"}`}
        title="Catalog"
      >
        <ManagementSearch
          action="/admin/commerce/products"
          filterCount={4}
          hasActiveFilters={activeFilters}
          placeholder="Search product or SKU..."
          query={q}
          resultLabel={`${pageProducts.length} of ${products.length}`}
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
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Default price</th>
                    <th>Stock</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageProducts.map((product) => {
                    const variant = product.variants[0];
                    const image = product.images[0] ?? null;
                    return (
                      <tr key={product.id}>
                        <td>
                          <div className="flex items-center gap-3">
                            <Link className="shrink-0" href={`/admin/commerce/products/${product.id}`}>
                              <ProductThumbnail
                                alt={image?.altText ?? product.name}
                                src={image?.url ?? null}
                              />
                            </Link>
                            <div className="min-w-0">
                              <strong>{product.name}</strong>
                              <span>{variant?.sku ?? "No SKU"}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          {product.category.name}
                          {product.brand ? <span>{product.brand.name}</span> : null}
                        </td>
                        <td>{variant ? formatMoney(variant.price.toString()) : "—"}</td>
                        <td>{product.variants.reduce((sum, item) => sum + item.stockOnHand, 0)}</td>
                        <td>
                          <StatusBadge tone={product.status === "ACTIVE" ? "success" : "warning"}>
                            {product.status}
                          </StatusBadge>
                        </td>
                        <td>
                          <Link
                            className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:bg-secondary"
                            href={`/admin/commerce/products/${product.id}`}
                          >
                            Manage
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {totalPages > 1 ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                <span>
                  Page <strong className="text-foreground">{currentPage}</strong> of{" "}
                  <strong className="text-foreground">{totalPages}</strong> ({products.length} total)
                </span>
                <div className="flex items-center gap-2">
                  {currentPage > 1 ? (
                    <Link
                      className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 font-semibold text-foreground hover:bg-secondary"
                      href={buildPageHref(currentPage - 1)}
                    >
                      Previous
                    </Link>
                  ) : null}
                  {currentPage < totalPages ? (
                    <Link
                      className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 font-semibold text-foreground hover:bg-secondary"
                      href={buildPageHref(currentPage + 1)}
                    >
                      Next
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}
          </>
        )}
      </SectionCard>
    </div>
  );
}
