import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, safeMemberReturnTo, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/http/redirect";
import { getCourseEnrollmentPaymentAccess } from "@/lib/learning/access";
import { ASSIGNMENT_FILE_MAX_BYTES, AssignmentError, readAssignmentFile } from "@/lib/learning/assignment";
import { learningRedirect } from "@/lib/learning/api";
import { optionalText } from "@/lib/learning/validation";

export async function POST(request: NextRequest, { params }: { params: Promise<{ assignmentId: string }> }): Promise<NextResponse> {
  const { assignmentId } = await params;
  let returnTo = "/dashboard/learning/assignments";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      const login = appUrl("/login");
      login.searchParams.set("returnTo", returnTo);
      return NextResponse.redirect(login, 303);
    }

    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > ASSIGNMENT_FILE_MAX_BYTES + 512 * 1024) {
      throw new AssignmentError("Assignment submission request is too large.");
    }
    const form = await readForm(request);
    returnTo = safeMemberReturnTo(form.get("returnTo"), "/dashboard/learning/assignments");

    const assignment = await db.courseAssignment.findFirst({
      where: { id: assignmentId, status: "PUBLISHED", course: { status: "PUBLISHED" } },
      include: { course: { select: { id: true, price: true } } },
    });
    if (!assignment) throw new AssignmentError("Assignment is unavailable.");

    const enrollment = await db.courseEnrollment.findFirst({
      where: { courseId: assignment.courseId, userId: session.user.id, status: { in: ["ACTIVE", "COMPLETED"] } },
      select: { id: true, status: true },
    });
    if (!enrollment) throw new AssignmentError("Enroll in the course before submitting assignments.");
    const access = await getCourseEnrollmentPaymentAccess({ enrollmentId: enrollment.id, coursePrice: assignment.course.price });
    if (!access.allowed) throw new AssignmentError("Verified payment is required before submitting this assignment.");

    const prior = await db.assignmentSubmission.findMany({
      where: { assignmentId, enrollmentId: enrollment.id },
      orderBy: { attemptNumber: "desc" },
      select: { id: true, attemptNumber: true, status: true, score: true },
    });
    const latest = prior[0];
    if (latest && latest.status === "SUBMITTED") throw new AssignmentError("Your latest submission is waiting for review.");
    if (latest && latest.status === "REVIEWED" && (latest.score ?? 0) >= assignment.passingScore) {
      throw new AssignmentError("This assignment has already been reviewed as complete.");
    }
    const attemptNumber = (latest?.attemptNumber ?? 0) + 1;
    if (attemptNumber > assignment.maxAttempts) throw new AssignmentError("Maximum assignment attempts have been used.");

    const textContent = optionalText(form, "textContent", 12000);
    const file = await readAssignmentFile(form.get("submissionFile"));
    if (textContent && !assignment.allowText) throw new AssignmentError("Text submission is disabled for this assignment.");
    if (file && !assignment.allowFile) throw new AssignmentError("File submission is disabled for this assignment.");
    if (!textContent && !file) throw new AssignmentError("Add assignment text or upload a permitted file.");

    const now = new Date();
    const isLate = Boolean(assignment.dueAt && now > assignment.dueAt);
    const submission = await db.$transaction(async (tx) => {
      const created = await tx.assignmentSubmission.create({
        data: {
          assignmentId,
          enrollmentId: enrollment.id,
          userId: session.user.id,
          attemptNumber,
          textContent,
          isLate,
          submittedAt: now,
        },
      });
      if (file) {
        await tx.assignmentSubmissionFile.create({
          data: {
            submissionId: created.id,
            data: file.data,
            mimeType: file.mimeType,
            fileName: file.fileName,
            fileSize: file.fileSize,
            sha256: file.sha256,
          },
        });
      }
      return created;
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "LEARNING",
      targetType: "AssignmentSubmission",
      targetId: submission.id,
      metadata: { assignmentId, attemptNumber, isLate, hasText: Boolean(textContent), hasFile: Boolean(file) },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return learningRedirect(request, returnTo, "success", isLate ? "Assignment submitted and marked late." : "Assignment submitted for review.");
  } catch (error) {
    console.error("Assignment submission failed", error);
    return learningRedirect(request, returnTo, "error", error instanceof AssignmentError ? error.message : "Assignment could not be submitted.");
  }
}
