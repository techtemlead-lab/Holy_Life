import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { isValidEmail, normalizeEmail } from "@/lib/auth/normalize";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";
import { reconcilePaymentAccountForReference } from "@/lib/finance/service";
import { learningRedirect } from "@/lib/learning/api";
import { enrollStudent, LearningError } from "@/lib/learning/service";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const path = "/admin/learning/enrollments";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "learning.enrollments.enrollment.manage")) {
      return learningRedirect(request, path, "error", "Enrollment permission is required.");
    }

    const form = await readForm(request);
    const courseId = String(form.get("courseId") ?? "").trim();
    const selectedUserId = String(form.get("userId") ?? "").trim();
    const rawStudentEmail = String(form.get("studentEmail") ?? "").trim();
    const studentName = String(form.get("studentName") ?? "").trim().slice(0, 120);

    if (!courseId) {
      return learningRedirect(request, path, "error", "Please choose a course.");
    }
    if (!selectedUserId && !rawStudentEmail) {
      return learningRedirect(
        request,
        path,
        "error",
        "Choose an existing student or enter a student email address.",
      );
    }

    const approveFlag = String(form.get("approveWithoutPayment") ?? "").trim().toLowerCase();
    const shouldApprove =
      session.user.isSuperAdmin &&
      (approveFlag === "on" || approveFlag === "true" || approveFlag === "1");
    const reason =
      String(form.get("reason") ?? "").trim().slice(0, 300) || "Approved by Super Admin";

    let targetUserId = selectedUserId;

    if (!targetUserId && rawStudentEmail) {
      const normalizedEmail = normalizeEmail(rawStudentEmail);
      if (!isValidEmail(normalizedEmail)) {
        return learningRedirect(request, path, "error", "Enter a valid student email address.");
      }

      const existingUser = await db.user.findFirst({
        where: { email: normalizedEmail, status: "ACTIVE" },
        select: { id: true },
      });

      if (existingUser) {
        targetUserId = existingUser.id;
      } else {
        const course = await db.course.findFirst({
          where: { id: courseId, status: "PUBLISHED" },
          select: { id: true, title: true },
        });
        if (!course) {
          return learningRedirect(request, path, "error", "Selected course is unavailable.");
        }

        const pending = await db.pendingCourseEnrollment.upsert({
          where: { courseId_email: { courseId, email: normalizedEmail } },
          update: {
            studentName: studentName || null,
            status: "PENDING",
            approveWithoutPayment: shouldApprove,
            approvalReason: shouldApprove ? reason : null,
            createdById: session.user.id,
            claimedByUserId: null,
            claimedEnrollmentId: null,
            claimedAt: null,
          },
          create: {
            courseId,
            email: normalizedEmail,
            studentName: studentName || null,
            status: "PENDING",
            approveWithoutPayment: shouldApprove,
            approvalReason: shouldApprove ? reason : null,
            createdById: session.user.id,
          },
          select: { id: true },
        });

        await writeAuditLog({
          actorId: session.user.id,
          action: "CREATE",
          department: "LEARNING",
          targetType: "PendingCourseEnrollment",
          targetId: pending.id,
          metadata: {
            courseId,
            courseTitle: course.title,
            email: normalizedEmail,
            approveWithoutPayment: shouldApprove,
            reason: shouldApprove ? reason : null,
          },
          ipAddress: clientIp(request),
          userAgent: userAgent(request),
        });

        return learningRedirect(
          request,
          path,
          "success",
          `Pre-enrollment saved for ${normalizedEmail}. This course will automatically appear when they register or log in with this email.`,
        );
      }
    }

    const enrollment = await enrollStudent({
      courseId,
      userId: targetUserId,
      managedById: session.user.id,
    });
    await reconcilePaymentAccountForReference({
      domain: "LEARNING",
      referenceType: "CourseEnrollment",
      referenceId: enrollment.id,
    });

    if (shouldApprove) {
      const course = await db.course.findUnique({
        where: { id: enrollment.courseId },
        select: { title: true, price: true, currency: true },
      });

      await db.courseEnrollment.update({
        where: { id: enrollment.id },
        data: {
          superAdminApprovedAt: new Date(),
          superAdminApprovedById: session.user.id,
          superAdminApprovalReason: reason,
          managedById: session.user.id,
          status: "ACTIVE",
        },
      });

      await createDashboardNotification({
        userId: enrollment.userId,
        dedupeKey: `course:${enrollment.courseId}:enrollment:${enrollment.id}:super-admin-approved`,
        kind: "SUCCESS",
        department: "LEARNING",
        title: "Course approved by Super Admin",
        message: `${course?.title ?? "Your course"} is now unlocked. Reason: ${reason}`,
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
          waivedFee: course ? Number(course.price) : 0,
          currency: course?.currency ?? "BDT",
        },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });

      return learningRedirect(
        request,
        path,
        "success",
        "Student enrolled and approved by Super Admin.",
      );
    }

    return learningRedirect(request, path, "success", "Student enrolled.");
  } catch (error) {
    return learningRedirect(
      request,
      path,
      "error",
      error instanceof LearningError ? error.message : "Student could not be enrolled.",
    );
  }
}
