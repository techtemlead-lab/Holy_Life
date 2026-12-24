import Link from "next/link";
import {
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
        product: true,
        movements: { orderBy: { createdAt: "desc" }, take: 3 },
      },
      orderBy: [{ stockOnHand: "asc" }, { updatedAt: "desc" }],
      take: 250,
    }),
  ]);

  const outOfStockCount = allActiveStock.filter((v) => v.stockOnHand <= 0).length;
  const lowStockCount = allActiveStock.filter((v) => v.stockOnHand > 0 && v.stockOnHand <= v.lowStockAt).length;
  const healthyCount = allActiveStock.filter((v) => v.stockOnHand > v.lowStockAt).length;

  const variants = rawVariants.filter((variant) => {
    if (stock === "OUT") return variant.stockOnHand <= 0;
    if (stock === "LOW") return variant.stockOnHand > 0 && variant.stockOnHand <= variant.lowStockAt;
    if (stock === "IN") return variant.stockOnHand > 0;
    return true;
  });

  return (
    <div className="admin-page content-stack">
      <PageHeader
        description={`${variants.length} matching active SKU${variants.length === 1 ? "" : "s"}`}
        eyebrow="Inventory data"
        title="Stock ledger"
      />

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
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
          role="status"
        >
          <span>
            <strong>Stock alert:</strong>{" "}
            {outOfStockCount > 0 ? `${outOfStockCount} out of stock` : ""}
            {outOfStockCount > 0 && lowStockCount > 0 ? " · " : ""}
            {lowStockCount > 0 ? `${lowStockCount} running low` : ""}. Automated alerts are sent to inventory managers when stock drops below threshold.
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {outOfStockCount > 0 ? (
              <Link className="ui-button ui-button-secondary" href="/admin/commerce/products/inventory?stock=OUT">
                View out of stock
              </Link>
            ) : null}
            {lowStockCount > 0 ? (
              <Link className="ui-button ui-button-secondary" href="/admin/commerce/products/inventory?stock=LOW">
                View low stock
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <SectionCard title="Variants">
        <ManagementSearch
          action="/admin/commerce/products/inventory"
          filterCount={1}
          hasActiveFilters={Boolean(stock)}
          placeholder="Search product, variant or SKU"
          query={q}
          resultLabel={`${variants.length} shown`}
        >
          <select aria-label="Filter inventory by stock state" className="management-filter-control" defaultValue={stock} name="stock">
            <option value="">All stock</option>
            <option value="IN">In stock</option>
            <option value="LOW">Low stock</option>
            <option value="OUT">Out of stock</option>
          </select>
        </ManagementSearch>

        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent"><TableHead>Product / SKU</TableHead><TableHead>Price</TableHead><TableHead>On hand</TableHead><TableHead>Threshold</TableHead><TableHead>Adjust</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {variants.map((variant) => (
                <TableRow key={variant.id}>
                  <TableCell><strong>{variant.product.name}</strong><span>{variant.name} · {variant.sku}</span></TableCell>
                  <TableCell className="tabular-nums font-semibold">{formatMoney(variant.price.toString())}</TableCell>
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
                  <TableCell className="tabular-nums">{variant.lowStockAt}</TableCell>
                  <TableCell>
                    <form action="/api/admin/commerce/inventory" className="table-inline-form" method="post">
                      <input name="variantId" type="hidden" value={variant.id} />
                      <select name="type">
                        <option value="PURCHASE">Purchase / in</option>
                        <option value="ADJUSTMENT_IN">Adjustment in</option>
                        <option value="ADJUSTMENT_OUT">Adjustment out</option>
                        <option value="DAMAGE_OUT">Damage out</option>
                        <option value="RETURN_IN">Return in</option>
                      </select>
                      <input defaultValue="1" min="1" name="quantity" type="number" />
                      <input name="note" placeholder="Reason" />
                      <button className="ui-button ui-button-quiet" type="submit">Post</button>
                    </form>
                  </TableCell>
                </TableRow>
              ))}
              {!variants.length ? <TableRow className="hover:bg-transparent"><TableCell colSpan={5}>No inventory record matches this search.</TableCell></TableRow> : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
