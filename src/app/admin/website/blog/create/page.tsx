import { BlogAdminTabs } from "@/components/blog/blog-admin-tabs";
import { BlogEditor } from "@/components/blog/blog-editor";
import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";

export default async function CreateBlogPostPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const query = await searchParams;
  const session = await requirePermission("blog.content.article.create", "/admin/blog/create");
  const canManageTaxonomy =
    hasPermission(session.user, "blog.taxonomy.category.manage") ||
    hasPermission(session.user, "blog.taxonomy.tag.manage");
  const canBrowseWebsiteMedia = hasPermission(session.user, "website.cms.content.view");

  const [categories, tags, media] = await Promise.all([
    db.blogCategory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    db.blogTag.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    canBrowseWebsiteMedia
      ? db.websiteMedia.findMany({
          where: { isArchived: false, mimeType: { startsWith: "image/" } },
          orderBy: { createdAt: "desc" },
          take: 100,
          select: { id: true, name: true, url: true, altText: true },
        })
      : Promise.resolve([]),
  ]);

  return (
    <div className="admin-page management-mode-stack blog-editor-page doctor-workspace-page">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Blog", href: "/admin/blog" },
          { label: "Add post" },
        ]}
        description="Create a draft first. Preview, publish, or schedule it from the editor after saving."
        eyebrow="New article"
        title="Create blog post"
      />

      <BlogAdminTabs active="create" canCreate canManageTaxonomy={canManageTaxonomy} />

      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}

      <form action="/api/admin/blog" className="blog-post-form" encType="multipart/form-data" method="post">
        <SectionCard className="blog-editor-section blog-editor-details-card" title="Article details" description="Keep the title, summary, cover image, and taxonomy clear and concise.">
          <div className="rbac-form-grid blog-editor-details-grid">
            <label className="blog-field-title">
              <span>Title</span>
              <input maxLength={140} name="title" required />
            </label>

            <label className="blog-field-slug">
              <span>URL slug</span>
              <input maxLength={100} name="slug" placeholder="Leave blank to generate from title" />
            </label>

            <label className="blog-field-author">
              <span>Author</span>
              <input defaultValue={session.user.name} maxLength={100} name="authorName" readOnly required />
            </label>

            <label className="blog-field-category">
              <span>Category</span>
              <select defaultValue="" name="categoryId">
                <option value="">Uncategorized</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </label>

            <label className="rbac-form-span blog-field-excerpt">
              <span>Short excerpt</span>
              <textarea maxLength={320} name="excerpt" placeholder="Optional. If blank, a summary is generated from the article body." rows={3} />
            </label>

            <label className="blog-field-cover-url">
              <span>Cover image URL</span>
              <input list="blog-media-urls" maxLength={2000} name="coverImageUrl" placeholder="https://..." type="text" />
            </label>

            <label className="blog-field-cover-upload">
              <span>Upload cover photo</span>
              <input accept="image/jpeg,image/png,image/webp" name="coverImageFile" type="file" />
              <small>JPG, PNG or WEBP · Max 5 MB · Use URL or upload, not both.</small>
            </label>

            <label className="blog-field-cover-alt">
              <span>Cover image alt text</span>
              <input maxLength={180} name="coverImageAlt" placeholder="Describe the image for accessibility" />
            </label>
          </div>

          {media.length ? (
            <datalist id="blog-media-urls">
              {media.map((item) => (
                <option key={item.id} label={`${item.name} — ${item.altText}`} value={item.url} />
              ))}
            </datalist>
          ) : null}

          <div className="cms-check-row">
            <label><input name="isFeatured" type="checkbox" /> Feature this article</label>
          </div>

          <fieldset className="blog-tag-fieldset">
            <legend>Tags</legend>
            {tags.length ? (
              <div className="blog-tag-selector">
                {tags.map((tag) => (
                  <label key={tag.id}>
                    <input name="tagIds" type="checkbox" value={tag.id} />
                    <span>{tag.name}</span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="muted-copy">No active tags yet. You can add tags from the Tags tab.</p>
            )}
          </fieldset>
        </SectionCard>

        <SectionCard className="blog-editor-section blog-editor-content-card" title="Article content" description="Use the formatting toolbar or type safe Markdown directly. Raw HTML is not rendered.">
          <BlogEditor />
        </SectionCard>

        <SectionCard className="blog-editor-section blog-editor-seo-card" title="SEO" description="Optional fields fall back to the article title, excerpt, and public URL.">
          <div className="rbac-form-grid blog-editor-seo-grid">
            <label>
              <span>SEO title</span>
              <input maxLength={70} name="seoTitle" />
            </label>
            <label>
              <span>Canonical path</span>
              <input maxLength={180} name="canonicalPath" placeholder="/blog/article-slug" />
            </label>
            <label className="rbac-form-span">
              <span>SEO description</span>
              <textarea maxLength={170} name="seoDescription" rows={3} />
            </label>
          </div>
        </SectionCard>

        <div className="rbac-form-actions blog-post-form-actions">
          <button className="ui-button ui-button-primary" type="submit">Create draft post</button>
        </div>
      </form>
    </div>
  );
}
