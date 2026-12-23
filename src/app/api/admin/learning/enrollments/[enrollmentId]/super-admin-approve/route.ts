import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";
import { learningRedirect } from "@/lib/learning/api";

function safeReturnPath(raw: string): string {
  if (raw === "/admin/learning/reports") return raw;
  return "/admin/learning/enrollments";
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ enrollmentId: string }> },
): Promise<NextResponse> {
  let path = "/admin/learning/enrollments";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !session.user.isSuperAdmin) {
      return learningRedirect(
        request,
        path,
        "error",
        "Only Super Admin can approve unpaid course enrollments.",
      );
    }

    const { enrollmentId } = await params;
    const form = await readForm(request);
    path = safeReturnPath(String(form.get("returnTo") ?? "").trim());
    const action = String(form.get("action") ?? "approve").trim().toLowerCase();
    const rawReason = String(form.get("reason") ?? "").trim().slice(0, 300);
    const reason = rawReason || "Approved by Super Admin";

    const enrollment = await db.courseEnrollment.findUnique({
      where: { id: enrollmentId },
      select: {
        id: true,
        status: true,
        courseId: true,
        userId: true,
        course: { select: { id: true, title: true, price: true, currency: true } },
        user: { select: { id: true, name: true } },
      },
    });
    if (!enrollment) {
      return learningRedirect(request, path, "error", "Enrollment was not found.");
    }

    if (action === "revoke") {
      if (enrollment.status === "COMPLETED") {
        return learningRedirect(
          request,
          path,
          "error",
          "Completed enrollment approval cannot be revoked.",
        );
      }

      await db.courseEnrollment.update({
        where: { id: enrollment.id },
        data: {
          superAdminApprovedAt: null,
          superAdminApprovedById: null,
          superAdminApprovalReason: null,
          managedById: session.user.id,
        },
      });

      await writeAuditLog({
        actorId: session.user.id,
        action: "STATUS_CHANGE",
        department: "LEARNING",
        targetType: "CourseEnrollment",
        targetId: enrollment.id,
        metadata: {
          event: "revoke_super_admin_approval",
          courseId: enrollment.courseId,
          userId: enrollment.userId,
        },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });

      return learningRedirect(
        request,
        path,
        "success",
        "Super Admin approval revoked. Verified payment is now required for paid course access.",
      );
    }

    const approvedAt = new Date();
    await db.courseEnrollment.update({
      where: { id: enrollment.id },
      data: {
        superAdminApprovedAt: approvedAt,
        superAdminApprovedById: session.user.id,
        superAdminApprovalReason: reason,
        managedById: session.user.id,
        ...(enrollment.status !== "COMPLETED" ? { status: "ACTIVE" } : {}),
      },
    });

    await createDashboardNotification({
      userId: enrollment.userId,
      dedupeKey: `course:${enrollment.courseId}:enrollment:${enrollment.id}:super-admin-approved`,
      kind: "SUCCESS",
      department: "LEARNING",
      title: "Course approved by Super Admin",
      message: `${enrollment.course.title} is now unlocked. Reason: ${reason}`,
      href: "/dashboard/learning/courses",
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "STATUS_CHANGE",
      department: "LEARNING",
      targetType: "CourseEnrollment",
      targetId: enrollment.id,
      metadata: {
        event: "approved_by_super_admin",
        approvedBySuperAdmin: true,
        reason,
        courseId: enrollment.courseId,
        userId: enrollment.userId,
        waivedFee: Number(enrollment.course.price),
        currency: enrollment.course.currency,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return learningRedirect(
      request,
      path,
      "success",
      "Enrollment approved by Super Admin. Course access is now unlocked.",
    );
  } catch (error) {
    console.error("Super Admin course enrollment approval failed", error);
    return learningRedirect(
      request,
      path,
      "error",
      "Course enrollment approval could not be saved.",
    );
  }
}
