import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { parseScheduledDate } from "@/lib/blog/content";
import { cmsRedirect, formString } from "@/lib/cms/api";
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
    if (!session || !hasPermission(session.user, "website.cms.content.publish")) {
      return cmsRedirect(request, path, "error", "Website publish permission is required.");
    }

    const [post, form] = await Promise.all([
      db.blogPost.findUnique({
        where: { id: postId },
        select: { slug: true, title: true, body: true },
      }),
      readForm(request),
    ]);

    if (!post) return cmsRedirect(request, "/admin/website/blog", "error", "Article not found.");
    if (post.title.trim().length < 3 || post.body.trim().length < 40) {
      return cmsRedirect(request, path, "error", "Add a valid title and at least 40 characters of article content before scheduling.");
    }

    const scheduledAt = parseScheduledDate(formString(form, "scheduledAt", 40));
    if (!scheduledAt || scheduledAt.getTime() <= Date.now() + 60_000) {
      return cmsRedirect(request, path, "error", "Choose a future publication time.");
    }

    await db.blogPost.update({
      where: { id: postId },
      data: {
        status: "SCHEDULED",
        scheduledAt,
        publishedAt: scheduledAt,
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
      metadata: { status: "SCHEDULED", slug: post.slug, scheduledAt: scheduledAt.toISOString() },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    revalidatePath("/blog");
    revalidatePath(`/blog/${post.slug}`);
    revalidatePath("/sitemap.xml");

    return cmsRedirect(request, path, "success", "Article scheduled.");
  } catch (error) {
    console.error("Blog schedule failed", error);
    return cmsRedirect(request, path, "error", "Article could not be scheduled.");
  }
}
