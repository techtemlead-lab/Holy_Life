import { BlogAdminTabs } from "@/components/blog/blog-admin-tabs";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export default async function BlogTagsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const query = await searchParams;
  await requirePermission("blog.taxonomy.tag.manage", "/admin/blog/tags");

  const tags = await db.blogTag.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: { _count: { select: { posts: true } } },
  });

  return (
    <div className="admin-page management-mode-stack">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Blog", href: "/admin/blog" },
          { label: "Tags" },
        ]}
        description="Use lightweight tags for related topics without turning them into primary navigation categories."
        eyebrow="Blog taxonomy"
        title="Blog tags"
      />
      <BlogAdminTabs active="tags" canCreate={false} canManageTaxonomy />
      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}
      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}

      <SectionCard title="Add tag">
        <form action="/api/admin/blog/tags" className="rbac-form" method="post">
          <div className="rbac-form-grid">
            <label><span>Name</span><input maxLength={60} name="name" required /></label>
            <label><span>Slug</span><input maxLength={100} name="slug" placeholder="Leave blank to generate" /></label>
          </div>
          <div className="rbac-form-actions"><button className="ui-button ui-button-primary" type="submit">Add tag</button></div>
        </form>
      </SectionCard>

      <SectionCard title="Tags" description={`${tags.length} tag records`}>
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Tag</TableHead><TableHead>Posts</TableHead><TableHead>Status</TableHead><TableHead>Action</TableHead></TableRow></TableHeader>
            <TableBody>
              {tags.map((tag) => (
                <TableRow key={tag.id}>
                  <TableCell><strong>{tag.name}</strong><span>/{tag.slug}</span></TableCell>
                  <TableCell>{tag._count.posts}</TableCell>
                  <TableCell><StatusBadge tone={tag.isActive ? "success" : "neutral"}>{tag.isActive ? "ACTIVE" : "INACTIVE"}</StatusBadge></TableCell>
                  <TableCell><ButtonLink href={`/admin/blog/tags/${tag.id}`} variant="secondary">Edit</ButtonLink></TableCell>
                </TableRow>
              ))}
              {!tags.length ? <TableRow className="hover:bg-transparent"><TableCell colSpan={4}>No blog tags yet.</TableCell></TableRow> : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
