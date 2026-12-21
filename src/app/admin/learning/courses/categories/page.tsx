import {
  ManagementModeTabs,
  ManagementSearch,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { localizedText } from "@/lib/i18n/content";
import { getLocale } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; q?: string; view?: string; status?: string }>;
}) {
  await requirePermission("learning.courses.course.edit", "/admin/learning/courses/categories");
  const locale = await getLocale();
  const isBn = locale === "bn";
  const query = await searchParams;
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = ["ACTIVE", "INACTIVE"].includes(query.status ?? "") ? query.status ?? "" : "";

  const rawCategories =
    mode === "data"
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
    <div className="admin-page management-mode-stack space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
          { label: isBn ? "কোর্সসমূহ" : "Courses", href: "/admin/learning/courses" },
          { label: isBn ? "ক্যাটাগরি" : "Categories" },
        ]}
        eyebrow={isBn ? "লার্নিং ক্যাটালগ" : "Learning catalog"}
        title={isBn ? "কোর্স ক্যাটাগরি" : "Course categories"}
        description={
          isBn
            ? "প্রশিক্ষক ও কারিকুলাম থেকে আলাদাভাবে কোর্সের ক্যাটাগরি পরিচালনা করুন।"
            : "Keep course taxonomy separate from instructors and curriculum content."
        }
      />
      <ManagementModeTabs
        addLabel={isBn ? "ক্যাটাগরি যোগ করুন" : "Add category"}
        baseHref="/admin/learning/courses/categories"
        dataLabel={isBn ? "ক্যাটাগরি" : "Categories"}
        mode={mode}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <SectionCard
          title={isBn ? "ক্যাটাগরি তালিকা" : "Category data"}
          description={
            isBn
              ? `${categories.length} টি ক্যাটাগরি রেকর্ড`
              : `${categories.length} category record${categories.length === 1 ? "" : "s"}`
          }
        >
          <ManagementSearch
            action="/admin/learning/courses/categories"
            filterCount={1}
            hasActiveFilters={Boolean(status)}
            placeholder={isBn ? "ক্যাটাগরির নাম বা স্লাগ খুঁজুন" : "Search category name or slug"}
            query={q}
            resultLabel={isBn ? `${categories.length} টি দেখানো হচ্ছে` : `${categories.length} shown`}
          >
            <select
              aria-label={isBn ? "স্ট্যাটাস দিয়ে ফিল্টার" : "Filter categories by status"}
              className="management-filter-control"
              defaultValue={status}
              name="status"
            >
              <option value="">{isBn ? "সব স্ট্যাটাস" : "All statuses"}</option>
              <option value="ACTIVE">{isBn ? "সক্রিয়" : "Active"}</option>
              <option value="INACTIVE">{isBn ? "নিষ্ক্রিয়" : "Inactive"}</option>
            </select>
          </ManagementSearch>
          <div className="managed-record-list mt-3 space-y-2">
            {categories.map((item) => {
              const displayName = localizedText(locale, item.name, item.nameBn);
              return (
                <details className="managed-record rounded-xl border border-border bg-card" key={item.id}>
                  <summary className="px-4 py-3">
                    <span>
                      <strong>{displayName}</strong>
                      <small>
                        /{item.slug} ·{" "}
                        {isBn
                          ? `${item._count.courses} টি কোর্স`
                          : `${item._count.courses} course${item._count.courses === 1 ? "" : "s"}`}
                      </small>
                    </span>
                    <StatusBadge tone={item.isActive ? "success" : "neutral"}>
                      {item.isActive
                        ? isBn ? "সক্রিয়" : "ACTIVE"
                        : isBn ? "নিষ্ক্রিয়" : "INACTIVE"}
                    </StatusBadge>
                  </summary>
                  <form
                    action={`/api/admin/learning/categories/${item.id}`}
                    className="panel-form managed-record-form space-y-4 border-t border-border p-4"
                    key={`cat-edit-${locale}-${item.id}`}
                    method="post"
                  >
                    <div className="panel-form-grid">
                      {isBn ? (
                        <label>
                          নাম
                          <input defaultValue={item.nameBn ?? ""} maxLength={100} name="nameBn" required />
                        </label>
                      ) : (
                        <label>
                          Name
                          <input defaultValue={item.name} maxLength={100} name="name" required />
                        </label>
                      )}
                      <label>
                        {isBn ? "স্লাগ" : "Slug"}
                        <input defaultValue={item.slug} maxLength={120} name="slug" required />
                      </label>
                      <label>
                        {isBn ? "প্রদর্শন ক্রম" : "Display order"}
                        <input defaultValue={item.displayOrder} max={100000} min={0} name="displayOrder" type="number" />
                      </label>
                      {isBn ? (
                        <label className="form-span-2">
                          বর্ণনা
                          <textarea defaultValue={item.descriptionBn ?? ""} maxLength={500} name="descriptionBn" rows={3} />
                        </label>
                      ) : (
                        <label className="form-span-2">
                          Description
                          <textarea defaultValue={item.description ?? ""} maxLength={500} name="description" rows={3} />
                        </label>
                      )}
                    </div>
                    <label className="form-checkbox">
                      <input defaultChecked={item.isActive} name="isActive" type="checkbox" value="true" />
                      <span>{isBn ? "সক্রিয় রাখুন" : "Active"}</span>
                    </label>
                    <button className="ui-button ui-button-secondary" type="submit">
                      {isBn ? "ক্যাটাগরি আপডেট করুন" : "Update category"}
                    </button>
                  </form>
                </details>
              );
            })}
            {!categories.length ? (
              <p className="text-xs text-muted-foreground">
                {isBn ? "এই অনুসন্ধানে কোনো ক্যাটাগরি পাওয়া যায়নি।" : "No category matches this search."}
              </p>
            ) : null}
          </div>
        </SectionCard>
      ) : (
        <SectionCard
          title={isBn ? "নতুন ক্যাটাগরি যোগ করুন" : "Add category"}
          description={
            isBn ? "কোর্সের জন্য একটি পুনর্ব্যবহারযোগ্য ক্যাটাগরি তৈরি করুন।" : "Create one reusable course category."
          }
        >
          <form
            action="/api/admin/learning/categories"
            className="panel-form space-y-4"
            key={`cat-create-${locale}`}
            method="post"
          >
            <div className="panel-form-grid">
              {isBn ? (
                <label>
                  নাম *
                  <input maxLength={100} name="nameBn" required />
                </label>
              ) : (
                <label>
                  Name *
                  <input maxLength={100} name="name" required />
                </label>
              )}
              <label>
                {isBn ? "স্লাগ" : "Slug"}
                <input maxLength={120} name="slug" placeholder="healthy-living" />
              </label>
              <label>
                {isBn ? "প্রদর্শন ক্রম" : "Display order"}
                <input defaultValue={0} max={100000} min={0} name="displayOrder" type="number" />
              </label>
              {isBn ? (
                <label className="form-span-2">
                  বর্ণনা
                  <textarea maxLength={500} name="descriptionBn" rows={3} />
                </label>
              ) : (
                <label className="form-span-2">
                  Description
                  <textarea maxLength={500} name="description" rows={3} />
                </label>
              )}
            </div>
            <label className="form-checkbox">
              <input defaultChecked name="isActive" type="checkbox" value="true" />
              <span>{isBn ? "সক্রিয় রাখুন" : "Keep active"}</span>
            </label>
            <button
              className="inline-flex h-10 items-center justify-center rounded-xl border px-5 text-sm font-semibold shadow-xs hover:opacity-95"
              style={TEAL_BUTTON_STYLE}
              type="submit"
            >
              {isBn ? "ক্যাটাগরি তৈরি করুন" : "Create category"}
            </button>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
