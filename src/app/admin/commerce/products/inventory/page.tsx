import Link from "next/link";
import { AlertTriangle, Plus } from "lucide-react";
import { CommerceFilterPills, CommercePageHero } from "@/components/commerce/commerce-ui";
import { ProductThumbnail } from "@/components/commerce/product-thumbnail";
import {
  EmptyState,
  ManagementSearch,
  MetricCard,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; q?: string; stock?: string }>;
}) {
  await requirePermission("commerce.inventory.stock.view", "/admin/commerce/products/inventory");
  const query = await searchParams;
  const q = (query.q ?? "").trim().slice(0, 120);
  const stock = ["IN", "LOW", "OUT"].includes(query.stock ?? "") ? query.stock ?? "" : "";

  const [allActiveStock, rawVariants] = await Promise.all([
    db.productVariant.findMany({
      where: { isActive: true, product: { status: { not: "ARCHIVED" } } },
      select: { stockOnHand: true, lowStockAt: true },
    }),
    db.productVariant.findMany({
      where: {
        isActive: true,
        product: { status: { not: "ARCHIVED" } },
        ...(q
          ? {
              OR: [
                { sku: { contains: q, mode: "insensitive" } },
                { name: { contains: q, mode: "insensitive" } },
                { nameBn: { contains: q, mode: "insensitive" } },
                { product: { name: { contains: q, mode: "insensitive" } } },
                { product: { nameBn: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      include: {
        product: {
          include: {
            images: { orderBy: { position: "asc" }, take: 1 },
          },
        },
        movements: { orderBy: { createdAt: "desc" }, take: 3 },
      },
      orderBy: [{ stockOnHand: "asc" }, { updatedAt: "desc" }],
      take: 250,
    }),
  ]);

  const outOfStockCount = allActiveStock.filter((v) => v.stockOnHand <= 0).length;
  const lowStockCount = allActiveStock.filter(
    (v) => v.stockOnHand > 0 && v.stockOnHand <= v.lowStockAt,
  ).length;
  const healthyCount = allActiveStock.filter((v) => v.stockOnHand > v.lowStockAt).length;

  const variants = rawVariants.filter((variant) => {
    if (stock === "OUT") return variant.stockOnHand <= 0;
    if (stock === "LOW") return variant.stockOnHand > 0 && variant.stockOnHand <= variant.lowStockAt;
    if (stock === "IN") return variant.stockOnHand > 0;
    return true;
  });

  const filterHref = (nextStock: string) => {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    if (nextStock) qs.set("stock", nextStock);
    return qs.toString()
      ? `/admin/commerce/products/inventory?${qs.toString()}`
      : "/admin/commerce/products/inventory";
  };

  return (
    <div className="admin-page space-y-5 pb-8">
      <CommercePageHero>
        <PageHeader
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
                href="/admin/commerce/products"
              >
                All products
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
            { label: "Products", href: "/admin/commerce/products" },
            { label: "Inventory" },
          ]}
          description="Monitor live SKU quantities, resolve low-stock alerts, and post audited stock adjustments."
          eyebrow="Inventory data"
          title="Stock ledger"
        />
      </CommercePageHero>

      <div className="metric-grid metric-grid-four">
        <MetricCard
          helper="Non-archived products"
          icon="inventory"
          label="Active SKUs"
          tone="commerce"
          value={String(allActiveStock.length)}
        />
        <MetricCard
          helper="Immediate restock needed"
          icon="package"
          label="Out of stock"
          tone={outOfStockCount > 0 ? "warning" : "success"}
          value={String(outOfStockCount)}
        />
        <MetricCard
          helper="At or below threshold"
          icon="bell"
          label="Low stock alerts"
          tone={lowStockCount > 0 ? "warning" : "success"}
          value={String(lowStockCount)}
        />
        <MetricCard
          helper="Above threshold"
          icon="activity"
          label="Healthy stock"
          tone="success"
          value={String(healthyCount)}
        />
      </div>

      {outOfStockCount > 0 || lowStockCount > 0 ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/90 bg-amber-50/90 px-4 py-3 text-[13px] text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
          role="status"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Stock alert:</strong>{" "}
              {outOfStockCount > 0 ? `${outOfStockCount} out of stock` : ""}
              {outOfStockCount > 0 && lowStockCount > 0 ? " · " : ""}
              {lowStockCount > 0 ? `${lowStockCount} running low` : ""}. Automated alerts notify inventory managers when stock drops below threshold.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {outOfStockCount > 0 ? (
              <Link
                className="inline-flex h-8 items-center rounded-lg border border-rose-300 bg-white px-3 text-xs font-semibold text-rose-800 transition hover:bg-rose-50 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
                href="/admin/commerce/products/inventory?stock=OUT"
              >
                View out of stock
              </Link>
            ) : null}
            {lowStockCount > 0 ? (
              <Link
                className="inline-flex h-8 items-center rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-900 transition hover:bg-amber-50 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200"
                href="/admin/commerce/products/inventory?stock=LOW"
              >
                View low stock
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <SectionCard
        description={`${variants.length} matching active SKU${variants.length === 1 ? "" : "s"}`}
        title="Variants"
      >
        <div className="mb-4 space-y-3">
          <CommerceFilterPills
            ariaLabel="Stock filter pills"
            items={[
              {
                key: "all",
                label: "All SKUs",
                href: filterHref(""),
                active: !stock,
                count: allActiveStock.length,
              },
              {
                key: "out",
                label: "Out of stock",
                href: filterHref("OUT"),
                active: stock === "OUT",
                count: outOfStockCount,
                dotColor: "rose",
              },
              {
                key: "low",
                label: "Low stock",
                href: filterHref("LOW"),
                active: stock === "LOW",
                count: lowStockCount,
                dotColor: "amber",
              },
              {
                key: "in",
                label: "In stock",
                href: filterHref("IN"),
                active: stock === "IN",
                count: outOfStockCount + lowStockCount <= allActiveStock.length
                  ? allActiveStock.length - outOfStockCount
                  : undefined,
                dotColor: "emerald",
              },
            ]}
          />

          <ManagementSearch
            action="/admin/commerce/products/inventory"
            filterCount={1}
            hasActiveFilters={Boolean(stock)}
            placeholder="Search product, variant or SKU"
            query={q}
            resultLabel={`${variants.length} shown`}
          >
            <select
              aria-label="Filter inventory by stock state"
              className="management-filter-control"
              defaultValue={stock}
              name="stock"
            >
              <option value="">All stock</option>
              <option value="IN">In stock</option>
              <option value="LOW">Low stock</option>
              <option value="OUT">Out of stock</option>
            </select>
          </ManagementSearch>
        </div>

        {variants.length === 0 ? (
          <EmptyState
            description="No inventory record matches the current search or filter."
            icon="inventory"
            title="No matching SKUs"
          />
        ) : (
          <div className="data-table-wrap overflow-hidden rounded-xl border border-border/80">
            <Table className="data-table">
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent">
                  <TableHead>Product / SKU</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>On hand</TableHead>
                  <TableHead>Threshold</TableHead>
                  <TableHead>Quick adjustment</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {variants.map((variant) => {
                  const thumb = variant.product.images[0] ?? null;
                  const lastMove = variant.movements[0] ?? null;
                  return (
                    <TableRow className="transition-colors hover:bg-muted/25" key={variant.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Link
                            className="shrink-0"
                            href={`/admin/commerce/products/${variant.productId}`}
                          >
                            <ProductThumbnail
                              alt={thumb?.altText ?? variant.product.name}
                              src={thumb?.url ?? null}
                            />
                          </Link>
                          <div className="min-w-0">
                            <Link
                              className="block truncate text-[13.5px] font-semibold text-foreground transition hover:text-emerald-700 dark:hover:text-emerald-300"
                              href={`/admin/commerce/products/${variant.productId}`}
                            >
                              {variant.product.name}
                            </Link>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span>{variant.name}</span>
                              <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10.5px]">
                                {variant.sku}
                              </span>
                            </div>
                            {lastMove ? (
                              <span className="mt-1 inline-block text-[10.5px] text-muted-foreground">
                                Last: {lastMove.type.replaceAll("_", " ")} ({lastMove.quantity > 0 ? "+" : ""}
                                {lastMove.quantity})
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-semibold tabular-nums text-foreground">
                        {formatMoney(variant.price.toString())}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          tone={
                            variant.stockOnHand <= 0
                              ? "danger"
                              : variant.stockOnHand <= variant.lowStockAt
                                ? "warning"
                                : "success"
                          }
                        >
                          {variant.stockOnHand}
                        </StatusBadge>
                      </TableCell>
                      <TableCell className="tabular-nums text-muted-foreground">
                        {variant.lowStockAt}
                      </TableCell>
                      <TableCell>
                        <form
                          action="/api/admin/commerce/inventory"
                          className="flex flex-wrap items-center gap-1.5"
                          method="post"
                        >
                          <input name="variantId" type="hidden" value={variant.id} />
                          <select
                            aria-label={`Adjustment type for ${variant.sku}`}
                            className="h-8 rounded-lg border border-input bg-background px-2 text-xs text-foreground"
                            name="type"
                          >
                            <option value="PURCHASE">Purchase / in</option>
                            <option value="ADJUSTMENT_IN">Adjustment in</option>
                            <option value="ADJUSTMENT_OUT">Adjustment out</option>
                            <option value="DAMAGE_OUT">Damage out</option>
                            <option value="RETURN_IN">Return in</option>
                          </select>
                          <input
                            aria-label={`Quantity for ${variant.sku}`}
                            className="h-8 w-16 rounded-lg border border-input bg-background px-2 text-xs tabular-nums text-foreground"
                            defaultValue="1"
                            min="1"
                            name="quantity"
                            type="number"
                          />
                          <input
                            aria-label={`Reason for ${variant.sku}`}
                            className="h-8 w-28 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground"
                            name="note"
                            placeholder="Reason"
                          />
                          <button
                            className="inline-flex h-8 items-center rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white! shadow-2xs transition hover:bg-emerald-800"
                            style={{ color: "#ffffff" }}
                            type="submit"
                          >
                            Post
                          </button>
                        </form>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
