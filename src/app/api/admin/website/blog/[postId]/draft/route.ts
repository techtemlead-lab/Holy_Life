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
    if (!session || !(hasPermission(session.user, "blog.content.article.review") || hasPermission(session.user, "blog.content.article.edit-any"))) {
      return cmsRedirect(request, path, "error", "Blog review or edit-any permission is required.");
    }
    const post = await db.blogPost.findUnique({ where: { id: postId }, select: { slug: true, status: true } });
    if (!post) return cmsRedirect(request, "/admin/blog", "error", "Article not found.");
    if (post.status === "ARCHIVED") return cmsRedirect(request, path, "error", "Archived articles cannot be restored through the draft action.");
    await db.blogPost.update({ where: { id: postId }, data: { status: "DRAFT", publishedAt: null, scheduledAt: null, archivedAt: null, updatedById: session.user.id } });
    await writeAuditLog({ actorId: session.user.id, action: "UPDATE", department: "BLOG", targetType: "BlogPost", targetId: postId, metadata: { status: "DRAFT", previousStatus: post.status, slug: post.slug }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    revalidatePath("/admin/blog"); revalidatePath("/blog"); revalidatePath(`/blog/${post.slug}`); revalidatePath("/sitemap.xml");
    return cmsRedirect(request, path, "success", post.status === "REVIEW" ? "Article returned to draft for changes." : "Article moved to draft.");
  } catch (error) {
    console.error("Blog draft transition failed", error);
    return cmsRedirect(request, path, "error", "Article could not be moved to draft.");
  }
}
