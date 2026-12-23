import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { learningRedirect } from "@/lib/learning/api";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ pendingId: string }> },
): Promise<NextResponse> {
  const path = "/admin/learning/enrollments";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (
      !session ||
      (!hasPermission(session.user, "learning.enrollments.enrollment.manage") &&
        !session.user.isSuperAdmin)
    ) {
      return learningRedirect(request, path, "error", "Enrollment management permission is required.");
    }

    const { pendingId } = await params;
    const existing = await db.pendingCourseEnrollment.findUnique({
      where: { id: pendingId },
      select: { id: true, email: true, courseId: true, status: true },
    });
    if (!existing) {
      return learningRedirect(request, path, "error", "Pending enrollment was not found.");
    }
    if (existing.status !== "PENDING") {
      return learningRedirect(
        request,
        path,
        "error",
        "Only pending pre-enrollments can be cancelled.",
      );
    }

    await db.pendingCourseEnrollment.update({
      where: { id: pendingId },
      data: { status: "CANCELLED" },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "STATUS_CHANGE",
      department: "LEARNING",
      targetType: "PendingCourseEnrollment",
      targetId: pendingId,
      metadata: {
        from: existing.status,
        to: "CANCELLED",
        email: existing.email,
        courseId: existing.courseId,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return learningRedirect(request, path, "success", "Pending email enrollment cancelled.");
  } catch (error) {
    console.error("Pending enrollment cancel failed", error);
    return learningRedirect(request, path, "error", "Pending enrollment could not be cancelled.");
  }
}
