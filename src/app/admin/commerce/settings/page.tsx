import { Clock, Pencil, Plus, Truck } from "lucide-react";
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

type ShippingQuery = {
  error?: string;
  success?: string;
  q?: string;
  view?: string;
  status?: string;
  fee?: string;
};

export default async function Page({ searchParams }: { searchParams: Promise<ShippingQuery> }) {
  await requirePermission("commerce.shipping.shipping.manage", "/admin/commerce/settings");

  const query = await searchParams;
  const mode = query.view === "add" || Boolean(query.error && query.view === "add") ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = ["ACTIVE", "INACTIVE"].includes(query.status ?? "") ? query.status ?? "" : "";
  const fee = ["FREE", "PAID"].includes(query.fee ?? "") ? query.fee ?? "" : "";

  const [methods, activeMethods, freeMethods, usedMethods] =
    mode === "data"
      ? await Promise.all([
          db.shippingMethod.findMany({
            where: {
              ...(q
                ? {
                    OR: [
                      { code: { contains: q, mode: "insensitive" as const } },
                      { name: { contains: q, mode: "insensitive" as const } },
                      { nameBn: { contains: q, mode: "insensitive" as const } },
                    ],
                  }
                : {}),
              ...(status ? { isActive: status === "ACTIVE" } : {}),
              ...(fee === "FREE" ? { fee: 0 } : fee === "PAID" ? { fee: { gt: 0 } } : {}),
            },
            include: { _count: { select: { orders: true } } },
            orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
            take: 200,
          }),
          db.shippingMethod.count({ where: { isActive: true } }),
          db.shippingMethod.count({ where: { isActive: true, fee: 0 } }),
          db.shippingMethod.count({ where: { orders: { some: {} } } }),
        ])
      : [[], 0, 0, 0];

  const filterHref = (overrides: { status?: string; fee?: string }) => {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    const nextStatus = overrides.status !== undefined ? overrides.status : status;
    const nextFee = overrides.fee !== undefined ? overrides.fee : fee;
    if (nextStatus) qs.set("status", nextStatus);
    if (nextFee) qs.set("fee", nextFee);
    return qs.toString() ? `/admin/commerce/settings?${qs.toString()}` : "/admin/commerce/settings";
  };

  return (
    <div className="admin-page management-mode-stack commerce-management-page space-y-5 pb-8">
      <CommercePageHero>
        <PageHeader
          actions={
            <ButtonLink
              href={mode === "data" ? "/admin/commerce/settings?view=add" : "/admin/commerce/settings"}
              variant="secondary"
            >
              {mode === "data" ? (
                <>
                  <Plus className="mr-1 inline size-3.5" />
                  Add shipping method
                </>
              ) : (
                "View shipping methods"
              )}
            </ButtonLink>
          }
          breadcrumbs={[
            { label: "Admin", href: "/admin" },
            { label: "Commerce", href: "/admin/commerce/products" },
            { label: "Shipping settings" },
          ]}
          description="Configure delivery zones, shipping fees, free-shipping thresholds, and estimated delivery windows."
          eyebrow="Commerce settings"
          title="Shipping methods"
        />
      </CommercePageHero>

      <ManagementModeTabs
        addLabel="Add shipping method"
        baseHref="/admin/commerce/settings"
        dataLabel="Shipping methods"
        mode={mode}
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <>
          <div className="metric-grid metric-grid-three commerce-management-metrics">
            <MetricCard
              helper="Available at checkout"
              icon="check"
              label="Active methods"
              tone="success"
              value={String(activeMethods)}
            />
            <MetricCard
              helper="Zero base fee"
              icon="cart"
              label="Free methods"
              tone="commerce"
              value={String(freeMethods)}
            />
            <MetricCard
              helper="Linked to orders"
              icon="reports"
              label="Methods in use"
              tone="neutral"
              value={String(usedMethods)}
            />
          </div>

          <SectionCard
            action={
              <ButtonLink href="/admin/commerce/settings?view=add" variant="quiet">
                Create shipping method
              </ButtonLink>
            }
            className="commerce-management-card"
            description="Open a method to edit price, delivery estimate, display order, bilingual copy, or availability."
            title="Shipping data"
          >
            <div className="mb-4 space-y-3">
              <CommerceFilterPills
                ariaLabel="Shipping method filters"
                items={[
                  {
                    key: "all",
                    label: "All",
                    href: filterHref({ status: "", fee: "" }),
                    active: !status && !fee,
                    count: methods.length,
                  },
                  {
                    key: "active",
                    label: "Active",
                    href: filterHref({ status: "ACTIVE" }),
                    active: status === "ACTIVE",
                    count: activeMethods,
                    dotColor: "emerald",
                  },
                  {
                    key: "inactive",
                    label: "Inactive",
                    href: filterHref({ status: "INACTIVE" }),
                    active: status === "INACTIVE",
                    dotColor: "slate",
                  },
                  {
                    key: "free",
                    label: "Free delivery",
                    href: filterHref({ fee: "FREE" }),
                    active: fee === "FREE",
                    count: freeMethods,
                    dotColor: "emerald",
                  },
                  {
                    key: "paid",
                    label: "Paid",
                    href: filterHref({ fee: "PAID" }),
                    active: fee === "PAID",
                  },
                ]}
              />

              <ManagementSearch
                action="/admin/commerce/settings"
                filterCount={2}
                hasActiveFilters={Boolean(status || fee)}
                placeholder="Search method name or code"
                query={q}
                resultLabel={`${methods.length} shown`}
              >
                <select
                  aria-label="Filter shipping methods by status"
                  className="management-filter-control"
                  defaultValue={status}
                  name="status"
                >
                  <option value="">All statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
                <select
                  aria-label="Filter shipping methods by fee"
                  className="management-filter-control"
                  defaultValue={fee}
                  name="fee"
                >
                  <option value="">All fees</option>
                  <option value="FREE">Free</option>
                  <option value="PAID">Paid</option>
                </select>
              </ManagementSearch>
            </div>

            {methods.length === 0 ? (
              <EmptyState
                action={
                  <ButtonLink href="/admin/commerce/settings?view=add">
                    Create shipping method
                  </ButtonLink>
                }
                description="No shipping method matches the current filters."
                icon="package"
                title="No shipping methods found"
              />
            ) : (
              <div className="managed-record-list commerce-managed-record-list space-y-2.5">
                {methods.map((method) => {
                  const isFree = Number(method.fee) <= 0;
                  return (
                    <details
                      className="managed-record commerce-management-record group overflow-hidden rounded-xl border border-border/85 bg-card transition hover:border-emerald-300/80 open:border-emerald-400 open:shadow-xs dark:open:border-emerald-700"
                      key={method.id}
                    >
                      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/30">
                        <div className="flex min-w-0 flex-wrap items-center gap-3">
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                            <Truck className="size-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <strong className="truncate text-[14.5px] font-semibold text-foreground">
                                {method.nameBn || method.name}
                              </strong>
                              <span
                                className={
                                  isFree
                                    ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                                    : "rounded-full bg-secondary px-2.5 py-0.5 font-mono text-[11px] font-bold text-foreground"
                                }
                              >
                                {isFree ? "Free" : formatMoney(method.fee.toString())}
                              </span>
                              <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10.5px] text-muted-foreground">
                                {method.code}
                              </span>
                            </div>
                            <small className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="size-3" />
                                {method.estimatedDaysBn || method.estimatedDays || "Delivery time not set"}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{method._count.orders} linked order(s)</span>
                              {method.freeAbove ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                                    Free above {formatMoney(method.freeAbove.toString())}
                                  </span>
                                </>
                              ) : null}
                            </small>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <StatusBadge tone={method.isActive ? "success" : "neutral"}>
                            {method.isActive ? "ACTIVE" : "INACTIVE"}
                          </StatusBadge>
                          <span className="managed-record-edit-label inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-[12px] font-semibold text-foreground transition group-open:border-emerald-300 group-open:bg-emerald-50 group-open:text-emerald-800 dark:group-open:bg-emerald-950/60 dark:group-open:text-emerald-200">
                            <Pencil className="size-3" />
                            Edit
                          </span>
                        </div>
                      </summary>

                      <form
                        action={`/api/admin/commerce/shipping/${method.id}`}
                        className="panel-form managed-record-form border-t border-border/70 bg-muted/15 p-4 sm:p-5"
                        method="post"
                      >
                        <div className="panel-form-grid">
                          <label>
                            Code
                            <input defaultValue={method.code} maxLength={50} name="code" required />
                          </label>
                          <label>
                            Display order
                            <input
                              defaultValue={method.displayOrder}
                              max={100000}
                              min={0}
                              name="displayOrder"
                              type="number"
                            />
                          </label>
                          <label>
                            Name (English)
                            <input defaultValue={method.name} maxLength={120} name="name" required />
                          </label>
                          <label>
                            নাম (বাংলা)
                            <input defaultValue={method.nameBn ?? ""} maxLength={120} name="nameBn" />
                          </label>
                          <label>
                            Fee
                            <input
                              defaultValue={method.fee.toString()}
                              min="0"
                              name="fee"
                              step="0.01"
                              type="number"
                              required
                            />
                          </label>
                          <label>
                            Free above
                            <input
                              defaultValue={method.freeAbove?.toString() ?? ""}
                              min="0"
                              name="freeAbove"
                              placeholder="Optional threshold"
                              step="0.01"
                              type="number"
                            />
                          </label>
                          <label>
                            Estimated time (English)
                            <input
                              defaultValue={method.estimatedDays ?? ""}
                              maxLength={100}
                              name="estimatedDays"
                              placeholder="2-3 business days"
                            />
                          </label>
                          <label>
                            আনুমানিক সময় (বাংলা)
                            <input
                              defaultValue={method.estimatedDaysBn ?? ""}
                              maxLength={100}
                              name="estimatedDaysBn"
                              placeholder="২–৩ কার্যদিবস"
                            />
                          </label>
                          <label className="form-span-2">
                            Description (English)
                            <textarea
                              defaultValue={method.description ?? ""}
                              maxLength={500}
                              name="description"
                              rows={3}
                            />
                          </label>
                          <label className="form-span-2">
                            বর্ণনা (বাংলা)
                            <textarea
                              defaultValue={method.descriptionBn ?? ""}
                              maxLength={500}
                              name="descriptionBn"
                              rows={3}
                            />
                          </label>
                        </div>
                        <div className="managed-record-form-footer mt-4 border-t border-border/70 pt-3">
                          <label className="form-checkbox">
                            <input
                              defaultChecked={method.isActive}
                              name="isActive"
                              type="checkbox"
                              value="true"
                            />
                            <span>Shipping method active</span>
                          </label>
                          <button
                            className="ui-button ui-button-primary"
                            style={{ backgroundColor: "#047857", color: "#ffffff" }}
                            type="submit"
                          >
                            Save shipping method
                          </button>
                        </div>
                      </form>
                    </details>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </>
      ) : (
        <SectionCard
          className="commerce-management-card commerce-create-card"
          description="Create a checkout delivery option. It remains editable later, and can be deactivated without breaking historical orders."
          title="Add shipping method"
        >
          <form action="/api/admin/commerce/shipping" className="panel-form space-y-4" method="post">
            <div className="panel-form-grid">
              <label>
                Code
                <input maxLength={50} name="code" placeholder="DHAKA_STANDARD" required />
              </label>
              <label>
                Display order
                <input defaultValue={0} max={100000} min={0} name="displayOrder" type="number" />
              </label>
              <label>
                Name (English)
                <input maxLength={120} name="name" placeholder="Inside Dhaka Standard" required />
              </label>
              <label>
                নাম (বাংলা)
                <input maxLength={120} name="nameBn" placeholder="ঢাকার ভেতরে স্ট্যান্ডার্ড" />
              </label>
              <label>
                Fee
                <input min="0" name="fee" placeholder="e.g., 60" step="0.01" type="number" required />
              </label>
              <label>
                Free above
                <input min="0" name="freeAbove" placeholder="Optional e.g., 2000" step="0.01" type="number" />
              </label>
              <label>
                Estimated time (English)
                <input maxLength={100} name="estimatedDays" placeholder="2-3 business days" />
              </label>
              <label>
                আনুমানিক সময় (বাংলা)
                <input maxLength={100} name="estimatedDaysBn" placeholder="২–৩ কার্যদিবস" />
              </label>
              <label className="form-span-2">
                Description (English)
                <textarea maxLength={500} name="description" rows={3} />
              </label>
              <label className="form-span-2">
                বর্ণনা (বাংলা)
                <textarea maxLength={500} name="descriptionBn" rows={3} />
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
                Create shipping method
              </button>
            </div>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
