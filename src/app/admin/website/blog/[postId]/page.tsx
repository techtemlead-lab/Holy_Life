import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogAdminTabs } from "@/components/blog/blog-admin-tabs";
import { BlogEditor } from "@/components/blog/blog-editor";
import { BlogPostStatusBadge } from "@/components/blog/blog-status";
import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { formatDhakaDateTimeInput } from "@/lib/blog/content";
import { getPublishedBlogPost } from "@/lib/blog/queries";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import {
  blogPostAccessWhere,
  canEditBlogPost,
  canReviewBlogPost,
  canSubmitBlogPost,
} from "@/lib/blog/admin-access";
import { db } from "@/lib/db";

export default async function EditBlogPostPage({
  params,
  searchParams,
}: {
  params: Promise<{ postId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [{ postId }, query] = await Promise.all([params, searchParams]);
  const session = await requirePermission("blog.content.article.view", `/admin/blog/${postId}`);
  const accessWhere = blogPostAccessWhere(session.user);

  const post = await db.blogPost.findFirst({
    where: { AND: [{ id: postId }, accessWhere] },
    include: {
      tags: { select: { tagId: true } },
    },
  });

  if (!post) notFound();

  const canEdit = canEditBlogPost(session.user, post);
  const canEditAny = hasPermission(session.user, "blog.content.article.edit-any");
  const canSubmit = canSubmitBlogPost(session.user, post);
  const canReview = canReviewBlogPost(session.user, post);
  const canPublish = hasPermission(session.user, "blog.content.article.publish");
  const canSchedule = hasPermission(session.user, "blog.content.article.schedule");
  const canArchive = hasPermission(session.user, "blog.content.article.archive");
  const canManageTaxonomy =
    hasPermission(session.user, "blog.taxonomy.category.manage") ||
    hasPermission(session.user, "blog.taxonomy.tag.manage");
  const canBrowseWebsiteMedia = hasPermission(session.user, "website.cms.content.view");

  const [categories, tags, media, publicPost] = await Promise.all([
    db.blogCategory.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    }),
    db.blogTag.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    }),
    canBrowseWebsiteMedia
      ? db.websiteMedia.findMany({
          where: { isArchived: false, mimeType: { startsWith: "image/" } },
          orderBy: { createdAt: "desc" },
          take: 100,
          select: { id: true, name: true, url: true, altText: true },
        })
      : Promise.resolve([]),
    getPublishedBlogPost(post.slug),
  ]);

  const selectedTags = new Set(post.tags.map((item) => item.tagId));
  const isPublicNow = Boolean(publicPost);

  return (
    <div className="admin-page management-mode-stack blog-editor-page doctor-workspace-page">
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
          { label: "Blog", href: "/admin/blog" },
          { label: post.title },
        ]}
        description={`/${post.slug} · updated ${post.updatedAt.toLocaleString("en-GB")}`}
        eyebrow="Blog editor"
        title={post.title}
      />

      <BlogAdminTabs active="posts" canCreate={hasPermission(session.user, "blog.content.article.create")} canManageTaxonomy={canManageTaxonomy} />

      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}
      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}

      <form action={`/api/admin/blog/${post.id}`} className="blog-post-form" encType="multipart/form-data" method="post">
        <SectionCard className="blog-editor-section blog-editor-details-card" title="Article details" description="Metadata and article content can be updated without changing its current lifecycle state.">
          <div className="rbac-form-grid blog-editor-details-grid">
            <label className="blog-field-title">
              <span>Title</span>
              <input disabled={!canEdit} defaultValue={post.title} maxLength={140} name="title" required />
            </label>

            <label className="blog-field-slug">
              <span>URL slug</span>
              <input disabled={!canEdit} defaultValue={post.slug} maxLength={100} name="slug" required />
            </label>

            <label className="blog-field-author">
              <span>Author</span>
              <input disabled={!canEdit} defaultValue={post.authorName} maxLength={100} name="authorName" readOnly={!canEditAny} required />
            </label>

            <label className="blog-field-category">
              <span>Category</span>
              <select disabled={!canEdit} defaultValue={post.categoryId ?? ""} name="categoryId">
                <option value="">Uncategorized</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}{category.isActive ? "" : " (inactive)"}
                  </option>
                ))}
              </select>
            </label>

            <label className="rbac-form-span blog-field-excerpt">
              <span>Short excerpt</span>
              <textarea disabled={!canEdit} defaultValue={post.excerpt ?? ""} maxLength={320} name="excerpt" rows={3} />
            </label>

            <label className="blog-field-cover-url">
              <span>Cover image URL</span>
              <input disabled={!canEdit} list="blog-media-urls" maxLength={2000} name="coverImageUrl" placeholder="https://..." type="text" /><small>Leave blank to keep the current cover image.</small>
            </label>

            <label className="blog-field-cover-upload">
              <span>Upload replacement cover photo</span>
              <input accept="image/jpeg,image/png,image/webp" disabled={!canEdit} name="coverImageFile" type="file" />
              <small>JPG, PNG or WEBP · Max 5 MB · Use URL or upload, not both.</small>
            </label>

            {post.coverImageUrl ? <label className="blog-current-cover-field"><span>Current cover</span><small>{post.coverImageUrl}</small><span><input disabled={!canEdit} name="removeCoverImage" type="checkbox" /> Remove current cover image</span></label> : null}

            <label className="blog-field-cover-alt">
              <span>Cover image alt text</span>
              <input disabled={!canEdit} defaultValue={post.coverImageAlt ?? ""} maxLength={180} name="coverImageAlt" />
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
            <label><input disabled={!canEdit} defaultChecked={post.isFeatured} name="isFeatured" type="checkbox" /> Feature this article</label>
          </div>

          <fieldset className="blog-tag-fieldset">
            <legend>Tags</legend>
            <div className="blog-tag-selector">
              {tags.map((tag) => (
                <label key={tag.id}>
                  <input disabled={!canEdit} defaultChecked={selectedTags.has(tag.id)} name="tagIds" type="checkbox" value={tag.id} />
                  <span>{tag.name}{tag.isActive ? "" : " (inactive)"}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </SectionCard>

        <SectionCard className="blog-editor-section blog-editor-content-card" title="Article content" description="Safe Markdown is rendered as headings, paragraphs, lists, quotes, emphasis, code, and safe links.">
          {canEdit ? (
            <BlogEditor initialValue={post.body} />
          ) : (
            <div className="blog-readonly-content">
              <p className="muted-copy">This article is read-only at its current lifecycle state or for your assigned Blog scope. Use Preview to review the saved content.</p>
            </div>
          )}
        </SectionCard>

        <SectionCard className="blog-editor-section blog-editor-seo-card" title="SEO" description="Search and social metadata fall back to the article title, excerpt, and cover image.">
          <div className="rbac-form-grid blog-editor-seo-grid">
            <label>
              <span>SEO title</span>
              <input disabled={!canEdit} defaultValue={post.seoTitle ?? ""} maxLength={70} name="seoTitle" />
            </label>

            <label>
              <span>Canonical path</span>
              <input disabled={!canEdit} defaultValue={post.canonicalPath ?? `/blog/${post.slug}`} maxLength={180} name="canonicalPath" />
            </label>

            <label className="rbac-form-span">
              <span>SEO description</span>
              <textarea disabled={!canEdit} defaultValue={post.seoDescription ?? ""} maxLength={170} name="seoDescription" rows={3} />
            </label>
          </div>
        </SectionCard>

        <div className="rbac-form-actions blog-post-form-actions">
          {canEdit ? (
            <button className="ui-button ui-button-primary" type="submit">Save article</button>
          ) : (
            <span className="muted-copy">Editing is locked for this article.</span>
          )}
        </div>
      </form>

      <SectionCard className="blog-editor-section blog-editor-lifecycle-card" title="Publishing & lifecycle" description="Submission and publishing are permission-gated server-side. Doctor-authored drafts lock for editorial review after submission.">
        <div className="blog-lifecycle-grid">
          {canSubmit ? (
            <form action={`/api/admin/blog/${post.id}/submit`} method="post">
              <strong>Submit for review</strong>
              <span>Lock this draft for editorial review. You cannot keep editing it after submission unless an editor returns it to draft.</span>
              <button className="ui-button ui-button-primary" type="submit">Submit for review</button>
            </form>
          ) : null}

          {canPublish && post.status !== "PUBLISHED" && post.status !== "ARCHIVED" ? (
            <form action={`/api/admin/blog/${post.id}/publish`} method="post">
              <strong>Publish now</strong>
              <span>Make the current saved version publicly available immediately.</span>
              <button className="ui-button ui-button-primary" type="submit">Publish now</button>
            </form>
          ) : null}

          {canSchedule && post.status !== "PUBLISHED" && post.status !== "ARCHIVED" ? (
            <form action={`/api/admin/blog/${post.id}/schedule`} method="post">
              <strong>Schedule</strong>
              <span>Bangladesh local time. The public site exposes the article automatically when this time is reached.</span>
              <input
                defaultValue={post.status === "SCHEDULED" ? formatDhakaDateTimeInput(post.publishedAt) : ""}
                name="scheduledAt"
                required
                type="datetime-local"
              />
              <button className="ui-button ui-button-secondary" type="submit">Schedule publication</button>
            </form>
          ) : null}

          {post.status !== "DRAFT" && post.status !== "ARCHIVED" && (canReview || hasPermission(session.user, "blog.content.article.edit-any")) ? (
            <form action={`/api/admin/blog/${post.id}/draft`} method="post">
              <strong>{post.status === "REVIEW" ? "Request changes" : "Move to draft"}</strong>
              <span>Return the article to draft so its author or an editor can revise it.</span>
              <button className="ui-button ui-button-secondary" type="submit">
                {post.status === "REVIEW" ? "Return to draft" : "Move to draft"}
              </button>
            </form>
          ) : null}

          {canArchive && post.status !== "ARCHIVED" ? (
            <form action={`/api/admin/blog/${post.id}/archive`} method="post">
              <strong>Archive</strong>
              <span>Remove the article from normal publishing workflows without deleting its record.</span>
              <button className="ui-button ui-button-secondary" type="submit">Archive article</button>
            </form>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
}
