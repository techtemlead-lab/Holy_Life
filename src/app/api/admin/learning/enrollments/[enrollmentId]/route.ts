import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { learningRedirect } from "@/lib/learning/api";

const statuses = new Set(["ACTIVE", "SUSPENDED", "CANCELLED"]);

export async function POST(request: NextRequest, { params }: { params: Promise<{ enrollmentId: string }> }): Promise<NextResponse> {
  const path = "/admin/learning/enrollments";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "learning.enrollments.enrollment.manage")) {
      return learningRedirect(request, path, "error", "Enrollment management permission is required.");
    }

    const { enrollmentId } = await params;
    const form = await readForm(request);
    const status = String(form.get("status") ?? "");
    if (!statuses.has(status)) return learningRedirect(request, path, "error", "Enrollment status is invalid.");

    const existing = await db.courseEnrollment.findUnique({ where: { id: enrollmentId }, select: { id: true, status: true, courseId: true, userId: true } });
    if (!existing) return learningRedirect(request, path, "error", "Enrollment was not found.");
    if (existing.status === "COMPLETED") return learningRedirect(request, path, "error", "Completed enrollment history cannot be reopened or cancelled here.");

    const updated = await db.courseEnrollment.update({ where: { id: enrollmentId }, data: { status: status as "ACTIVE" | "SUSPENDED" | "CANCELLED", managedById: session.user.id } });

    await writeAuditLog({
      actorId: session.user.id,
      action: "STATUS_CHANGE",
      department: "LEARNING",
      targetType: "CourseEnrollment",
      targetId: updated.id,
      metadata: { from: existing.status, to: updated.status, courseId: existing.courseId, userId: existing.userId },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return learningRedirect(request, path, "success", `Enrollment status updated to ${status.toLowerCase()}.`);
  } catch (error) {
    console.error("Enrollment status update failed", error);
    return learningRedirect(request, path, "error", "Enrollment status could not be updated.");
  }
}
