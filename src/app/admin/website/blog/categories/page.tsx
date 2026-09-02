import { BlogAdminTabs } from "@/components/blog/blog-admin-tabs";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireWebsitePermission } from "@/lib/cms/admin";
import { db } from "@/lib/db";

export default async function BlogCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const query = await searchParams;
  await requireWebsitePermission("website.cms.content.view", "/admin/website/blog/categories");

  const categories = await db.blogCategory.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: { _count: { select: { posts: true } } },
  });

  return (
    <div className="admin-page management-mode-stack">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Website", href: "/admin/website" },
          { label: "Blog", href: "/admin/website/blog" },
          { label: "Categories" },
        ]}
        description="Group articles into clear public topics. Inactive categories remain attached to existing posts but are hidden from public filters."
        eyebrow="Blog taxonomy"
        title="Blog categories"
      />

      <BlogAdminTabs active="categories" />

      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}
      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}

      <SectionCard title="Add category">
        <form action="/api/admin/website/blog/categories" className="rbac-form" method="post">
          <div className="rbac-form-grid">
            <label><span>Name</span><input maxLength={80} name="name" required /></label>
            <label><span>Slug</span><input maxLength={100} name="slug" placeholder="Leave blank to generate" /></label>
            <label className="rbac-form-span"><span>Description</span><textarea maxLength={240} name="description" rows={2} /></label>
          </div>
          <div className="rbac-form-actions"><button className="ui-button ui-button-primary" type="submit">Add category</button></div>
        </form>
      </SectionCard>

      <SectionCard title="Categories" description={`${categories.length} category records`}>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Category</th><th>Posts</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {categories.map((category) => (
                <tr key={category.id}>
                  <td><strong>{category.name}</strong><span>/{category.slug}{category.description ? ` · ${category.description}` : ""}</span></td>
                  <td>{category._count.posts}</td>
                  <td><StatusBadge tone={category.isActive ? "success" : "neutral"}>{category.isActive ? "ACTIVE" : "INACTIVE"}</StatusBadge></td>
                  <td><ButtonLink href={`/admin/website/blog/categories/${category.id}`} variant="secondary">Edit</ButtonLink></td>
                </tr>
              ))}
              {!categories.length ? <tr><td colSpan={4}>No blog categories yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
