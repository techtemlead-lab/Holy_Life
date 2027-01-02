import Link from "next/link";
import { ArrowRight, FolderTree, Pencil, Plus } from "lucide-react";
import { CommerceFilterPills, CommercePageHero } from "@/components/commerce/commerce-ui";
import {
  EmptyState,
  ManagementModeTabs,
  ManagementSearch,
  MetricCard,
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

  const [rawCategories, totalCount, activeCount, categorizedProductCount] = await Promise.all([
    db.productCategory.findMany({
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
    }),
    db.productCategory.count(),
    db.productCategory.count({ where: { isActive: true } }),
    db.product.count({ where: { status: { not: "ARCHIVED" } } }),
  ]);

  const categories = rawCategories.filter(
    (item) => !status || (status === "ACTIVE" ? item.isActive : !item.isActive),
  );
  const inactiveCount = Math.max(0, totalCount - activeCount);

  const filterHref = (nextStatus: string) => {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    if (nextStatus) qs.set("status", nextStatus);
    return qs.toString()
      ? `/admin/commerce/products/categories?${qs.toString()}`
      : "/admin/commerce/products/categories";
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
                href="/admin/commerce/products/categories/create"
                style={{ color: "#ffffff" }}
              >
                <Plus className="size-3.5" />
                Add category
              </Link>
            </div>
          }
          breadcrumbs={[
            { label: "Admin", href: "/admin" },
            { label: "Products", href: "/admin/commerce/products" },
            { label: "Categories" },
          ]}
          description="Organize your storefront taxonomy with display ordering, thumbnails, and bilingual labels."
          eyebrow="Catalog data"
          title="Categories"
        />
      </CommercePageHero>

      <div className="metric-grid metric-grid-three">
        <MetricCard
          helper="All product groups"
          icon="package"
          label="Total categories"
          tone="commerce"
          value={String(totalCount)}
        />
        <MetricCard
          helper="Visible in storefront"
          icon="check"
          label="Active"
          tone="success"
          value={String(activeCount)}
        />
        <MetricCard
          helper="Across catalog"
          icon="shop"
          label="Products categorized"
          tone="neutral"
          value={String(categorizedProductCount)}
        />
      </div>

      <ManagementModeTabs
        addHref="/admin/commerce/products/categories/create"
        addLabel="Add category"
        baseHref="/admin/commerce/products/categories"
        dataLabel="Categories"
        mode="data"
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <SectionCard
        description={`${categories.length} matching categor${categories.length === 1 ? "y" : "ies"}`}
        title="Category data"
      >
        <div className="mb-4 space-y-3">
          <CommerceFilterPills
            ariaLabel="Category status filters"
            items={[
              { key: "all", label: "All", href: filterHref(""), active: !status, count: totalCount },
              {
                key: "active",
                label: "Active",
                href: filterHref("ACTIVE"),
                active: status === "ACTIVE",
                count: activeCount,
                dotColor: "emerald",
              },
              {
                key: "inactive",
                label: "Inactive",
                href: filterHref("INACTIVE"),
                active: status === "INACTIVE",
                count: inactiveCount,
                dotColor: "slate",
              },
            ]}
          />

          <ManagementSearch
            action="/admin/commerce/products/categories"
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
        </div>

        {categories.length === 0 ? (
          <EmptyState
            description="No category matches the current search or filter."
            icon="package"
            title="No categories found"
          />
        ) : (
          <div className="space-y-2.5">
            {categories.map((item) => (
              <details
                className="group overflow-hidden rounded-xl border border-border/85 bg-card transition hover:border-emerald-300/80 open:border-emerald-400 open:shadow-xs dark:open:border-emerald-700"
                key={item.id}
              >
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/30">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/80 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          alt={item.name}
                          className="h-full w-full object-cover"
                          src={item.imageUrl}
                        />
                      ) : (
                        <FolderTree className="size-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="truncate text-[14.5px] font-semibold text-foreground">
                          {item.name}
                          {item.nameBn ? ` / ${item.nameBn}` : ""}
                        </strong>
                        <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10.5px] text-muted-foreground">
                          #{item.displayOrder}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
                        <code className="font-mono text-[11.5px]">/{item.slug}</code>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-foreground/80">
                          {item._count.products} product{item._count.products === 1 ? "" : "s"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge tone={item.isActive ? "success" : "neutral"}>
                      {item.isActive ? "Active" : "Inactive"}
                    </StatusBadge>
                    <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-[12px] font-semibold text-foreground transition group-open:border-emerald-300 group-open:bg-emerald-50 group-open:text-emerald-800 dark:group-open:bg-emerald-950/60 dark:group-open:text-emerald-200">
                      <Pencil className="size-3" />
                      Edit
                    </span>
                  </div>
                </summary>

                <div className="space-y-4 border-t border-border/70 bg-muted/15 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-card px-3.5 py-2 text-xs">
                    <span className="text-muted-foreground">
                      Category slug:{" "}
                      <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-foreground">
                        {item.slug}
                      </code>
                    </span>
                    <Link
                      className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                      href={`/admin/commerce/products?categoryId=${item.id}`}
                    >
                      <span>View {item._count.products} product(s)</span>
                      <ArrowRight className="size-3" />
                    </Link>
                  </div>

                  <form
                    action={`/api/admin/commerce/categories/${item.id}`}
                    className="panel-form space-y-4"
                    encType="multipart/form-data"
                    method="post"
                  >
                    <div className="form-grid two">
                      <label>
                        Name (English)
                        <input defaultValue={item.name} maxLength={100} name="name" required />
                      </label>
                      <label>
                        নাম (বাংলা)
                        <input defaultValue={item.nameBn ?? ""} maxLength={100} name="nameBn" />
                      </label>
                      <label>
                        Slug
                        <input defaultValue={item.slug} maxLength={100} name="slug" required />
                      </label>
                      <label>
                        Display order
                        <input
                          defaultValue={item.displayOrder}
                          min="0"
                          name="displayOrder"
                          type="number"
                        />
                      </label>
                      <label>
                        Status
                        <select defaultValue={item.isActive ? "true" : "false"} name="isActive">
                          <option value="true">Active</option>
                          <option value="false">Inactive</option>
                        </select>
                      </label>
                      <label className="span-2">
                        Replacement image URL
                        <input
                          maxLength={2000}
                          name="imageUrl"
                          placeholder="https://..."
                          type="text"
                        />
                      </label>
                      <label className="span-2">
                        Upload replacement photo
                        <input accept="image/jpeg,image/png,image/webp" name="imageFile" type="file" />
                        <small>Leave both blank to keep the current image.</small>
                      </label>
                      {item.imageUrl ? (
                        <label className="form-check span-2">
                          <input name="removeImage" type="checkbox" />
                          <span>
                            <strong>Remove current image</strong>
                            <small>{item.imageUrl}</small>
                          </span>
                        </label>
                      ) : null}
                      <label className="span-2">
                        Description (English)
                        <textarea
                          defaultValue={item.description ?? ""}
                          maxLength={500}
                          name="description"
                          rows={2}
                        />
                      </label>
                      <label className="span-2">
                        বিবরণ (বাংলা)
                        <textarea
                          defaultValue={item.descriptionBn ?? ""}
                          maxLength={500}
                          name="descriptionBn"
                          rows={2}
                        />
                      </label>
                    </div>
                    <div className="flex justify-end border-t border-border/70 pt-3">
                      <button
                        className="inline-flex h-9 items-center justify-center rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white! shadow-xs transition hover:bg-emerald-800"
                        style={{ color: "#ffffff" }}
                        type="submit"
                      >
                        Save category
                      </button>
                    </div>
                  </form>
                </div>
              </details>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
