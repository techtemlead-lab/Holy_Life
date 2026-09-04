import {
  ManagementModeTabs,
  ManagementSearch,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; q?: string; status?: string }>;
}) {
  await requirePermission("commerce.catalog.category.manage", "/admin/commerce/products/categories");
  const query = await searchParams;
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = ["ACTIVE", "INACTIVE"].includes(query.status ?? "") ? query.status ?? "" : "";
  const rawCategories = await db.productCategory.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { nameBn: { contains: q, mode: "insensitive" } },
            { slug: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    include: { _count: { select: { products: true } } },
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    take: 200,
  });

  const categories = rawCategories.filter((item) => !status || (status === "ACTIVE" ? item.isActive : !item.isActive));

  return (
    <div className="admin-page">
      <PageHeader
        description={`${categories.length} matching categor${categories.length === 1 ? "y" : "ies"}`}
        eyebrow="Catalog data"
        title="Categories"
      />
      <ManagementModeTabs
        addHref="/admin/commerce/products/categories/create"
        addLabel="Add category"
        baseHref="/admin/commerce/products/categories"
        dataLabel="Categories"
        mode="data"
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <SectionCard title="Category data">
        <ManagementSearch action="/admin/commerce/products/categories" filterCount={1} hasActiveFilters={Boolean(status)} placeholder="Search category name or slug" query={q} resultLabel={`${categories.length} shown`}>
          <select aria-label="Filter categories by status" className="management-filter-control" defaultValue={status} name="status"><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select>
        </ManagementSearch>

        <div className="settings-list">
          {categories.map((item) => (
            <details className="managed-record" key={item.id}>
              <summary>
                <span>
                  <strong>{item.name}{item.nameBn ? ` / ${item.nameBn}` : ""}</strong>
                  <small>{item.slug} · {item._count.products} product(s)</small>
                </span>
                <StatusBadge tone={item.isActive ? "success" : "neutral"}>
                  {item.isActive ? "Active" : "Inactive"}
                </StatusBadge>
              </summary>
              <form action={`/api/admin/commerce/categories/${item.id}`} className="panel-form compact-top" encType="multipart/form-data" method="post">
                <div className="form-grid two">
                  <label>Name (English)<input defaultValue={item.name} maxLength={100} name="name" required /></label>
                  <label>নাম (বাংলা)<input defaultValue={item.nameBn ?? ""} maxLength={100} name="nameBn" /></label>
                  <label>Slug<input defaultValue={item.slug} maxLength={100} name="slug" required /></label>
                  <label>Display order<input defaultValue={item.displayOrder} min="0" name="displayOrder" type="number" /></label>
                  <label>Status<select defaultValue={item.isActive ? "true" : "false"} name="isActive"><option value="true">Active</option><option value="false">Inactive</option></select></label>
                  <label className="span-2">Replacement image URL<input maxLength={2000} name="imageUrl" placeholder="https://..." type="text" /></label><label className="span-2">Upload replacement photo<input accept="image/jpeg,image/png,image/webp" name="imageFile" type="file" /><small>Leave both blank to keep the current image.</small></label>{item.imageUrl ? <label className="form-check span-2"><input name="removeImage" type="checkbox" /><span><strong>Remove current image</strong><small>{item.imageUrl}</small></span></label> : null}
                  <label className="span-2">Description (English)<textarea defaultValue={item.description ?? ""} maxLength={500} name="description" rows={2} /></label>
                  <label className="span-2">বিবরণ (বাংলা)<textarea defaultValue={item.descriptionBn ?? ""} maxLength={500} name="descriptionBn" rows={2} /></label>
                </div>
                <button className="ui-button ui-button-secondary" type="submit">Save category</button>
              </form>
            </details>
          ))}
          {!categories.length ? <p>No category matches this search.</p> : null}
        </div>
      </SectionCard>
    </div>
  );
}
