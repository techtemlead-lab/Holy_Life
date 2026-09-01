import {
  ManagementModeTabs,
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
  searchParams: Promise<{ error?: string; success?: string; q?: string; view?: string; status?: string; type?: string }>;
}) {
  await requirePermission("commerce.catalog.coupon.manage", "/admin/commerce/coupons");
  const query = await searchParams;
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = ["ACTIVE", "INACTIVE"].includes(query.status ?? "") ? query.status ?? "" : "";
  const type = ["FIXED", "PERCENTAGE"].includes(query.type ?? "") ? query.type ?? "" : "";
  const rawCoupons = mode === "data"
    ? await db.coupon.findMany({
        where: q
          ? {
              OR: [
                { code: { contains: q, mode: "insensitive" } },
                { name: { contains: q, mode: "insensitive" } },
              ],
            }
          : undefined,
        include: { _count: { select: { redemptions: true } } },
        orderBy: { createdAt: "desc" },
        take: 200,
      })
    : [];
  const coupons = rawCoupons.filter((coupon) => (!status || (status === "ACTIVE" ? coupon.isActive : !coupon.isActive)) && (!type || coupon.type === type));

  return (
    <div className="admin-page management-mode-stack">
      <PageHeader eyebrow="Promotion" title="Coupons & discounts" />
      <ManagementModeTabs addLabel="Add coupon" baseHref="/admin/commerce/coupons" dataLabel="Coupons" mode={mode} />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <SectionCard title="Coupon data">
          <ManagementSearch action="/admin/commerce/coupons" filterCount={2} hasActiveFilters={Boolean(status || type)} placeholder="Search coupon code or name" query={q} resultLabel={`${coupons.length} shown`}><select aria-label="Filter coupons by status" className="management-filter-control" defaultValue={status} name="status"><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select><select aria-label="Filter coupons by type" className="management-filter-control" defaultValue={type} name="type"><option value="">All types</option><option value="FIXED">Fixed</option><option value="PERCENTAGE">Percentage</option></select></ManagementSearch>
          <div className="settings-list">
            {coupons.map((coupon) => (
              <div key={coupon.id}>
                <span>
                  <strong>{coupon.code} · {coupon.name}</strong>
                  <small>{coupon.type === "FIXED" ? formatMoney(coupon.value.toString()) : `${coupon.value.toString()}%`} · {coupon._count.redemptions} use(s)</small>
                </span>
                <StatusBadge tone={coupon.isActive ? "success" : "neutral"}>{coupon.isActive ? "Active" : "Inactive"}</StatusBadge>
              </div>
            ))}
            {!coupons.length ? <p>No coupon matches this search.</p> : null}
          </div>
        </SectionCard>
      ) : (
        <SectionCard title="Add coupon">
          <form action="/api/admin/commerce/coupons" className="panel-form" method="post">
            <div className="form-grid two">
              <label>Code<input name="code" required /></label>
              <label>Name<input name="name" required /></label>
              <label>Type<select name="type"><option>FIXED</option><option>PERCENTAGE</option></select></label>
              <label>Value<input min="0" name="value" step="0.01" type="number" required /></label>
              <label>Minimum subtotal<input min="0" name="minimumSubtotal" step="0.01" type="number" /></label>
              <label>Maximum discount<input min="0" name="maximumDiscount" step="0.01" type="number" /></label>
              <label>Total usage limit<input min="1" name="usageLimit" type="number" /></label>
              <label>Per-user limit<input defaultValue="1" min="1" name="perUserLimit" type="number" /></label>
            </div>
            <button className="ui-button ui-button-primary" type="submit">Add coupon</button>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
