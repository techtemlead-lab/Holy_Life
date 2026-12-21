import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/http/redirect";
import { learningRedirect, learningReturnPath } from "@/lib/learning/api";
import { integerValue, optionalText, requiredText } from "@/lib/learning/validation";

const QUIZ_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;

function canManageQuizzes(user: Parameters<typeof hasPermission>[0]): boolean {
  return (
    hasPermission(user, "learning.assessments.quiz.manage") ||
    hasPermission(user, "learning.courses.lesson.manage")
  );
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ quizId: string }> },
): Promise<NextResponse> {
  const { quizId } = await params;
  let path = `/admin/learning/assessments/${quizId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    const form = await readForm(request);
    path = learningReturnPath(form, `/admin/learning/assessments/${quizId}`);

    if (!session || !canManageQuizzes(session.user)) {
      return learningRedirect(request, path, "error", "Quiz permission is required.");
    }

    const existing = await db.quiz.findUnique({
      where: { id: quizId },
      select: { id: true, title: true, courseId: true, moduleId: true },
    });
    if (!existing) {
      return learningRedirect(request, path, "error", "Quiz was not found.");
    }

    const intent = String(form.get("intent") ?? "update").trim().toLowerCase();

    if (intent === "delete") {
      await db.quiz.delete({ where: { id: existing.id } });
      await writeAuditLog({
        actorId: session.user.id,
        action: "DELETE",
        department: "LEARNING",
        targetType: "Quiz",
        targetId: existing.id,
        metadata: {
          courseId: existing.courseId,
          moduleId: existing.moduleId,
          title: existing.title,
        },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });

      const nextUrl = appUrl(
        path.startsWith("/admin/learning/courses/content")
          ? path
          : "/admin/learning/assessments",
      );
      nextUrl.searchParams.delete("quizId");
      if (nextUrl.searchParams.get("panel") === "quiz") {
        nextUrl.searchParams.delete("panel");
      }
      nextUrl.searchParams.set("success", "Module MCQ assignment deleted.");
      return NextResponse.redirect(nextUrl, 303);
    }

    const data: {
      status?: (typeof QUIZ_STATUSES)[number];
      title?: string;
      description?: string | null;
      passingScore?: number;
      maxAttempts?: number;
      timeLimitMinutes?: number | null;
    } = {};

    if (form.has("status")) {
      const rawStatus = String(form.get("status") ?? "").trim().toUpperCase();
      if (!QUIZ_STATUSES.includes(rawStatus as (typeof QUIZ_STATUSES)[number])) {
        return learningRedirect(request, path, "error", "Quiz status is invalid.");
      }
      data.status = rawStatus as (typeof QUIZ_STATUSES)[number];
    }

    if (form.has("title")) {
      data.title = requiredText(form, "title", 160);
    }
    if (form.has("description")) {
      data.description = optionalText(form, "description", 1000);
    }
    if (form.has("passingScore")) {
      data.passingScore = integerValue(form, "passingScore", 0, 100, 60);
    }
    if (form.has("maxAttempts")) {
      data.maxAttempts = integerValue(form, "maxAttempts", 1, 20, 3);
    }
    if (form.has("timeLimitMinutes")) {
      const rawTime = String(form.get("timeLimitMinutes") ?? "").trim();
      data.timeLimitMinutes = rawTime ? integerValue(form, "timeLimitMinutes", 1, 300, 30) : null;
    }

    const updated = await db.quiz.update({
      where: { id: existing.id },
      data,
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "LEARNING",
      targetType: "Quiz",
      targetId: updated.id,
      metadata: {
        courseId: updated.courseId,
        moduleId: updated.moduleId,
        status: updated.status,
        passingScore: updated.passingScore,
        maxAttempts: updated.maxAttempts,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return learningRedirect(request, path, "success", "Assignment settings updated.");
  } catch (error) {
    console.error("Quiz update failed", error);
    return learningRedirect(request, path, "error", "Quiz status could not be updated.");
  }
}
