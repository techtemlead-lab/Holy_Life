import { writeAuditLog } from "@/lib/auth/audit";
import { normalizeEmail } from "@/lib/auth/normalize";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";
import { reconcilePaymentAccountForReference } from "@/lib/finance/service";

export async function claimPendingCourseEnrollmentsForUser(input: {
  userId: string;
  email?: string | null;
}): Promise<number> {
  let emailRaw = input.email ?? null;
  if (!emailRaw) {
    const user = await db.user.findUnique({
      where: { id: input.userId },
      select: { email: true },
    });
    emailRaw = user?.email ?? null;
  }

  const normalizedEmail = emailRaw ? normalizeEmail(emailRaw) : "";
  if (!normalizedEmail || !normalizedEmail.includes("@")) return 0;

  const pendingRows = await db.pendingCourseEnrollment.findMany({
    where: {
      email: normalizedEmail,
      status: "PENDING",
    },
    include: {
      course: {
        select: {
          id: true,
          title: true,
          price: true,
          currency: true,
          status: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
    take: 50,
  });

  if (!pendingRows.length) return 0;

  let claimedCount = 0;

  for (const row of pendingRows) {
    if (row.course.status === "ARCHIVED") continue;

    try {
      const now = new Date();
      const approvedReason = row.approveWithoutPayment
        ? row.approvalReason?.trim() || "Approved by Super Admin"
        : null;

      const enrollment = await db.courseEnrollment.upsert({
        where: {
          courseId_userId: {
            courseId: row.courseId,
            userId: input.userId,
          },
        },
        update: {
          status: "ACTIVE",
          managedById: row.createdById ?? undefined,
          ...(row.approveWithoutPayment
            ? {
                superAdminApprovedAt: now,
                superAdminApprovedById: row.createdById ?? null,
                superAdminApprovalReason: approvedReason,
              }
            : {}),
        },
        create: {
          courseId: row.courseId,
          userId: input.userId,
          status: "ACTIVE",
          managedById: row.createdById ?? null,
          ...(row.approveWithoutPayment
            ? {
                superAdminApprovedAt: now,
                superAdminApprovedById: row.createdById ?? null,
                superAdminApprovalReason: approvedReason,
              }
            : {}),
        },
        select: { id: true, courseId: true },
      });

      try {
        await reconcilePaymentAccountForReference({
          domain: "LEARNING",
          referenceType: "CourseEnrollment",
          referenceId: enrollment.id,
        });
      } catch (financeError) {
        console.error("Pending enrollment payment sync failed", financeError);
      }

      await db.pendingCourseEnrollment.update({
        where: { id: row.id },
        data: {
          status: "CLAIMED",
          claimedByUserId: input.userId,
          claimedEnrollmentId: enrollment.id,
          claimedAt: now,
        },
      });

      await createDashboardNotification({
        userId: input.userId,
        dedupeKey: `course:${row.courseId}:enrollment:${enrollment.id}:claimed-by-email`,
        kind: "SUCCESS",
        department: "LEARNING",
        title: "Course ready in your dashboard",
        message: row.approveWithoutPayment
          ? `${row.course.title} was pre-assigned and Approved by Super Admin (${approvedReason}).`
          : `${row.course.title} has been added to your account.`,
        href: "/dashboard/learning/courses",
      });

      await writeAuditLog({
        actorId: input.userId,
        action: "CREATE",
        department: "LEARNING",
        targetType: "CourseEnrollment",
        targetId: enrollment.id,
        metadata: {
          claimedFromPendingEmail: normalizedEmail,
          pendingId: row.id,
          courseId: row.courseId,
          approvedBySuperAdmin: row.approveWithoutPayment,
          reason: approvedReason,
        },
      });

      claimedCount += 1;
    } catch (error) {
      console.error("Failed claiming pending course enrollment", row.id, error);
    }
  }

  return claimedCount;
}
