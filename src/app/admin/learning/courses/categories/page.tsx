import { ManagementModeTabs, ManagementSearch, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; q?: string; view?: string; status?: string }>;
}) {
  await requirePermission("learning.courses.course.edit", "/admin/learning/courses/categories");
  const query = await searchParams;
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = ["ACTIVE", "INACTIVE"].includes(query.status ?? "") ? query.status ?? "" : "";

  const rawCategories = mode === "data"
    ? await db.courseCategory.findMany({
        where: q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { nameBn: { contains: q, mode: "insensitive" } },
                { slug: { contains: q, mode: "insensitive" } },
              ],
            }
          : undefined,
        include: { _count: { select: { courses: true } } },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        take: 200,
      })
    : [];

  const categories = rawCategories.filter(
    (item) => !status || (status === "ACTIVE" ? item.isActive : !item.isActive),
  );

  return (
    <div className="admin-page management-mode-stack">
      <PageHeader
        eyebrow="Learning catalog"
        title="Course categories"
        description="Keep course taxonomy separate from instructors and curriculum content."
      />
      <ManagementModeTabs
        addLabel="Add category"
        baseHref="/admin/learning/courses/categories"
        dataLabel="Categories"
        mode={mode}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <SectionCard title="Category data" description={`${categories.length} category record${categories.length === 1 ? "" : "s"}`}>
          <ManagementSearch
            action="/admin/learning/courses/categories"
            filterCount={1}
            hasActiveFilters={Boolean(status)}
            placeholder="Search category name or slug"
            query={q}
            resultLabel={`${categories.length} shown`}
          >
            <select
              aria-label="Filter categories by status"
              className="management-filter-control"
              defaultValue={status}
              name="status"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </ManagementSearch>
          <div className="managed-record-list">
            {categories.map((item) => (
              <details className="managed-record" key={item.id}>
                <summary>
                  <span>
                    <strong>{item.nameBn || item.name}</strong>
                    <small>{item.name} · {item._count.courses} course</small>
                  </span>
                  <StatusBadge tone={item.isActive ? "success" : "neutral"}>
                    {item.isActive ? "ACTIVE" : "INACTIVE"}
                  </StatusBadge>
                </summary>
                <form action={`/api/admin/learning/categories/${item.id}`} className="panel-form managed-record-form" method="post">
                  <div className="panel-form-grid">
                    <label>নাম (English)<input defaultValue={item.name} maxLength={100} name="name" required /></label>
                    <label>নাম (বাংলা)<input defaultValue={item.nameBn ?? ""} maxLength={100} name="nameBn" /></label>
                    <label>Slug<input defaultValue={item.slug} maxLength={120} name="slug" required /></label>
                    <label>Display order<input defaultValue={item.displayOrder} min={0} max={100000} name="displayOrder" type="number" /></label>
                    <label className="form-span-2">Description (English)<textarea defaultValue={item.description ?? ""} maxLength={500} name="description" rows={3} /></label>
                    <label className="form-span-2">বর্ণনা (বাংলা)<textarea defaultValue={item.descriptionBn ?? ""} maxLength={500} name="descriptionBn" rows={3} /></label>
                  </div>
                  <label className="form-checkbox">
                    <input defaultChecked={item.isActive} name="isActive" type="checkbox" value="true" />
                    <span>Active</span>
                  </label>
                  <button className="ui-button ui-button-secondary" type="submit">Update category</button>
                </form>
              </details>
            ))}
            {!categories.length ? <p>No category matches this search.</p> : null}
          </div>
        </SectionCard>
      ) : (
        <SectionCard title="Add category" description="Create one reusable course category.">
          <form action="/api/admin/learning/categories" className="panel-form" method="post">
            <div className="panel-form-grid">
              <label>নাম (English)<input maxLength={100} name="name" required /></label>
              <label>নাম (বাংলা)<input maxLength={100} name="nameBn" /></label>
              <label>Slug<input maxLength={120} name="slug" placeholder="healthy-living" /></label>
              <label>Display order<input defaultValue={0} min={0} max={100000} name="displayOrder" type="number" /></label>
              <label className="form-span-2">Description (English)<textarea maxLength={500} name="description" rows={3} /></label>
              <label className="form-span-2">বর্ণনা (বাংলা)<textarea maxLength={500} name="descriptionBn" rows={3} /></label>
            </div>
            <label className="form-checkbox">
              <input defaultChecked name="isActive" type="checkbox" value="true" />
              <span>Keep active</span>
            </label>
            <button className="ui-button ui-button-primary" type="submit">Create category</button>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
