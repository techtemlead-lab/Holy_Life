import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { cmsRedirect } from "@/lib/cms/api";
import { db } from "@/lib/db";

export async function POST(request: NextRequest, { params }: { params: Promise<{ postId: string }> }): Promise<NextResponse> {
  const { postId } = await params;
  const path = `/admin/blog/${postId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "blog.content.article.archive")) {
      return cmsRedirect(request, path, "error", "Blog archive permission is required.");
    }
    const post = await db.blogPost.findUnique({ where: { id: postId }, select: { slug: true, status: true } });
    if (!post) return cmsRedirect(request, "/admin/blog", "error", "Article not found.");
    if (post.status !== "ARCHIVED") {
      await db.blogPost.update({ where: { id: postId }, data: { status: "ARCHIVED", scheduledAt: null, archivedAt: new Date(), updatedById: session.user.id } });
      await writeAuditLog({ actorId: session.user.id, action: "ARCHIVE", department: "BLOG", targetType: "BlogPost", targetId: postId, metadata: { status: "ARCHIVED", previousStatus: post.status, slug: post.slug }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    }
    revalidatePath("/admin/blog"); revalidatePath("/blog"); revalidatePath(`/blog/${post.slug}`); revalidatePath("/sitemap.xml");
    return cmsRedirect(request, path, "success", "Article archived.");
  } catch (error) {
    console.error("Blog archive failed", error);
    return cmsRedirect(request, path, "error", "Article could not be archived.");
  }
}
