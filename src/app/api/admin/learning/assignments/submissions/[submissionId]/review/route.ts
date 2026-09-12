import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";
import { AssignmentError, boundedAssignmentScore } from "@/lib/learning/assignment";
import { optionalText } from "@/lib/learning/validation";

export async function POST(request: NextRequest, { params }: { params: Promise<{ submissionId: string }> }): Promise<NextResponse> {
  const { submissionId } = await params;
  let assignmentId = "";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "learning.assessments.assignment.manage")) {
      return NextResponse.redirect(new URL(`/admin/learning/assignments?error=${encodeURIComponent("Assignment management permission is required.")}`, request.url), 303);
    }
    const submission = await db.assignmentSubmission.findUnique({
      where: { id: submissionId },
      include: { assignment: { select: { id: true, title: true, maxScore: true } } },
    });
    if (!submission) throw new AssignmentError("Submission was not found.");
    assignmentId = submission.assignment.id;
    const form = await readForm(request);
    const reviewStatus = String(form.get("reviewStatus") ?? "REVIEWED");
    if (reviewStatus !== "REVIEWED" && reviewStatus !== "NEEDS_REVISION") throw new AssignmentError("Review status is invalid.");
    const score = boundedAssignmentScore(form.get("score"), submission.assignment.maxScore);
    const feedback = optionalText(form, "feedback", 4000);
    const now = new Date();

    const updated = await db.assignmentSubmission.update({
      where: { id: submissionId },
      data: { status: reviewStatus, score, feedback, reviewedAt: now, reviewedById: session.user.id },
    });
    await createDashboardNotification({
      userId: updated.userId,
      dedupeKey: `assignment:${updated.id}:review:${now.getTime()}`,
      kind: reviewStatus === "REVIEWED" ? "SUCCESS" : "ACTION",
      department: "LEARNING",
      title: reviewStatus === "REVIEWED" ? "Assignment reviewed" : "Assignment needs revision",
      message: `${submission.assignment.title}: ${score}/${submission.assignment.maxScore}${feedback ? ` · ${feedback.slice(0, 180)}` : ""}`,
      href: "/dashboard/learning/assignments",
    });
    await writeAuditLog({ actorId: session.user.id, action: "UPDATE", department: "LEARNING", targetType: "AssignmentSubmission", targetId: submissionId, metadata: { reviewStatus, score }, ipAddress: clientIp(request), userAgent: userAgent(request) });

    return NextResponse.redirect(new URL(`/admin/learning/assignments/${assignmentId}?success=${encodeURIComponent("Submission review saved.")}`, request.url), 303);
  } catch (error) {
    console.error("Assignment review failed", error);
    const destination = assignmentId ? `/admin/learning/assignments/${assignmentId}` : "/admin/learning/assignments";
    return NextResponse.redirect(new URL(`${destination}?error=${encodeURIComponent(error instanceof AssignmentError ? error.message : "Submission review could not be saved.")}`, request.url), 303);
  }
}
