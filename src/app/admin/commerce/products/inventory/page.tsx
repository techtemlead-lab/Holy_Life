import {
  ManagementSearch,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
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

  const rawVariants = await db.productVariant.findMany({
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
  });

  const variants = rawVariants.filter((variant) => { if (stock === "OUT") return variant.stockOnHand <= 0; if (stock === "LOW") return variant.stockOnHand > 0 && variant.stockOnHand <= variant.lowStockAt; if (stock === "IN") return variant.stockOnHand > 0; return true; });

  return (
    <div className="admin-page">
      <PageHeader description={`${variants.length} matching active SKU${variants.length === 1 ? "" : "s"}`} eyebrow="Inventory data" title="Stock ledger" />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <SectionCard title="Variants">
        <ManagementSearch action="/admin/commerce/products/inventory" filterCount={1} hasActiveFilters={Boolean(stock)} placeholder="Search product, variant or SKU" query={q} resultLabel={`${variants.length} shown`}>
          <select aria-label="Filter inventory by stock state" className="management-filter-control" defaultValue={stock} name="stock"><option value="">All stock</option><option value="IN">In stock</option><option value="LOW">Low stock</option><option value="OUT">Out of stock</option></select>
        </ManagementSearch>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Product / SKU</th><th>Price</th><th>On hand</th><th>Threshold</th><th>Adjust</th></tr>
            </thead>
            <tbody>
              {variants.map((variant) => (
                <tr key={variant.id}>
                  <td><strong>{variant.product.name}</strong><span>{variant.name} · {variant.sku}</span></td>
                  <td>{formatMoney(variant.price.toString())}</td>
                  <td><StatusBadge tone={variant.stockOnHand <= variant.lowStockAt ? "warning" : "success"}>{variant.stockOnHand}</StatusBadge></td>
                  <td>{variant.lowStockAt}</td>
                  <td>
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
                  </td>
                </tr>
              ))}
              {!variants.length ? <tr><td colSpan={5}>No inventory record matches this search.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
