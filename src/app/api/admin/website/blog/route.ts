import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import {
  blogExcerpt,
  normalizeBlogSlug,
  safeBlogCanonicalPath,
  validateBlogSlug,
} from "@/lib/blog/content";
import { cmsRedirect, formBoolean, formMultiline, formString } from "@/lib/cms/api";
import { db } from "@/lib/db";
import { ManagedImageError, persistPublicManagedImage, readManagedImageSelection } from "@/lib/media/managed-image";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);

    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "blog.content.article.create")) {
      return cmsRedirect(request, "/admin/blog", "error", "Blog article create permission is required.");
    }

    const form = await readForm(request);
    const title = formString(form, "title", 140);
    const body = formMultiline(form, "body", 60000);
    const slug = normalizeBlogSlug(formString(form, "slug", 100) || title);
    const slugError = validateBlogSlug(slug);

    if (title.length < 3) {
      return cmsRedirect(request, "/admin/blog/create", "error", "Enter a valid article title.");
    }
    if (slugError) return cmsRedirect(request, "/admin/blog/create", "error", slugError);

    const duplicate = await db.blogPost.findUnique({ where: { slug }, select: { id: true } });
    if (duplicate) {
      return cmsRedirect(request, "/admin/blog/create", "error", "Another article already uses this slug.");
    }

    const imageSelection = await readManagedImageSelection(form, { urlField: "coverImageUrl", fileField: "coverImageFile" });
    const coverImageUrl = imageSelection.action === "replace" ? await persistPublicManagedImage(imageSelection.image, "blog-cover") : null;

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
    const canonicalPath = safeBlogCanonicalPath(formString(form, "canonicalPath", 180), `/blog/${slug}`);

    const post = await db.blogPost.create({
      data: {
        slug,
        title,
        excerpt,
        body,
        status: "DRAFT",
        isFeatured: formBoolean(form, "isFeatured"),
        coverImageUrl,
        coverImageAlt: formString(form, "coverImageAlt", 180) || null,
        categoryId: category?.id ?? null,
        authorId: session.user.id,
        authorName,
        createdById: session.user.id,
        updatedById: session.user.id,
        seoTitle: formString(form, "seoTitle", 70) || title,
        seoDescription: formString(form, "seoDescription", 170) || excerpt,
        canonicalPath,
        tags: validTags.length
          ? { create: validTags.map((tag) => ({ tag: { connect: { id: tag.id } } })) }
          : undefined,
      },
      select: { id: true },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "BLOG",
      targetType: "BlogPost",
      targetId: post.id,
      metadata: { slug, title, status: "DRAFT" },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    revalidatePath("/admin/blog");
    return cmsRedirect(request, `/admin/blog/${post.id}`, "success", "Draft article created. Preview it before submitting or publishing.");
  } catch (error) {
    console.error("Blog post creation failed", error);
    if (error instanceof ManagedImageError) return cmsRedirect(request, "/admin/blog/create", "error", error.message);
    return cmsRedirect(request, "/admin/blog/create", "error", "Article could not be created.");
  }
}
