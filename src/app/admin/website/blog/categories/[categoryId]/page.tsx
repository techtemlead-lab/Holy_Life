import { notFound } from "next/navigation";
import { BlogAdminTabs } from "@/components/blog/blog-admin-tabs";
import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requireWebsitePermission } from "@/lib/cms/admin";
import { db } from "@/lib/db";

export default async function EditBlogCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ categoryId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [{ categoryId }, query] = await Promise.all([params, searchParams]);
  await requireWebsitePermission("website.cms.content.view", `/admin/website/blog/categories/${categoryId}`);

  const category = await db.blogCategory.findUnique({
    where: { id: categoryId },
    include: { _count: { select: { posts: true } } },
  });
  if (!category) notFound();

  return (
    <div className="admin-page management-mode-stack">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Website", href: "/admin/website" },
          { label: "Blog", href: "/admin/website/blog" },
          { label: "Categories", href: "/admin/website/blog/categories" },
          { label: category.name },
        ]}
        description={`${category._count.posts} linked posts`}
        eyebrow="Blog category"
        title={category.name}
      />
      <BlogAdminTabs active="categories" />
      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}
      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}
      <SectionCard title="Category details">
        <form action={`/api/admin/website/blog/categories/${category.id}`} className="rbac-form" method="post">
          <div className="rbac-form-grid">
            <label><span>Name</span><input defaultValue={category.name} maxLength={80} name="name" required /></label>
            <label><span>Slug</span><input defaultValue={category.slug} maxLength={100} name="slug" required /></label>
            <label className="rbac-form-span"><span>Description</span><textarea defaultValue={category.description ?? ""} maxLength={240} name="description" rows={3} /></label>
          </div>
          <div className="cms-check-row"><label><input defaultChecked={category.isActive} name="isActive" type="checkbox" /> Active category</label></div>
          <div className="rbac-form-actions"><button className="ui-button ui-button-primary" type="submit">Save category</button></div>
        </form>
      </SectionCard>
    </div>
  );
}
