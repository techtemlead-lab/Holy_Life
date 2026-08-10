import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, readForm, safeMemberReturnTo } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { appUrl } from "@/lib/http/redirect";
import { learningRedirect } from "@/lib/learning/api";
import { LearningError, updateLessonProgress } from "@/lib/learning/service";

export async function POST(request: NextRequest): Promise<NextResponse> {
  let returnTo = "/dashboard/learning/courses";
  try {
    assertSameOrigin(request);
    const form = await readForm(request);
    returnTo = safeMemberReturnTo(form.get("returnTo"), "/dashboard/learning/courses");
    const session = await getCurrentSession();
    if (!session) {
      const loginUrl = appUrl("/login");
      loginUrl.searchParams.set("returnTo", returnTo);
      return NextResponse.redirect(loginUrl, 303);
    }

    await updateLessonProgress({
      userId: session.user.id,
      enrollmentId: String(form.get("enrollmentId") ?? ""),
      lessonId: String(form.get("lessonId") ?? ""),
      completed: String(form.get("completed")) === "true",
      progressPercent: Number(form.get("progressPercent") ?? 100),
    });
    return learningRedirect(request, returnTo, "success", "Lesson progress saved.");
  } catch (error) {
    return learningRedirect(
      request,
      returnTo,
      "error",
      error instanceof LearningError ? error.message : "Progress could not be saved.",
    );
  }
}
