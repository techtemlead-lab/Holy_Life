import { Pencil, Plus, TicketPercent } from "lucide-react";
import { CommerceFilterPills, CommercePageHero } from "@/components/commerce/commerce-ui";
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

  const [coupons, activeCoupons, inactiveCoupons, redemptionCount] =
    mode === "data"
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

  const filterHref = (overrides: { status?: string; type?: string }) => {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    const nextStatus = overrides.status !== undefined ? overrides.status : status;
    const nextType = overrides.type !== undefined ? overrides.type : type;
    if (nextStatus) qs.set("status", nextStatus);
    if (nextType) qs.set("type", nextType);
    return qs.toString() ? `/admin/commerce/coupons?${qs.toString()}` : "/admin/commerce/coupons";
  };

  return (
    <div className="admin-page management-mode-stack commerce-management-page space-y-5 pb-8">
      <CommercePageHero>
        <PageHeader
          actions={
            <ButtonLink
              href={mode === "data" ? "/admin/commerce/coupons?view=add" : "/admin/commerce/coupons"}
              variant="secondary"
            >
              {mode === "data" ? (
                <>
                  <Plus className="mr-1 inline size-3.5" />
                  Add coupon
                </>
              ) : (
                "View coupons"
              )}
            </ButtonLink>
          }
          breadcrumbs={[
            { label: "Admin", href: "/admin" },
            { label: "Commerce", href: "/admin/commerce/products" },
            { label: "Coupons" },
          ]}
          description="Create promo codes, percentage or fixed discounts, and usage limits without breaking historical orders."
          eyebrow="Promotion"
          title="Coupons & discounts"
        />
      </CommercePageHero>

      <ManagementModeTabs
        addLabel="Add coupon"
        baseHref="/admin/commerce/coupons"
        dataLabel="Coupons"
        mode={mode}
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <>
          <div className="metric-grid metric-grid-three commerce-management-metrics">
            <MetricCard
              helper="Available for checkout"
              icon="check"
              label="Active coupons"
              tone="success"
              value={String(activeCoupons)}
            />
            <MetricCard
              helper="Safely retained"
              icon="settings"
              label="Inactive coupons"
              tone="neutral"
              value={String(inactiveCoupons)}
            />
            <MetricCard
              helper="Historical uses"
              icon="cart"
              label="Redemptions"
              tone="commerce"
              value={String(redemptionCount)}
            />
          </div>

          <SectionCard
            action={
              <ButtonLink href="/admin/commerce/coupons?view=add" variant="quiet">
                Create coupon
              </ButtonLink>
            }
            className="commerce-management-card"
            description="Open any coupon to edit its rules or activate/deactivate it. Historical redemptions remain auditable."
            title="Coupon data"
          >
            <div className="mb-4 space-y-3">
              <CommerceFilterPills
                ariaLabel="Coupon filters"
                items={[
                  {
                    key: "all",
                    label: "All",
                    href: filterHref({ status: "", type: "" }),
                    active: !status && !type,
                    count: activeCoupons + inactiveCoupons,
                  },
                  {
                    key: "active",
                    label: "Active",
                    href: filterHref({ status: "ACTIVE" }),
                    active: status === "ACTIVE",
                    count: activeCoupons,
                    dotColor: "emerald",
                  },
                  {
                    key: "inactive",
                    label: "Inactive",
                    href: filterHref({ status: "INACTIVE" }),
                    active: status === "INACTIVE",
                    count: inactiveCoupons,
                    dotColor: "slate",
                  },
                  {
                    key: "fixed",
                    label: "Fixed BDT",
                    href: filterHref({ type: "FIXED" }),
                    active: type === "FIXED",
                  },
                  {
                    key: "percentage",
                    label: "Percentage %",
                    href: filterHref({ type: "PERCENTAGE" }),
                    active: type === "PERCENTAGE",
                  },
                ]}
              />

              <ManagementSearch
                action="/admin/commerce/coupons"
                filterCount={2}
                hasActiveFilters={Boolean(status || type)}
                placeholder="Search coupon code or name"
                query={q}
                resultLabel={`${coupons.length} shown`}
              >
                <select
                  aria-label="Filter coupons by status"
                  className="management-filter-control"
                  defaultValue={status}
                  name="status"
                >
                  <option value="">All statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
                <select
                  aria-label="Filter coupons by type"
                  className="management-filter-control"
                  defaultValue={type}
                  name="type"
                >
                  <option value="">All types</option>
                  <option value="FIXED">Fixed</option>
                  <option value="PERCENTAGE">Percentage</option>
                </select>
              </ManagementSearch>
            </div>

            {coupons.length === 0 ? (
              <EmptyState
                action={
                  <ButtonLink href="/admin/commerce/coupons?view=add">Create coupon</ButtonLink>
                }
                description="No coupon matches the current filters."
                icon="cart"
                title="No coupons found"
              />
            ) : (
              <div className="managed-record-list commerce-managed-record-list space-y-2.5">
                {coupons.map((coupon) => (
                  <details
                    className="managed-record commerce-management-record group overflow-hidden rounded-xl border border-border/85 bg-card transition hover:border-emerald-300/80 open:border-emerald-400 open:shadow-xs dark:open:border-emerald-700"
                    key={coupon.id}
                  >
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/30">
                      <div className="flex min-w-0 flex-wrap items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <TicketPercent className="size-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <code className="rounded-md border border-dashed border-emerald-400 bg-emerald-50/70 px-2 py-0.5 font-mono text-[12.5px] font-bold tracking-wider text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200">
                              {coupon.code}
                            </code>
                            <strong className="truncate text-[14px] font-semibold text-foreground">
                              {coupon.name}
                            </strong>
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 dark:bg-amber-950/70 dark:text-amber-200">
                              {couponValue(coupon.type, coupon.value)} OFF
                            </span>
                          </div>
                          <small className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-muted-foreground">
                            <span>
                              {coupon._count.redemptions} use(s)
                              {coupon.usageLimit ? ` of ${coupon.usageLimit}` : ""}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{coupon._count.orders} linked order(s)</span>
                            {coupon.minimumSubtotal ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Min {formatMoney(coupon.minimumSubtotal.toString())}</span>
                              </>
                            ) : null}
                            {coupon.maximumDiscount ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Max {formatMoney(coupon.maximumDiscount.toString())}</span>
                              </>
                            ) : null}
                          </small>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <StatusBadge tone={coupon.isActive ? "success" : "neutral"}>
                          {coupon.isActive ? "ACTIVE" : "INACTIVE"}
                        </StatusBadge>
                        <span className="managed-record-edit-label inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-[12px] font-semibold text-foreground transition group-open:border-emerald-300 group-open:bg-emerald-50 group-open:text-emerald-800 dark:group-open:bg-emerald-950/60 dark:group-open:text-emerald-200">
                          <Pencil className="size-3" />
                          Edit
                        </span>
                      </div>
                    </summary>

                    <form
                      action={`/api/admin/commerce/coupons/${coupon.id}`}
                      className="panel-form managed-record-form border-t border-border/70 bg-muted/15 p-4 sm:p-5"
                      method="post"
                    >
                      <div className="panel-form-grid">
                        <label>
                          Code
                          <input defaultValue={coupon.code} maxLength={50} name="code" required />
                        </label>
                        <label>
                          Name
                          <input defaultValue={coupon.name} maxLength={120} name="name" required />
                        </label>
                        <label>
                          Type
                          <select defaultValue={coupon.type} name="type">
                            <option value="FIXED">FIXED</option>
                            <option value="PERCENTAGE">PERCENTAGE</option>
                          </select>
                        </label>
                        <label>
                          Value
                          <input
                            defaultValue={coupon.value.toString()}
                            min="0"
                            name="value"
                            step="0.01"
                            type="number"
                            required
                          />
                        </label>
                        <label>
                          Minimum subtotal
                          <input
                            defaultValue={coupon.minimumSubtotal?.toString() ?? ""}
                            min="0"
                            name="minimumSubtotal"
                            placeholder="Optional"
                            step="0.01"
                            type="number"
                          />
                        </label>
                        <label>
                          Maximum discount
                          <input
                            defaultValue={coupon.maximumDiscount?.toString() ?? ""}
                            min="0"
                            name="maximumDiscount"
                            placeholder="Optional"
                            step="0.01"
                            type="number"
                          />
                        </label>
                        <label>
                          Total usage limit
                          <input
                            defaultValue={coupon.usageLimit ?? ""}
                            min="1"
                            name="usageLimit"
                            placeholder="Unlimited"
                            type="number"
                          />
                        </label>
                        <label>
                          Per-user limit
                          <input
                            defaultValue={coupon.perUserLimit}
                            min="1"
                            name="perUserLimit"
                            type="number"
                          />
                        </label>
                      </div>
                      <div className="managed-record-form-footer mt-4 border-t border-border/70 pt-3">
                        <label className="form-checkbox">
                          <input
                            defaultChecked={coupon.isActive}
                            name="isActive"
                            type="checkbox"
                            value="true"
                          />
                          <span>Coupon active</span>
                        </label>
                        <button
                          className="ui-button ui-button-primary"
                          style={{ backgroundColor: "#047857", color: "#ffffff" }}
                          type="submit"
                        >
                          Save coupon
                        </button>
                      </div>
                    </form>
                  </details>
                ))}
              </div>
            )}
          </SectionCard>
        </>
      ) : (
        <SectionCard
          className="commerce-management-card commerce-create-card"
          description="Create a reusable discount rule. Coupons can be edited or deactivated later without deleting historical order references."
          title="Add coupon"
        >
          <form action="/api/admin/commerce/coupons" className="panel-form space-y-4" method="post">
            <div className="panel-form-grid">
              <label>
                Code
                <input maxLength={50} name="code" placeholder="WELCOME250" required />
              </label>
              <label>
                Name
                <input maxLength={120} name="name" placeholder="Welcome discount" required />
              </label>
              <label>
                Type
                <select name="type">
                  <option value="FIXED">FIXED</option>
                  <option value="PERCENTAGE">PERCENTAGE</option>
                </select>
              </label>
              <label>
                Value
                <input min="0" name="value" placeholder="e.g., 250 or 10" step="0.01" type="number" required />
              </label>
              <label>
                Minimum subtotal
                <input min="0" name="minimumSubtotal" placeholder="Optional minimum cart" step="0.01" type="number" />
              </label>
              <label>
                Maximum discount
                <input min="0" name="maximumDiscount" placeholder="Optional cap" step="0.01" type="number" />
              </label>
              <label>
                Total usage limit
                <input min="1" name="usageLimit" placeholder="Leave blank for unlimited" type="number" />
              </label>
              <label>
                Per-user limit
                <input defaultValue="1" min="1" name="perUserLimit" type="number" />
              </label>
            </div>
            <div className="managed-record-form-footer border-t border-border/70 pt-3">
              <label className="form-checkbox">
                <input defaultChecked name="isActive" type="checkbox" value="true" />
                <span>Activate immediately</span>
              </label>
              <button
                className="ui-button ui-button-primary"
                style={{ backgroundColor: "#047857", color: "#ffffff" }}
                type="submit"
              >
                Create coupon
              </button>
            </div>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
