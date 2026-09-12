import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { learningRedirect } from "@/lib/learning/api";

const statuses = new Set(["PENDING", "PUBLISHED", "REJECTED"]);

export async function POST(request: NextRequest, { params }: { params: Promise<{ reviewId: string }> }): Promise<NextResponse> {
  const path = "/admin/learning/reviews";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "learning.courses.course.edit")) {
      return learningRedirect(request, path, "error", "Course review moderation permission is required.");
    }

    const { reviewId } = await params;
    const form = await readForm(request);
    const status = String(form.get("status") ?? "");
    if (!statuses.has(status)) return learningRedirect(request, path, "error", "Review status is invalid.");

    const review = await db.courseReview.update({
      where: { id: reviewId },
      data: {
        status: status as "PENDING" | "PUBLISHED" | "REJECTED",
        moderatedById: session.user.id,
        moderatedAt: status === "PENDING" ? null : new Date(),
      },
      select: { id: true, courseId: true, status: true },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "STATUS_CHANGE",
      department: "LEARNING",
      targetType: "CourseReview",
      targetId: review.id,
      metadata: { courseId: review.courseId, status: review.status },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return learningRedirect(request, path, "success", "Course review status updated.");
  } catch (error) {
    console.error("Course review moderation failed", error);
    return learningRedirect(request, path, "error", "Course review could not be updated.");
  }
}
