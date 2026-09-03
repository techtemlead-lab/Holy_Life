import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { canSubmitBlogPost } from "@/lib/blog/admin-access";
import { cmsRedirect } from "@/lib/cms/api";
import { db } from "@/lib/db";

export async function POST(request: NextRequest, { params }: { params: Promise<{ postId: string }> }): Promise<NextResponse> {
  const { postId } = await params;
  const path = `/admin/blog/${postId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "blog.content.article.submit")) {
      return cmsRedirect(request, "/admin/blog", "error", "Blog article submit permission is required.");
    }
    const post = await db.blogPost.findUnique({ where: { id: postId }, select: { slug: true, status: true, authorId: true } });
    if (!post) return cmsRedirect(request, "/admin/blog", "error", "Article not found.");
    if (!canSubmitBlogPost(session.user, post)) {
      return cmsRedirect(request, path, "error", "Only an authored draft with submit permission can be sent for review.");
    }
    await db.blogPost.update({ where: { id: postId }, data: { status: "REVIEW", publishedAt: null, scheduledAt: null, archivedAt: null, updatedById: session.user.id } });
    await writeAuditLog({ actorId: session.user.id, action: "STATUS_CHANGE", department: "BLOG", targetType: "BlogPost", targetId: postId, metadata: { status: "REVIEW", previousStatus: post.status, slug: post.slug }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    revalidatePath("/admin/blog");
    return cmsRedirect(request, path, "success", "Article submitted for editorial review. Editing is locked until an editor returns it to draft.");
  } catch (error) {
    console.error("Blog review submission failed", error);
    return cmsRedirect(request, path, "error", "Article could not be submitted for review.");
  }
}
