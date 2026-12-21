import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/http/redirect";
import { learningRedirect, learningReturnPath } from "@/lib/learning/api";
import { integerValue, optionalText, requiredText } from "@/lib/learning/validation";

const ALLOWED_CREATE_STATUSES = ["DRAFT", "PUBLISHED"] as const;

function canManageQuizzes(user: Parameters<typeof hasPermission>[0]): boolean {
  return (
    hasPermission(user, "learning.assessments.quiz.manage") ||
    hasPermission(user, "learning.courses.lesson.manage")
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let path = "/admin/learning/assessments";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    const form = await readForm(request);
    path = learningReturnPath(form, "/admin/learning/assessments");

    if (!session || !canManageQuizzes(session.user)) {
      return learningRedirect(request, path, "error", "Quiz permission is required.");
    }

    const courseId = requiredText(form, "courseId", 100);
    const moduleId = optionalText(form, "moduleId", 100);
    const title = requiredText(form, "title", 160);
    const description = optionalText(form, "description", 1000);
    const passingScore = integerValue(form, "passingScore", 0, 100, 60);
    const maxAttempts = integerValue(form, "maxAttempts", 1, 20, 3);
    const rawTimeLimit = String(form.get("timeLimitMinutes") ?? "").trim();
    const timeLimitMinutes = rawTimeLimit
      ? integerValue(form, "timeLimitMinutes", 1, 300, 30)
      : null;

    const rawStatus = String(form.get("status") ?? "DRAFT").trim().toUpperCase();
    const status = ALLOWED_CREATE_STATUSES.includes(
      rawStatus as (typeof ALLOWED_CREATE_STATUSES)[number],
    )
      ? (rawStatus as (typeof ALLOWED_CREATE_STATUSES)[number])
      : "DRAFT";

    const course = await db.course.findUnique({
      where: { id: courseId },
      select: { id: true },
    });
    if (!course) {
      return learningRedirect(request, path, "error", "Selected course was not found.");
    }

    if (moduleId) {
      const moduleRef = await db.courseModule.findFirst({
        where: { id: moduleId, courseId },
        select: { id: true },
      });
      if (!moduleRef) {
        return learningRedirect(
          request,
          path,
          "error",
          "The selected module does not belong to that course.",
        );
      }
    }

    const maxPos = await db.quiz.aggregate({
      where: { courseId },
      _max: { position: true },
    });
    const position = (maxPos._max.position ?? 0) + 1;

    const created = await db.quiz.create({
      data: {
        courseId,
        moduleId: moduleId ?? null,
        title,
        description,
        passingScore,
        maxAttempts,
        timeLimitMinutes,
        status,
        position,
      },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "LEARNING",
      targetType: "Quiz",
      targetId: created.id,
      metadata: {
        courseId,
        moduleId: created.moduleId,
        title: created.title,
        status: created.status,
        passingScore: created.passingScore,
        maxAttempts: created.maxAttempts,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    if (path.startsWith("/admin/learning/courses/content")) {
      const nextUrl = appUrl(path);
      nextUrl.searchParams.set("courseId", courseId);
      if (moduleId) nextUrl.searchParams.set("moduleId", moduleId);
      nextUrl.searchParams.set("quizId", created.id);
      nextUrl.searchParams.set("panel", "quiz");
      nextUrl.searchParams.delete("lessonId");
      nextUrl.searchParams.delete("tab");
      nextUrl.searchParams.set("success", "Module MCQ assignment created. Add your questions below.");
      return NextResponse.redirect(nextUrl, 303);
    }

    if (path === "/admin/learning/assessments") {
      return learningRedirect(
        request,
        `/admin/learning/assessments/${created.id}`,
        "success",
        "Quiz created. Add or edit questions below.",
      );
    }

    return learningRedirect(request, path, "success", "Quiz created.");
  } catch (error) {
    console.error("Quiz creation failed", error);
    return learningRedirect(request, path, "error", "Quiz could not be created.");
  }
}
