import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { normalizeBlogSlug, validateBlogSlug } from "@/lib/blog/content";
import { cmsRedirect, formMultiline, formString } from "@/lib/cms/api";
import { db } from "@/lib/db";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();

    if (!session || !hasPermission(session.user, "website.cms.content.create")) {
      return cmsRedirect(request, "/admin/website/blog/categories", "error", "Website content create permission is required.");
    }

    const form = await readForm(request);
    const name = formString(form, "name", 80);
    const slug = normalizeBlogSlug(formString(form, "slug", 100) || name);
    const slugError = validateBlogSlug(slug);

    if (name.length < 2) return cmsRedirect(request, "/admin/website/blog/categories", "error", "Enter a valid category name.");
    if (slugError) return cmsRedirect(request, "/admin/website/blog/categories", "error", slugError);

    const duplicate = await db.blogCategory.findUnique({ where: { slug }, select: { id: true } });
    if (duplicate) return cmsRedirect(request, "/admin/website/blog/categories", "error", "Another category already uses this slug.");

    const category = await db.blogCategory.create({
      data: {
        name,
        slug,
        description: formMultiline(form, "description", 240) || null,
      },
      select: { id: true },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "WEBSITE",
      targetType: "BlogCategory",
      targetId: category.id,
      metadata: { name, slug },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return cmsRedirect(request, "/admin/website/blog/categories", "success", "Blog category added.");
  } catch (error) {
    console.error("Blog category creation failed", error);
    return cmsRedirect(request, "/admin/website/blog/categories", "error", "Category could not be created.");
  }
}
