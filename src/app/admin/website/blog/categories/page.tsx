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

export default async function BlogCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const query = await searchParams;
  await requirePermission("blog.taxonomy.category.manage", "/admin/blog/categories");

  const categories = await db.blogCategory.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: { _count: { select: { posts: true } } },
  });

  return (
    <div className="admin-page management-mode-stack">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Blog", href: "/admin/blog" },
          { label: "Categories" },
        ]}
        description="Group articles into clear public topics. Inactive categories remain attached to existing posts but are hidden from public filters."
        eyebrow="Blog taxonomy"
        title="Blog categories"
      />

      <BlogAdminTabs active="categories" canCreate={false} canManageTaxonomy />

      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}
      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}

      <SectionCard title="Add category">
        <form action="/api/admin/blog/categories" className="rbac-form" method="post">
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
          <Table className="data-table">
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Category</TableHead><TableHead>Posts</TableHead><TableHead>Status</TableHead><TableHead>Action</TableHead></TableRow></TableHeader>
            <TableBody>
              {categories.map((category) => (
                <TableRow key={category.id}>
                  <TableCell><strong>{category.name}</strong><span>/{category.slug}{category.description ? ` · ${category.description}` : ""}</span></TableCell>
                  <TableCell>{category._count.posts}</TableCell>
                  <TableCell><StatusBadge tone={category.isActive ? "success" : "neutral"}>{category.isActive ? "ACTIVE" : "INACTIVE"}</StatusBadge></TableCell>
                  <TableCell><ButtonLink href={`/admin/blog/categories/${category.id}`} variant="secondary">Edit</ButtonLink></TableCell>
                </TableRow>
              ))}
              {!categories.length ? <TableRow className="hover:bg-transparent"><TableCell colSpan={4}>No blog categories yet.</TableCell></TableRow> : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
