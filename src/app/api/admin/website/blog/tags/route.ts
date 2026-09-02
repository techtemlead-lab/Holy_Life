import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { normalizeBlogSlug, validateBlogSlug } from "@/lib/blog/content";
import { cmsRedirect, formString } from "@/lib/cms/api";
import { db } from "@/lib/db";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();

    if (!session || !hasPermission(session.user, "website.cms.content.create")) {
      return cmsRedirect(request, "/admin/website/blog/tags", "error", "Website content create permission is required.");
    }

    const form = await readForm(request);
    const name = formString(form, "name", 60);
    const slug = normalizeBlogSlug(formString(form, "slug", 100) || name);
    const slugError = validateBlogSlug(slug);

    if (name.length < 2) return cmsRedirect(request, "/admin/website/blog/tags", "error", "Enter a valid tag name.");
    if (slugError) return cmsRedirect(request, "/admin/website/blog/tags", "error", slugError);

    const duplicate = await db.blogTag.findUnique({ where: { slug }, select: { id: true } });
    if (duplicate) return cmsRedirect(request, "/admin/website/blog/tags", "error", "Another tag already uses this slug.");

    const tag = await db.blogTag.create({ data: { name, slug }, select: { id: true } });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "WEBSITE",
      targetType: "BlogTag",
      targetId: tag.id,
      metadata: { name, slug },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return cmsRedirect(request, "/admin/website/blog/tags", "success", "Blog tag added.");
  } catch (error) {
    console.error("Blog tag creation failed", error);
    return cmsRedirect(request, "/admin/website/blog/tags", "error", "Tag could not be created.");
  }
}
