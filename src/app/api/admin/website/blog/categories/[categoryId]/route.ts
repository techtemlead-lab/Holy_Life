import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { normalizeBlogSlug, validateBlogSlug } from "@/lib/blog/content";
import { cmsRedirect, formBoolean, formMultiline, formString } from "@/lib/cms/api";
import { db } from "@/lib/db";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ categoryId: string }> },
): Promise<NextResponse> {
  const { categoryId } = await params;
  const path = `/admin/website/blog/categories/${categoryId}`;

  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();

    if (!session || !hasPermission(session.user, "website.cms.content.edit")) {
      return cmsRedirect(request, path, "error", "Website content edit permission is required.");
    }

    const existing = await db.blogCategory.findUnique({ where: { id: categoryId }, select: { id: true } });
    if (!existing) return cmsRedirect(request, "/admin/website/blog/categories", "error", "Category not found.");

    const form = await readForm(request);
    const name = formString(form, "name", 80);
    const slug = normalizeBlogSlug(formString(form, "slug", 100));
    const slugError = validateBlogSlug(slug);

    if (name.length < 2) return cmsRedirect(request, path, "error", "Enter a valid category name.");
    if (slugError) return cmsRedirect(request, path, "error", slugError);

    const duplicate = await db.blogCategory.findFirst({ where: { slug, id: { not: categoryId } }, select: { id: true } });
    if (duplicate) return cmsRedirect(request, path, "error", "Another category already uses this slug.");

    const isActive = formBoolean(form, "isActive");

    await db.blogCategory.update({
      where: { id: categoryId },
      data: {
        name,
        slug,
        description: formMultiline(form, "description", 240) || null,
        isActive,
      },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "WEBSITE",
      targetType: "BlogCategory",
      targetId: categoryId,
      metadata: { name, slug, isActive },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    revalidatePath("/blog");
    return cmsRedirect(request, path, "success", "Blog category saved.");
  } catch (error) {
    console.error("Blog category update failed", error);
    return cmsRedirect(request, path, "error", "Category could not be saved.");
  }
}
