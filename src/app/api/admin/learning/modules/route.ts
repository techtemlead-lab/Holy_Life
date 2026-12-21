import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { learningRedirect, learningReturnPath } from "@/lib/learning/api";
import { integerValue, optionalText, requiredText } from "@/lib/learning/validation";

export async function POST(request: NextRequest): Promise<NextResponse> {
  let path = "/admin/learning/courses/content";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    const form = await readForm(request);
    const courseId = requiredText(form, "courseId", 100);
    path = learningReturnPath(form, `/admin/learning/courses/${courseId}`);
    if (!session || !hasPermission(session.user, "learning.courses.module.manage")) return learningRedirect(request, path, "error", "Module permission is required.");
    const titleEn = optionalText(form, "title", 160);
    const titleBn = optionalText(form, "titleBn", 160);
    const title = titleEn ?? titleBn;
    if (!title) throw new Error("title is required.");
    const created = await db.courseModule.create({
      data: {
        courseId,
        title,
        titleBn,
        description: optionalText(form, "description", 1000),
        descriptionBn: optionalText(form, "descriptionBn", 1000),
        position: integerValue(form, "position", 1, 1000, 1),
      },
      select: { id: true },
    });
    if (path.startsWith("/admin/learning/courses/content")) {
      const nextUrl = new URL(path, "http://localhost");
      nextUrl.searchParams.set("courseId", courseId);
      nextUrl.searchParams.set("moduleId", created.id);
      nextUrl.searchParams.set("panel", "add-video");
      nextUrl.searchParams.delete("lessonId");
      path = `${nextUrl.pathname}${nextUrl.search}`;
    }
    return learningRedirect(request, path, "success", "Module added.");
  } catch (error) {
    console.error(error);
    return learningRedirect(request, path, "error", "Module could not be added. Check position.");
  }
}
