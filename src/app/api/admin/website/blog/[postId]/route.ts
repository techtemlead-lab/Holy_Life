import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { canEditBlogPost } from "@/lib/blog/admin-access";
import {
  blogExcerpt,
  normalizeBlogSlug,
  safeBlogCanonicalPath,
  validateBlogSlug,
} from "@/lib/blog/content";
import { cmsRedirect, formBoolean, formMultiline, formString } from "@/lib/cms/api";
import { db } from "@/lib/db";
import { ManagedImageError, persistPublicManagedImage, readManagedImageSelection } from "@/lib/media/managed-image";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ postId: string }> },
): Promise<NextResponse> {
  const { postId } = await params;
  const path = `/admin/blog/${postId}`;

  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "blog.content.article.view")) {
      return cmsRedirect(request, "/admin/blog", "error", "Blog access is required.");
    }

    const existing = await db.blogPost.findUnique({
      where: { id: postId },
      select: { id: true, slug: true, status: true, authorId: true },
    });
    if (!existing) return cmsRedirect(request, "/admin/blog", "error", "Article not found.");
    if (!canEditBlogPost(session.user, existing)) {
      return cmsRedirect(request, path, "error", "This article is not editable with your current Blog scope or lifecycle state.");
    }

    const form = await readForm(request);
    const title = formString(form, "title", 140);
    const body = formMultiline(form, "body", 60000);
    const slug = normalizeBlogSlug(formString(form, "slug", 100));
    const slugError = validateBlogSlug(slug);
    if (title.length < 3) return cmsRedirect(request, path, "error", "Enter a valid article title.");
    if (slugError) return cmsRedirect(request, path, "error", slugError);

    const duplicate = await db.blogPost.findFirst({ where: { slug, id: { not: postId } }, select: { id: true } });
    if (duplicate) return cmsRedirect(request, path, "error", "Another article already uses this slug.");

    const imageSelection = await readManagedImageSelection(form, { urlField: "coverImageUrl", fileField: "coverImageFile", removeField: "removeCoverImage" });
    const coverImageUrl = imageSelection.action === "replace" ? await persistPublicManagedImage(imageSelection.image, `blog-${postId}`) : null;

    const requestedCategoryId = formString(form, "categoryId", 100);
    const category = requestedCategoryId
      ? await db.blogCategory.findFirst({ where: { id: requestedCategoryId, isActive: true }, select: { id: true } })
      : null;
    const requestedTagIds = [...new Set(form.getAll("tagIds").map(String).filter(Boolean))].slice(0, 12);
    const validTags = requestedTagIds.length
      ? await db.blogTag.findMany({ where: { id: { in: requestedTagIds }, isActive: true }, select: { id: true } })
      : [];
    const excerpt = formMultiline(form, "excerpt", 320) || blogExcerpt(body, 220) || null;
    const canEditAny = hasPermission(session.user, "blog.content.article.edit-any");
    const authorName = canEditAny
      ? formString(form, "authorName", 100) || session.user.name
      : session.user.name;

    await db.$transaction(async (tx) => {
      await tx.blogPost.update({
        where: { id: postId },
        data: {
          slug,
          title,
          excerpt,
          body,
          isFeatured: formBoolean(form, "isFeatured"),
          ...(imageSelection.action === "replace" ? { coverImageUrl } : imageSelection.action === "remove" ? { coverImageUrl: null } : {}),
          coverImageAlt: formString(form, "coverImageAlt", 180) || null,
          categoryId: category?.id ?? null,
          authorName,
          updatedById: session.user.id,
          seoTitle: formString(form, "seoTitle", 70) || title,
          seoDescription: formString(form, "seoDescription", 170) || excerpt,
          canonicalPath: safeBlogCanonicalPath(formString(form, "canonicalPath", 180), `/blog/${slug}`),
        },
      });
      await tx.blogPostTag.deleteMany({ where: { postId } });
      if (validTags.length) {
        await tx.blogPostTag.createMany({
          data: validTags.map((tag) => ({ postId, tagId: tag.id })),
          skipDuplicates: true,
        });
      }
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "BLOG",
      targetType: "BlogPost",
      targetId: postId,
      metadata: { slug, previousSlug: existing.slug, title, status: existing.status },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    revalidatePath("/admin/blog");
    revalidatePath("/blog");
    revalidatePath(`/blog/${existing.slug}`);
    revalidatePath(`/blog/${slug}`);
    revalidatePath("/sitemap.xml");
    return cmsRedirect(request, path, "success", "Article saved.");
  } catch (error) {
    console.error("Blog post update failed", error);
    if (error instanceof ManagedImageError) return cmsRedirect(request, path, "error", error.message);
    return cmsRedirect(request, path, "error", "Article could not be saved.");
  }
}
