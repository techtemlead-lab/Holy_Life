/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import {
  ButtonLink,
  EmptyState,
  ManagementModeTabs,
  ManagementSearch,
  MetricCard,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { formatMoney } from "@/lib/commerce/money";
import { commerceSummary } from "@/lib/commerce/queries";
import { db } from "@/lib/db";

export async function AdminProductList({
  error,
  success,
  query,
  status,
  categoryId,
  brandId,
  stock,
}: {
  error?: string;
  success?: string;
  query: string;
  status: string;
  categoryId: string;
  brandId: string;
  stock: string;
}) {
  const q = query.trim().slice(0, 120);
  const selectedStatus = ["ACTIVE", "DRAFT"].includes(status) ? status : "";
  const selectedStock = ["IN", "LOW", "OUT"].includes(stock) ? stock : "";

  const [summary, rawProducts, categories, brands] = await Promise.all([
    commerceSummary(),
    db.product.findMany({
      where: {
        status: { not: "ARCHIVED" },
        ...(q ? { OR: [
          { name: { contains: q, mode: "insensitive" } },
          { nameBn: { contains: q, mode: "insensitive" } },
          { slug: { contains: q, mode: "insensitive" } },
          { category: { name: { contains: q, mode: "insensitive" } } },
          { brand: { name: { contains: q, mode: "insensitive" } } },
          { variants: { some: { sku: { contains: q, mode: "insensitive" } } } },
        ] } : {}),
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
    db.productCategory.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 200 }),
    db.productBrand.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 200 }),
  ]);

  const products = rawProducts.filter((product) => {
    if (selectedStatus && product.status !== selectedStatus) return false;
    if (categoryId && product.categoryId !== categoryId) return false;
    if (brandId === "NONE" && product.brandId) return false;
    if (brandId && brandId !== "NONE" && product.brandId !== brandId) return false;
    const totalStock = product.variants.reduce((sum, item) => sum + item.stockOnHand, 0);
    const low = product.variants.some((item) => item.stockOnHand > 0 && item.stockOnHand <= item.lowStockAt);
    if (selectedStock === "OUT" && totalStock > 0) return false;
    if (selectedStock === "IN" && totalStock <= 0) return false;
    if (selectedStock === "LOW" && !low) return false;
    return true;
  });
  const activeFilters = Boolean(selectedStatus || categoryId || brandId || selectedStock);

  return <div className="admin-page">
    <PageHeader eyebrow="E-commerce" title="Product management" description="Catalog, variants, pricing and inventory." />
    <ManagementModeTabs addHref="/admin/commerce/products/create" addLabel="Add product" baseHref="/admin/commerce/products" dataLabel="Products" mode="data" />
    <div className="metric-grid"><MetricCard icon="package" label="Products" value={String(summary.products)} helper="Not archived" tone="commerce" /><MetricCard icon="shop" label="Active" value={String(summary.activeProducts)} helper="Visible in shop" tone="success" /><MetricCard icon="inventory" label="Low stock" value={String(summary.lowStock)} helper="Needs attention" tone="warning" /><MetricCard icon="cart" label="Orders" value={String(summary.totalOrders)} helper="All time" tone="neutral" /></div>
    {error ? <div className="form-alert error">{error}</div> : null}{success ? <div className="form-alert success">{success}</div> : null}
    <SectionCard title="Catalog" description={`${products.length} matching product record${products.length === 1 ? "" : "s"}`}>
      <ManagementSearch action="/admin/commerce/products" filterCount={4} hasActiveFilters={activeFilters} placeholder="Search product, SKU, category or brand" query={q} resultLabel={`${products.length} shown`}>
        <select aria-label="Filter products by status" className="management-filter-control" defaultValue={selectedStatus} name="status"><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="DRAFT">Draft</option></select>
        <select aria-label="Filter products by category" className="management-filter-control" defaultValue={categoryId} name="categoryId"><option value="">All categories</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <select aria-label="Filter products by brand" className="management-filter-control" defaultValue={brandId} name="brandId"><option value="">All brands</option><option value="NONE">No brand</option>{brands.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <select aria-label="Filter products by stock" className="management-filter-control" defaultValue={selectedStock} name="stock"><option value="">All stock</option><option value="IN">In stock</option><option value="LOW">Low stock</option><option value="OUT">Out of stock</option></select>
      </ManagementSearch>
      {products.length === 0 ? <EmptyState icon="package" title="No matching products" description="Try changing the search or filters." /> : <div className="data-table-wrap"><table className="data-table"><thead><tr><th>Product</th><th>Category</th><th>Default price</th><th>Stock</th><th>Status</th><th></th></tr></thead><tbody>{products.map((product) => { const variant = product.variants[0]; const image = product.images[0] ?? null; return <tr key={product.id}><td><div className="flex items-center gap-3"><Link className="shrink-0" href={`/admin/commerce/products/${product.id}`}>{image ? <img alt={image.altText ?? product.name} className="h-12 w-12 shrink-0 rounded-lg border border-border bg-muted object-cover" decoding="async" loading="lazy" src={image.url} /> : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 text-muted-foreground"><Icon name="package" size={18} /></span>}</Link><div className="min-w-0"><strong>{product.name}</strong><span>{variant?.sku ?? "No SKU"}</span></div></div></td><td>{product.category.name}{product.brand ? <span>{product.brand.name}</span> : null}</td><td>{variant ? formatMoney(variant.price.toString()) : "—"}</td><td>{product.variants.reduce((sum,item)=>sum+item.stockOnHand,0)}</td><td><StatusBadge tone={product.status === "ACTIVE" ? "success" : "warning"}>{product.status}</StatusBadge></td><td><Link href={`/admin/commerce/products/${product.id}`}>Manage</Link></td></tr>; })}</tbody></table></div>}
    </SectionCard>
  </div>;
}
