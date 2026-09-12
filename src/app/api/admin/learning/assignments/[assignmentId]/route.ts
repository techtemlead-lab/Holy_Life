import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { AssignmentError, parseAssignmentDate } from "@/lib/learning/assignment";
import { integerValue, requiredText } from "@/lib/learning/validation";

const statuses = new Set(["DRAFT", "PUBLISHED", "ARCHIVED"]);

export async function POST(request: NextRequest, { params }: { params: Promise<{ assignmentId: string }> }): Promise<NextResponse> {
  const { assignmentId } = await params;
  const path = `/admin/learning/assignments/${assignmentId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "learning.assessments.assignment.manage")) {
      return NextResponse.redirect(new URL(`/admin/learning/assignments?error=${encodeURIComponent("Assignment management permission is required.")}`, request.url), 303);
    }
    const existing = await db.courseAssignment.findUnique({ where: { id: assignmentId }, select: { id: true, maxScore: true } });
    if (!existing) return NextResponse.redirect(new URL(`/admin/learning/assignments?error=${encodeURIComponent("Assignment was not found.")}`, request.url), 303);

    const form = await readForm(request);
    const intent = String(form.get("intent") ?? "details");
    if (intent === "status") {
      const status = String(form.get("status") ?? "DRAFT");
      if (!statuses.has(status)) throw new AssignmentError("Assignment status is invalid.");
      await db.courseAssignment.update({ where: { id: assignmentId }, data: { status: status as "DRAFT" | "PUBLISHED" | "ARCHIVED", updatedById: session.user.id } });
      await writeAuditLog({ actorId: session.user.id, action: "STATUS_CHANGE", department: "LEARNING", targetType: "CourseAssignment", targetId: assignmentId, metadata: { status }, ipAddress: clientIp(request), userAgent: userAgent(request) });
      return NextResponse.redirect(new URL(`${path}?success=${encodeURIComponent("Assignment status updated.")}`, request.url), 303);
    }

    const maxScore = integerValue(form, "maxScore", 1, 1000, existing.maxScore);
    const passingScore = integerValue(form, "passingScore", 0, maxScore, Math.min(60, maxScore));
    const allowText = String(form.get("allowText") ?? "true") === "true";
    const allowFile = String(form.get("allowFile") ?? "true") === "true";
    if (!allowText && !allowFile) throw new AssignmentError("Allow at least one submission method.");

    await db.courseAssignment.update({
      where: { id: assignmentId },
      data: {
        title: requiredText(form, "title", 180),
        description: requiredText(form, "description", 12000),
        dueAt: parseAssignmentDate(form.get("dueAt")),
        position: integerValue(form, "position", 0, 100000, 10),
        maxScore,
        passingScore,
        maxAttempts: integerValue(form, "maxAttempts", 1, 20, 3),
        isRequired: String(form.get("isRequired") ?? "true") === "true",
        allowText,
        allowFile,
        updatedById: session.user.id,
      },
    });
    await writeAuditLog({ actorId: session.user.id, action: "UPDATE", department: "LEARNING", targetType: "CourseAssignment", targetId: assignmentId, ipAddress: clientIp(request), userAgent: userAgent(request) });
    return NextResponse.redirect(new URL(`${path}?success=${encodeURIComponent("Assignment updated.")}`, request.url), 303);
  } catch (error) {
    console.error("Assignment update failed", error);
    return NextResponse.redirect(new URL(`${path}?error=${encodeURIComponent(error instanceof AssignmentError ? error.message : "Assignment could not be updated.")}`, request.url), 303);
  }
}
