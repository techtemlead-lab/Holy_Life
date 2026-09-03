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
    if (!session || !hasPermission(session.user, "blog.content.article.publish")) {
      return cmsRedirect(request, path, "error", "Blog publish permission is required.");
    }
    const post = await db.blogPost.findUnique({ where: { id: postId }, select: { slug: true, title: true, body: true, status: true } });
    if (!post) return cmsRedirect(request, "/admin/blog", "error", "Article not found.");
    if (post.status === "ARCHIVED") return cmsRedirect(request, path, "error", "Archived articles must remain archived unless an explicit restore workflow is added.");
    if (post.title.trim().length < 3 || post.body.trim().length < 40) {
      return cmsRedirect(request, path, "error", "Add a valid title and at least 40 characters of article content before publishing.");
    }
    const now = new Date();
    await db.blogPost.update({ where: { id: postId }, data: { status: "PUBLISHED", publishedAt: now, scheduledAt: null, archivedAt: null, updatedById: session.user.id } });
    await writeAuditLog({ actorId: session.user.id, action: "UPDATE", department: "BLOG", targetType: "BlogPost", targetId: postId, metadata: { status: "PUBLISHED", previousStatus: post.status, slug: post.slug }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    revalidatePath("/admin/blog"); revalidatePath("/blog"); revalidatePath(`/blog/${post.slug}`); revalidatePath("/sitemap.xml");
    return cmsRedirect(request, path, "success", "Article published.");
  } catch (error) {
    console.error("Blog publish failed", error);
    return cmsRedirect(request, path, "error", "Article could not be published.");
  }
}
