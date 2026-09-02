import { BlogAdminTabs } from "@/components/blog/blog-admin-tabs";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireWebsitePermission } from "@/lib/cms/admin";
import { db } from "@/lib/db";

export default async function BlogTagsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const query = await searchParams;
  await requireWebsitePermission("website.cms.content.view", "/admin/website/blog/tags");

  const tags = await db.blogTag.findMany({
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
          { label: "Tags" },
        ]}
        description="Use lightweight tags for related topics without turning them into primary navigation categories."
        eyebrow="Blog taxonomy"
        title="Blog tags"
      />
      <BlogAdminTabs active="tags" />
      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}
      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}

      <SectionCard title="Add tag">
        <form action="/api/admin/website/blog/tags" className="rbac-form" method="post">
          <div className="rbac-form-grid">
            <label><span>Name</span><input maxLength={60} name="name" required /></label>
            <label><span>Slug</span><input maxLength={100} name="slug" placeholder="Leave blank to generate" /></label>
          </div>
          <div className="rbac-form-actions"><button className="ui-button ui-button-primary" type="submit">Add tag</button></div>
        </form>
      </SectionCard>

      <SectionCard title="Tags" description={`${tags.length} tag records`}>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Tag</th><th>Posts</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {tags.map((tag) => (
                <tr key={tag.id}>
                  <td><strong>{tag.name}</strong><span>/{tag.slug}</span></td>
                  <td>{tag._count.posts}</td>
                  <td><StatusBadge tone={tag.isActive ? "success" : "neutral"}>{tag.isActive ? "ACTIVE" : "INACTIVE"}</StatusBadge></td>
                  <td><ButtonLink href={`/admin/website/blog/tags/${tag.id}`} variant="secondary">Edit</ButtonLink></td>
                </tr>
              ))}
              {!tags.length ? <tr><td colSpan={4}>No blog tags yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
