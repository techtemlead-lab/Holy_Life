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

    const quiz = await db.quiz.findUnique({
      where: { id: quizId },
      select: { id: true, title: true, courseId: true, moduleId: true },
    });
    if (!quiz) {
      return learningRedirect(request, path, "error", "Quiz was not found.");
    }

    const parsed = parseMcqQuestionForm(form);
    const maxPos = await db.quizQuestion.aggregate({
      where: { quizId },
      _max: { position: true },
    });
    const position = (maxPos._max.position ?? 0) + 1;

    const question = await db.quizQuestion.create({
      data: {
        quizId,
        prompt: parsed.prompt,
        explanation: parsed.explanation,
        points: parsed.points,
        position,
        options: {
          create: parsed.options.map((option) => ({
            label: option.label,
            isCorrect: option.isCorrect,
            position: option.position,
          })),
        },
      },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "LEARNING",
      targetType: "QuizQuestion",
      targetId: question.id,
      metadata: {
        quizId,
        courseId: quiz.courseId,
        moduleId: quiz.moduleId,
        optionCount: parsed.options.length,
        points: parsed.points,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return learningRedirect(request, path, "success", "Question added.");
  } catch (error) {
    console.error("Quiz question creation failed", error);
    const message =
      error instanceof QuizValidationError ? error.message : "Question could not be added.";
    return learningRedirect(request, path, "error", message);
  }
}
