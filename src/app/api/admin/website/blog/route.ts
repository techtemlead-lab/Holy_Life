import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import {
  blogExcerpt,
  normalizeBlogSlug,
  safeBlogCanonicalPath,
  safeBlogImageUrl,
  validateBlogSlug,
} from "@/lib/blog/content";
import { cmsRedirect, formBoolean, formMultiline, formString } from "@/lib/cms/api";
import { db } from "@/lib/db";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);

    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "website.cms.content.create")) {
      return cmsRedirect(request, "/admin/website/blog", "error", "Website content create permission is required.");
    }

    const form = await readForm(request);
    const title = formString(form, "title", 140);
    const body = formMultiline(form, "body", 60000);
    const slug = normalizeBlogSlug(formString(form, "slug", 100) || title);
    const slugError = validateBlogSlug(slug);

    if (title.length < 3) {
      return cmsRedirect(request, "/admin/website/blog/create", "error", "Enter a valid article title.");
    }

    if (slugError) {
      return cmsRedirect(request, "/admin/website/blog/create", "error", slugError);
    }

    const duplicate = await db.blogPost.findUnique({ where: { slug }, select: { id: true } });
    if (duplicate) {
      return cmsRedirect(request, "/admin/website/blog/create", "error", "Another article already uses this slug.");
    }

    const rawCover = formString(form, "coverImageUrl", 2000);
    const coverImageUrl = safeBlogImageUrl(rawCover);
    if (rawCover && !coverImageUrl) {
      return cmsRedirect(request, "/admin/website/blog/create", "error", "Cover image must use a valid HTTPS URL.");
    }

    const requestedCategoryId = formString(form, "categoryId", 100);
    const category = requestedCategoryId
      ? await db.blogCategory.findUnique({ where: { id: requestedCategoryId }, select: { id: true } })
      : null;

    const requestedTagIds = [...new Set(form.getAll("tagIds").map(String).filter(Boolean))].slice(0, 12);
    const validTags = requestedTagIds.length
      ? await db.blogTag.findMany({
          where: { id: { in: requestedTagIds }, isActive: true },
          select: { id: true },
        })
      : [];

    const excerpt = formMultiline(form, "excerpt", 320) || blogExcerpt(body, 220) || null;
    const authorName = formString(form, "authorName", 100) || session.user.name;
    const canonicalPath = safeBlogCanonicalPath(
      formString(form, "canonicalPath", 180),
      `/blog/${slug}`,
    );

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
      department: "WEBSITE",
      targetType: "BlogPost",
      targetId: post.id,
      metadata: { slug, title, status: "DRAFT" },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    revalidatePath("/admin/website/blog");

    return cmsRedirect(
      request,
      `/admin/website/blog/${post.id}`,
      "success",
      "Draft article created. Preview it before publishing or scheduling.",
    );
  } catch (error) {
    console.error("Blog post creation failed", error);
    return cmsRedirect(request, "/admin/website/blog/create", "error", "Article could not be created.");
  }
}
