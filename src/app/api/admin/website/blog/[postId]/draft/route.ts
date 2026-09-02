import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { cmsRedirect } from "@/lib/cms/api";
import { db } from "@/lib/db";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ postId: string }> },
): Promise<NextResponse> {
  const { postId } = await params;
  const path = `/admin/website/blog/${postId}`;

  try {
    assertSameOrigin(request);

    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "website.cms.content.edit")) {
      return cmsRedirect(request, path, "error", "Website edit permission is required.");
    }

    const post = await db.blogPost.findUnique({ where: { id: postId }, select: { slug: true } });
    if (!post) return cmsRedirect(request, "/admin/website/blog", "error", "Article not found.");

    await db.blogPost.update({
      where: { id: postId },
      data: {
        status: "DRAFT",
        publishedAt: null,
        scheduledAt: null,
        archivedAt: null,
        updatedById: session.user.id,
      },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "WEBSITE",
      targetType: "BlogPost",
      targetId: postId,
      metadata: { status: "DRAFT", slug: post.slug },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    revalidatePath("/blog");
    revalidatePath(`/blog/${post.slug}`);
    revalidatePath("/sitemap.xml");

    return cmsRedirect(request, path, "success", "Article moved to draft.");
  } catch (error) {
    console.error("Blog draft transition failed", error);
    return cmsRedirect(request, path, "error", "Article could not be moved to draft.");
  }
}
