import { notFound } from "next/navigation";
import { BlogAdminTabs } from "@/components/blog/blog-admin-tabs";
import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export default async function EditBlogTagPage({
  params,
  searchParams,
}: {
  params: Promise<{ tagId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [{ tagId }, query] = await Promise.all([params, searchParams]);
  await requirePermission("blog.taxonomy.tag.manage", `/admin/blog/tags/${tagId}`);

  const tag = await db.blogTag.findUnique({
    where: { id: tagId },
    include: { _count: { select: { posts: true } } },
  });
  if (!tag) notFound();

  return (
    <div className="admin-page management-mode-stack">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Blog", href: "/admin/blog" },
          { label: "Tags", href: "/admin/blog/tags" },
          { label: tag.name },
        ]}
        description={`${tag._count.posts} linked posts`}
        eyebrow="Blog tag"
        title={tag.name}
      />
      <BlogAdminTabs active="tags" canCreate={false} canManageTaxonomy />
      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}
      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}
      <SectionCard title="Tag details">
        <form action={`/api/admin/blog/tags/${tag.id}`} className="rbac-form" method="post">
          <div className="rbac-form-grid">
            <label><span>Name</span><input defaultValue={tag.name} maxLength={60} name="name" required /></label>
            <label><span>Slug</span><input defaultValue={tag.slug} maxLength={100} name="slug" required /></label>
          </div>
          <div className="cms-check-row"><label><input defaultChecked={tag.isActive} name="isActive" type="checkbox" /> Active tag</label></div>
          <div className="rbac-form-actions"><button className="ui-button ui-button-primary" type="submit">Save tag</button></div>
        </form>
      </SectionCard>
    </div>
  );
}
