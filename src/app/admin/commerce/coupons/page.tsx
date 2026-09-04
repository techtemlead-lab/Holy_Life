import {
  ButtonLink,
  ManagementModeTabs,
  ManagementSearch,
  MetricCard,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

type CouponQuery = {
  error?: string;
  success?: string;
  q?: string;
  view?: string;
  status?: string;
  type?: string;
};

function couponValue(type: string, value: { toString(): string }): string {
  return type === "FIXED" ? formatMoney(value.toString()) : `${value.toString()}%`;
}

export default async function Page({ searchParams }: { searchParams: Promise<CouponQuery> }) {
  await requirePermission("commerce.catalog.coupon.manage", "/admin/commerce/coupons");

  const query = await searchParams;
  const mode = query.view === "add" || Boolean(query.error && query.view === "add") ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = ["ACTIVE", "INACTIVE"].includes(query.status ?? "") ? query.status ?? "" : "";
  const type = ["FIXED", "PERCENTAGE"].includes(query.type ?? "") ? query.type ?? "" : "";

  const [coupons, activeCoupons, inactiveCoupons, redemptionCount] = mode === "data"
    ? await Promise.all([
        db.coupon.findMany({
          where: {
            ...(q
              ? {
                  OR: [
                    { code: { contains: q, mode: "insensitive" as const } },
                    { name: { contains: q, mode: "insensitive" as const } },
                  ],
                }
              : {}),
            ...(status ? { isActive: status === "ACTIVE" } : {}),
            ...(type ? { type: type as "FIXED" | "PERCENTAGE" } : {}),
          },
          include: { _count: { select: { redemptions: true, orders: true } } },
          orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
          take: 200,
        }),
        db.coupon.count({ where: { isActive: true } }),
        db.coupon.count({ where: { isActive: false } }),
        db.couponRedemption.count(),
      ])
    : [[], 0, 0, 0];

  return (
    <div className="admin-page management-mode-stack commerce-management-page">
      <PageHeader
        eyebrow="Promotion"
        title="Coupons & discounts"
        actions={
          <ButtonLink href={mode === "data" ? "/admin/commerce/coupons?view=add" : "/admin/commerce/coupons"} variant="secondary">
            {mode === "data" ? "Add coupon" : "View coupons"}
          </ButtonLink>
        }
      />
      <ManagementModeTabs addLabel="Add coupon" baseHref="/admin/commerce/coupons" dataLabel="Coupons" mode={mode} />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <>
          <div className="metric-grid metric-grid-three commerce-management-metrics">
            <MetricCard icon="check" label="Active coupons" value={String(activeCoupons)} helper="Available for checkout" tone="success" />
            <MetricCard icon="settings" label="Inactive coupons" value={String(inactiveCoupons)} helper="Safely retained" tone="neutral" />
            <MetricCard icon="cart" label="Redemptions" value={String(redemptionCount)} helper="Historical uses" tone="commerce" />
          </div>

          <SectionCard
            action={<ButtonLink href="/admin/commerce/coupons?view=add" variant="quiet">Create coupon</ButtonLink>}
            className="commerce-management-card"
            description="Open any coupon to edit its rules or activate/deactivate it. Historical redemptions remain auditable."
            title="Coupon data"
          >
            <ManagementSearch
              action="/admin/commerce/coupons"
              filterCount={2}
              hasActiveFilters={Boolean(status || type)}
              placeholder="Search coupon code or name"
              query={q}
              resultLabel={`${coupons.length} shown`}
            >
              <select aria-label="Filter coupons by status" className="management-filter-control" defaultValue={status} name="status">
                <option value="">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
              <select aria-label="Filter coupons by type" className="management-filter-control" defaultValue={type} name="type">
                <option value="">All types</option>
                <option value="FIXED">Fixed</option>
                <option value="PERCENTAGE">Percentage</option>
              </select>
            </ManagementSearch>

            <div className="managed-record-list commerce-managed-record-list">
              {coupons.map((coupon) => (
                <details className="managed-record commerce-management-record" key={coupon.id}>
                  <summary>
                    <span>
                      <strong>{coupon.code} · {coupon.name}</strong>
                      <small>
                        {coupon.type === "FIXED" ? "Fixed" : "Percentage"} {couponValue(coupon.type, coupon.value)} · {coupon._count.redemptions} use(s)
                        {coupon.usageLimit ? ` of ${coupon.usageLimit}` : ""} · {coupon._count.orders} linked order(s)
                      </small>
                    </span>
                    <StatusBadge tone={coupon.isActive ? "success" : "neutral"}>{coupon.isActive ? "ACTIVE" : "INACTIVE"}</StatusBadge>
                    <span className="managed-record-edit-label">Edit</span>
                  </summary>

                  <form action={`/api/admin/commerce/coupons/${coupon.id}`} className="panel-form managed-record-form" method="post">
                    <div className="panel-form-grid">
                      <label>Code<input defaultValue={coupon.code} maxLength={50} name="code" required /></label>
                      <label>Name<input defaultValue={coupon.name} maxLength={120} name="name" required /></label>
                      <label>Type<select defaultValue={coupon.type} name="type"><option value="FIXED">FIXED</option><option value="PERCENTAGE">PERCENTAGE</option></select></label>
                      <label>Value<input defaultValue={coupon.value.toString()} min="0" name="value" step="0.01" type="number" required /></label>
                      <label>Minimum subtotal<input defaultValue={coupon.minimumSubtotal?.toString() ?? ""} min="0" name="minimumSubtotal" step="0.01" type="number" /></label>
                      <label>Maximum discount<input defaultValue={coupon.maximumDiscount?.toString() ?? ""} min="0" name="maximumDiscount" step="0.01" type="number" /></label>
                      <label>Total usage limit<input defaultValue={coupon.usageLimit ?? ""} min="1" name="usageLimit" type="number" /></label>
                      <label>Per-user limit<input defaultValue={coupon.perUserLimit} min="1" name="perUserLimit" type="number" /></label>
                    </div>
                    <div className="managed-record-form-footer">
                      <label className="form-checkbox"><input defaultChecked={coupon.isActive} name="isActive" type="checkbox" value="true" /><span>Coupon active</span></label>
                      <button className="ui-button ui-button-primary" type="submit">Save coupon</button>
                    </div>
                  </form>
                </details>
              ))}
              {!coupons.length ? <p className="commerce-management-empty">No coupon matches the current filters.</p> : null}
            </div>
          </SectionCard>
        </>
      ) : (
        <SectionCard
          className="commerce-management-card commerce-create-card"
          description="Create a reusable discount rule. Coupons can be edited or deactivated later without deleting historical order references."
          title="Add coupon"
        >
          <form action="/api/admin/commerce/coupons" className="panel-form" method="post">
            <div className="panel-form-grid">
              <label>Code<input maxLength={50} name="code" placeholder="WELCOME250" required /></label>
              <label>Name<input maxLength={120} name="name" placeholder="Welcome discount" required /></label>
              <label>Type<select name="type"><option value="FIXED">FIXED</option><option value="PERCENTAGE">PERCENTAGE</option></select></label>
              <label>Value<input min="0" name="value" step="0.01" type="number" required /></label>
              <label>Minimum subtotal<input min="0" name="minimumSubtotal" step="0.01" type="number" /></label>
              <label>Maximum discount<input min="0" name="maximumDiscount" step="0.01" type="number" /></label>
              <label>Total usage limit<input min="1" name="usageLimit" type="number" /></label>
              <label>Per-user limit<input defaultValue="1" min="1" name="perUserLimit" type="number" /></label>
            </div>
            <div className="managed-record-form-footer">
              <label className="form-checkbox"><input defaultChecked name="isActive" type="checkbox" value="true" /><span>Activate immediately</span></label>
              <button className="ui-button ui-button-primary" type="submit">Create coupon</button>
            </div>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
