import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { learningRedirect, learningReturnPath } from "@/lib/learning/api";
import { parseMcqQuestionForm, QuizValidationError } from "@/lib/learning/quiz";

function canManageQuizzes(user: Parameters<typeof hasPermission>[0]): boolean {
  return (
    hasPermission(user, "learning.assessments.quiz.manage") ||
    hasPermission(user, "learning.courses.lesson.manage")
  );
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ quizId: string; questionId: string }> },
): Promise<NextResponse> {
  const { quizId, questionId } = await params;
  let path = `/admin/learning/assessments/${quizId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    const form = await readForm(request);
    path = learningReturnPath(form, `/admin/learning/assessments/${quizId}`);

    if (!session || !canManageQuizzes(session.user)) {
      return learningRedirect(request, path, "error", "Quiz permission is required.");
    }

    const existing = await db.quizQuestion.findFirst({
      where: { id: questionId, quizId },
      select: { id: true, prompt: true, quiz: { select: { courseId: true, moduleId: true } } },
    });
    if (!existing) {
      return learningRedirect(request, path, "error", "Question was not found in this assignment.");
    }

    const intent = String(form.get("intent") ?? "update").trim().toLowerCase();

    if (intent === "delete") {
      await db.quizQuestion.delete({ where: { id: existing.id } });
      await writeAuditLog({
        actorId: session.user.id,
        action: "DELETE",
        department: "LEARNING",
        targetType: "QuizQuestion",
        targetId: existing.id,
        metadata: {
          quizId,
          courseId: existing.quiz.courseId,
          moduleId: existing.quiz.moduleId,
        },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });
      return learningRedirect(request, path, "success", "Question removed.");
    }

    const parsed = parseMcqQuestionForm(form);
    await db.$transaction(async (tx) => {
      await tx.quizOption.deleteMany({ where: { questionId: existing.id } });
      await tx.quizQuestion.update({
        where: { id: existing.id },
        data: {
          prompt: parsed.prompt,
          explanation: parsed.explanation,
          points: parsed.points,
          options: {
            create: parsed.options.map((option) => ({
              label: option.label,
              isCorrect: option.isCorrect,
              position: option.position,
            })),
          },
        },
      });
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "LEARNING",
      targetType: "QuizQuestion",
      targetId: existing.id,
      metadata: {
        quizId,
        courseId: existing.quiz.courseId,
        moduleId: existing.quiz.moduleId,
        optionCount: parsed.options.length,
        points: parsed.points,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return learningRedirect(request, path, "success", "Question updated.");
  } catch (error) {
    console.error("Quiz question mutation failed", error);
    const message =
      error instanceof QuizValidationError ? error.message : "Question could not be updated.";
    return learningRedirect(request, path, "error", message);
  }
}
