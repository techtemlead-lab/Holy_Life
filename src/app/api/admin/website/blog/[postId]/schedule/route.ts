import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { parseScheduledDate } from "@/lib/blog/content";
import { cmsRedirect, formString } from "@/lib/cms/api";
import { db } from "@/lib/db";

export async function POST(request: NextRequest, { params }: { params: Promise<{ postId: string }> }): Promise<NextResponse> {
  const { postId } = await params;
  const path = `/admin/blog/${postId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "blog.content.article.schedule")) {
      return cmsRedirect(request, path, "error", "Blog schedule permission is required.");
    }
    const [post, form] = await Promise.all([
      db.blogPost.findUnique({ where: { id: postId }, select: { slug: true, title: true, body: true, status: true } }),
      readForm(request),
    ]);
    if (!post) return cmsRedirect(request, "/admin/blog", "error", "Article not found.");
    if (post.status === "ARCHIVED") return cmsRedirect(request, path, "error", "Archived articles cannot be scheduled.");
    if (post.status === "PUBLISHED") return cmsRedirect(request, path, "error", "Move a published article to draft before scheduling a future version.");
    if (post.title.trim().length < 3 || post.body.trim().length < 40) {
      return cmsRedirect(request, path, "error", "Add a valid title and at least 40 characters of article content before scheduling.");
    }
    const scheduledAt = parseScheduledDate(formString(form, "scheduledAt", 40));
    if (!scheduledAt || scheduledAt.getTime() <= Date.now() + 60_000) {
      return cmsRedirect(request, path, "error", "Choose a future publication time.");
    }
    await db.blogPost.update({ where: { id: postId }, data: { status: "SCHEDULED", scheduledAt, publishedAt: scheduledAt, archivedAt: null, updatedById: session.user.id } });
    await writeAuditLog({ actorId: session.user.id, action: "UPDATE", department: "BLOG", targetType: "BlogPost", targetId: postId, metadata: { status: "SCHEDULED", previousStatus: post.status, slug: post.slug, scheduledAt: scheduledAt.toISOString() }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    revalidatePath("/admin/blog"); revalidatePath("/blog"); revalidatePath(`/blog/${post.slug}`); revalidatePath("/sitemap.xml");
    return cmsRedirect(request, path, "success", "Article scheduled.");
  } catch (error) {
    console.error("Blog schedule failed", error);
    return cmsRedirect(request, path, "error", "Article could not be scheduled.");
  }
}
