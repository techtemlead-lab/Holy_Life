import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogAdminTabs } from "@/components/blog/blog-admin-tabs";
import { BlogEditor } from "@/components/blog/blog-editor";
import { BlogPostStatusBadge } from "@/components/blog/blog-status";
import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { formatDhakaDateTimeInput } from "@/lib/blog/content";
import { requireWebsitePermission } from "@/lib/cms/admin";
import { db } from "@/lib/db";

export default async function EditBlogPostPage({
  params,
  searchParams,
}: {
  params: Promise<{ postId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [{ postId }, query] = await Promise.all([params, searchParams]);
  await requireWebsitePermission("website.cms.content.view", `/admin/website/blog/${postId}`);

  const post = await db.blogPost.findUnique({
    where: { id: postId },
    include: {
      tags: { select: { tagId: true } },
    },
  });

  if (!post) notFound();

  const [categories, tags, media] = await Promise.all([
    db.blogCategory.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    }),
    db.blogTag.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    }),
    db.websiteMedia.findMany({
      where: { isArchived: false, mimeType: { startsWith: "image/" } },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, name: true, url: true, altText: true },
    }),
  ]);

  const selectedTags = new Set(post.tags.map((item) => item.tagId));
  const publishDate = post.publishedAt ?? post.scheduledAt;
  const isPublicNow =
    (post.status === "PUBLISHED" || post.status === "SCHEDULED") &&
    Boolean(publishDate && publishDate.getTime() <= Date.now());

  return (
    <div className="admin-page management-mode-stack">
      <PageHeader
        actions={
          <div className="page-header-actions">
            <BlogPostStatusBadge status={post.status} />
            <Link className="ui-button ui-button-secondary" href={`/website-preview/blog/${post.id}`} target="_blank">
              Preview
            </Link>
            {isPublicNow ? (
              <Link className="ui-button ui-button-secondary" href={`/blog/${post.slug}`} target="_blank">
                Open public article
              </Link>
            ) : null}
          </div>
        }
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Website", href: "/admin/website" },
          { label: "Blog", href: "/admin/website/blog" },
          { label: post.title },
        ]}
        description={`/${post.slug} · updated ${post.updatedAt.toLocaleString("en-GB")}`}
        eyebrow="Blog editor"
        title={post.title}
      />

      <BlogAdminTabs active="posts" />

      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}
      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}

      <form action={`/api/admin/website/blog/${post.id}`} className="blog-post-form" method="post">
        <SectionCard title="Article details" description="Metadata and article content can be updated without changing its current lifecycle state.">
          <div className="rbac-form-grid">
            <label>
              <span>Title</span>
              <input defaultValue={post.title} maxLength={140} name="title" required />
            </label>

            <label>
              <span>URL slug</span>
              <input defaultValue={post.slug} maxLength={100} name="slug" required />
            </label>

            <label>
              <span>Author</span>
              <input defaultValue={post.authorName} maxLength={100} name="authorName" required />
            </label>

            <label>
              <span>Category</span>
              <select defaultValue={post.categoryId ?? ""} name="categoryId">
                <option value="">Uncategorized</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}{category.isActive ? "" : " (inactive)"}
                  </option>
                ))}
              </select>
            </label>

            <label className="rbac-form-span">
              <span>Short excerpt</span>
              <textarea defaultValue={post.excerpt ?? ""} maxLength={320} name="excerpt" rows={3} />
            </label>

            <label>
              <span>Cover image URL</span>
              <input defaultValue={post.coverImageUrl ?? ""} list="blog-media-urls" maxLength={2000} name="coverImageUrl" placeholder="https://..." type="url" />
            </label>

            <label>
              <span>Cover image alt text</span>
              <input defaultValue={post.coverImageAlt ?? ""} maxLength={180} name="coverImageAlt" />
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
            <label><input defaultChecked={post.isFeatured} name="isFeatured" type="checkbox" /> Feature this article</label>
          </div>

          <fieldset className="blog-tag-fieldset">
            <legend>Tags</legend>
            <div className="blog-tag-selector">
              {tags.map((tag) => (
                <label key={tag.id}>
                  <input defaultChecked={selectedTags.has(tag.id)} name="tagIds" type="checkbox" value={tag.id} />
                  <span>{tag.name}{tag.isActive ? "" : " (inactive)"}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </SectionCard>

        <SectionCard title="Article content" description="Safe Markdown is rendered as headings, paragraphs, lists, quotes, emphasis, code, and safe links.">
          <BlogEditor initialValue={post.body} />
        </SectionCard>

        <SectionCard title="SEO" description="Search and social metadata fall back to the article title, excerpt, and cover image.">
          <div className="rbac-form-grid">
            <label>
              <span>SEO title</span>
              <input defaultValue={post.seoTitle ?? ""} maxLength={70} name="seoTitle" />
            </label>

            <label>
              <span>Canonical path</span>
              <input defaultValue={post.canonicalPath ?? `/blog/${post.slug}`} maxLength={180} name="canonicalPath" />
            </label>

            <label className="rbac-form-span">
              <span>SEO description</span>
              <textarea defaultValue={post.seoDescription ?? ""} maxLength={170} name="seoDescription" rows={3} />
            </label>
          </div>
        </SectionCard>

        <div className="rbac-form-actions blog-post-form-actions">
          <button className="ui-button ui-button-primary" type="submit">Save article</button>
        </div>
      </form>

      <SectionCard title="Publishing & lifecycle" description="Preview first, then publish now, schedule a future publication, move back to draft, or archive.">
        <div className="blog-lifecycle-grid">
          <form action={`/api/admin/website/blog/${post.id}/publish`} method="post">
            <strong>Publish now</strong>
            <span>Make the current saved version publicly available immediately.</span>
            <button className="ui-button ui-button-primary" type="submit">Publish now</button>
          </form>

          <form action={`/api/admin/website/blog/${post.id}/schedule`} method="post">
            <strong>Schedule</strong>
            <span>Bangladesh local time. The public site will expose the article automatically when this time is reached.</span>
            <input
              defaultValue={post.status === "SCHEDULED" ? formatDhakaDateTimeInput(post.publishedAt) : ""}
              min={formatDhakaDateTimeInput(new Date())}
              name="scheduledAt"
              required
              type="datetime-local"
            />
            <button className="ui-button ui-button-secondary" type="submit">Schedule publication</button>
          </form>

          <form action={`/api/admin/website/blog/${post.id}/draft`} method="post">
            <strong>Draft</strong>
            <span>Remove public availability while keeping the article editable.</span>
            <button className="ui-button ui-button-secondary" type="submit">Move to draft</button>
          </form>

          <form action={`/api/admin/website/blog/${post.id}/archive`} method="post">
            <strong>Archive</strong>
            <span>Remove the article from normal publishing workflows without deleting its record.</span>
            <button className="ui-button ui-button-secondary" type="submit">Archive article</button>
          </form>
        </div>
      </SectionCard>
    </div>
  );
}
