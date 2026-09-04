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

  const [methods, activeMethods, freeMethods, usedMethods] = mode === "data"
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

  return (
    <div className="admin-page management-mode-stack commerce-management-page">
      <PageHeader
        eyebrow="Commerce settings"
        title="Shipping methods"
        actions={
          <ButtonLink href={mode === "data" ? "/admin/commerce/settings?view=add" : "/admin/commerce/settings"} variant="secondary">
            {mode === "data" ? "Add shipping method" : "View shipping methods"}
          </ButtonLink>
        }
      />
      <ManagementModeTabs addLabel="Add shipping method" baseHref="/admin/commerce/settings" dataLabel="Shipping methods" mode={mode} />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <>
          <div className="metric-grid metric-grid-three commerce-management-metrics">
            <MetricCard icon="check" label="Active methods" value={String(activeMethods)} helper="Available at checkout" tone="success" />
            <MetricCard icon="cart" label="Free methods" value={String(freeMethods)} helper="Zero base fee" tone="commerce" />
            <MetricCard icon="reports" label="Methods in use" value={String(usedMethods)} helper="Linked to orders" tone="neutral" />
          </div>

          <SectionCard
            action={<ButtonLink href="/admin/commerce/settings?view=add" variant="quiet">Create shipping method</ButtonLink>}
            className="commerce-management-card"
            description="Open a method to edit price, delivery estimate, display order, bilingual copy, or availability."
            title="Shipping data"
          >
            <ManagementSearch
              action="/admin/commerce/settings"
              filterCount={2}
              hasActiveFilters={Boolean(status || fee)}
              placeholder="Search method name or code"
              query={q}
              resultLabel={`${methods.length} shown`}
            >
              <select aria-label="Filter shipping methods by status" className="management-filter-control" defaultValue={status} name="status">
                <option value="">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
              <select aria-label="Filter shipping methods by fee" className="management-filter-control" defaultValue={fee} name="fee">
                <option value="">All fees</option>
                <option value="FREE">Free</option>
                <option value="PAID">Paid</option>
              </select>
            </ManagementSearch>

            <div className="managed-record-list commerce-managed-record-list">
              {methods.map((method) => (
                <details className="managed-record commerce-management-record" key={method.id}>
                  <summary>
                    <span>
                      <strong>{method.nameBn || method.name} · {formatMoney(method.fee.toString())}</strong>
                      <small>
                        {method.code} · {method.estimatedDaysBn || method.estimatedDays || "Delivery time not set"} · {method._count.orders} linked order(s)
                        {method.freeAbove ? ` · free above ${formatMoney(method.freeAbove.toString())}` : ""}
                      </small>
                    </span>
                    <StatusBadge tone={method.isActive ? "success" : "neutral"}>{method.isActive ? "ACTIVE" : "INACTIVE"}</StatusBadge>
                    <span className="managed-record-edit-label">Edit</span>
                  </summary>

                  <form action={`/api/admin/commerce/shipping/${method.id}`} className="panel-form managed-record-form" method="post">
                    <div className="panel-form-grid">
                      <label>Code<input defaultValue={method.code} maxLength={50} name="code" required /></label>
                      <label>Display order<input defaultValue={method.displayOrder} min={0} max={100000} name="displayOrder" type="number" /></label>
                      <label>Name (English)<input defaultValue={method.name} maxLength={120} name="name" required /></label>
                      <label>নাম (বাংলা)<input defaultValue={method.nameBn ?? ""} maxLength={120} name="nameBn" /></label>
                      <label>Fee<input defaultValue={method.fee.toString()} min="0" name="fee" step="0.01" type="number" required /></label>
                      <label>Free above<input defaultValue={method.freeAbove?.toString() ?? ""} min="0" name="freeAbove" step="0.01" type="number" /></label>
                      <label>Estimated time (English)<input defaultValue={method.estimatedDays ?? ""} maxLength={100} name="estimatedDays" /></label>
                      <label>আনুমানিক সময় (বাংলা)<input defaultValue={method.estimatedDaysBn ?? ""} maxLength={100} name="estimatedDaysBn" /></label>
                      <label className="form-span-2">Description (English)<textarea defaultValue={method.description ?? ""} maxLength={500} name="description" rows={3} /></label>
                      <label className="form-span-2">বর্ণনা (বাংলা)<textarea defaultValue={method.descriptionBn ?? ""} maxLength={500} name="descriptionBn" rows={3} /></label>
                    </div>
                    <div className="managed-record-form-footer">
                      <label className="form-checkbox"><input defaultChecked={method.isActive} name="isActive" type="checkbox" value="true" /><span>Shipping method active</span></label>
                      <button className="ui-button ui-button-primary" type="submit">Save shipping method</button>
                    </div>
                  </form>
                </details>
              ))}
              {!methods.length ? <p className="commerce-management-empty">No shipping method matches the current filters.</p> : null}
            </div>
          </SectionCard>
        </>
      ) : (
        <SectionCard
          className="commerce-management-card commerce-create-card"
          description="Create a checkout delivery option. It remains editable later, and can be deactivated without breaking historical orders."
          title="Add shipping method"
        >
          <form action="/api/admin/commerce/shipping" className="panel-form" method="post">
            <div className="panel-form-grid">
              <label>Code<input maxLength={50} name="code" placeholder="DHAKA_STANDARD" required /></label>
              <label>Display order<input defaultValue={0} min={0} max={100000} name="displayOrder" type="number" /></label>
              <label>Name (English)<input maxLength={120} name="name" required /></label>
              <label>নাম (বাংলা)<input maxLength={120} name="nameBn" /></label>
              <label>Fee<input min="0" name="fee" step="0.01" type="number" required /></label>
              <label>Free above<input min="0" name="freeAbove" step="0.01" type="number" /></label>
              <label>Estimated time (English)<input maxLength={100} name="estimatedDays" placeholder="2-3 business days" /></label>
              <label>আনুমানিক সময় (বাংলা)<input maxLength={100} name="estimatedDaysBn" placeholder="২–৩ কার্যদিবস" /></label>
              <label className="form-span-2">Description (English)<textarea maxLength={500} name="description" rows={3} /></label>
              <label className="form-span-2">বর্ণনা (বাংলা)<textarea maxLength={500} name="descriptionBn" rows={3} /></label>
            </div>
            <div className="managed-record-form-footer">
              <label className="form-checkbox"><input defaultChecked name="isActive" type="checkbox" value="true" /><span>Activate immediately</span></label>
              <button className="ui-button ui-button-primary" type="submit">Create shipping method</button>
            </div>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
