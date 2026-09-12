import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { AssignmentError, parseAssignmentDate } from "@/lib/learning/assignment";
import { learningRedirect } from "@/lib/learning/api";
import { integerValue, optionalText, requiredText } from "@/lib/learning/validation";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const path = "/admin/learning/assignments?view=add";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "learning.assessments.assignment.manage")) {
      return learningRedirect(request, path, "error", "Assignment management permission is required.");
    }

    const form = await readForm(request);
    const courseId = requiredText(form, "courseId", 100);
    const moduleId = optionalText(form, "moduleId", 100);
    const lessonId = optionalText(form, "lessonId", 100);
    const maxScore = integerValue(form, "maxScore", 1, 1000, 100);
    const passingScore = integerValue(form, "passingScore", 0, maxScore, Math.min(60, maxScore));
    const allowText = String(form.get("allowText") ?? "true") === "true";
    const allowFile = String(form.get("allowFile") ?? "true") === "true";
    if (!allowText && !allowFile) throw new AssignmentError("Allow at least one submission method.");

    const course = await db.course.findFirst({ where: { id: courseId, status: { not: "ARCHIVED" } }, select: { id: true } });
    if (!course) throw new AssignmentError("Course is unavailable.");

    if (moduleId) {
      const courseModule = await db.courseModule.findFirst({ where: { id: moduleId, courseId }, select: { id: true } });
      if (!courseModule) throw new AssignmentError("Selected module does not belong to the course.");
    }
    let resolvedModuleId = moduleId;
    if (lessonId) {
      const lesson = await db.courseLesson.findFirst({ where: { id: lessonId, module: { courseId, ...(moduleId ? { id: moduleId } : {}) } }, select: { id: true, moduleId: true } });
      if (!lesson) throw new AssignmentError("Selected lesson does not belong to the course/module.");
      resolvedModuleId = lesson.moduleId;
    }

    const assignment = await db.courseAssignment.create({
      data: {
        courseId,
        moduleId: resolvedModuleId,
        lessonId,
        title: requiredText(form, "title", 180),
        description: requiredText(form, "description", 12000),
        dueAt: parseAssignmentDate(form.get("dueAt")),
        maxScore,
        passingScore,
        maxAttempts: integerValue(form, "maxAttempts", 1, 20, 3),
        allowText,
        allowFile,
        isRequired: String(form.get("isRequired") ?? "true") === "true",
        position: integerValue(form, "position", 0, 100000, 10),
        createdById: session.user.id,
        updatedById: session.user.id,
      },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "LEARNING",
      targetType: "CourseAssignment",
      targetId: assignment.id,
      metadata: { courseId, moduleId: resolvedModuleId, lessonId, title: assignment.title },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.redirect(new URL(`/admin/learning/assignments/${assignment.id}?success=${encodeURIComponent("Assignment created.")}`, request.url), 303);
  } catch (error) {
    console.error("Assignment creation failed", error);
    return learningRedirect(request, path, "error", error instanceof AssignmentError ? error.message : "Assignment could not be created.");
  }
}
