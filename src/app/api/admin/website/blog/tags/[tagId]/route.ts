import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { normalizeBlogSlug, validateBlogSlug } from "@/lib/blog/content";
import { cmsRedirect, formBoolean, formString } from "@/lib/cms/api";
import { db } from "@/lib/db";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ tagId: string }> },
): Promise<NextResponse> {
  const { tagId } = await params;
  const path = `/admin/website/blog/tags/${tagId}`;

  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();

    if (!session || !hasPermission(session.user, "website.cms.content.edit")) {
      return cmsRedirect(request, path, "error", "Website content edit permission is required.");
    }

    const existing = await db.blogTag.findUnique({ where: { id: tagId }, select: { id: true } });
    if (!existing) return cmsRedirect(request, "/admin/website/blog/tags", "error", "Tag not found.");

    const form = await readForm(request);
    const name = formString(form, "name", 60);
    const slug = normalizeBlogSlug(formString(form, "slug", 100));
    const slugError = validateBlogSlug(slug);

    if (name.length < 2) return cmsRedirect(request, path, "error", "Enter a valid tag name.");
    if (slugError) return cmsRedirect(request, path, "error", slugError);

    const duplicate = await db.blogTag.findFirst({ where: { slug, id: { not: tagId } }, select: { id: true } });
    if (duplicate) return cmsRedirect(request, path, "error", "Another tag already uses this slug.");

    const isActive = formBoolean(form, "isActive");

    await db.blogTag.update({ where: { id: tagId }, data: { name, slug, isActive } });

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "WEBSITE",
      targetType: "BlogTag",
      targetId: tagId,
      metadata: { name, slug, isActive },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return cmsRedirect(request, path, "success", "Blog tag saved.");
  } catch (error) {
    console.error("Blog tag update failed", error);
    return cmsRedirect(request, path, "error", "Tag could not be saved.");
  }
}
