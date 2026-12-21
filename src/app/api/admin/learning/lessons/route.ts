import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { learningRedirect, learningReturnPath } from "@/lib/learning/api";
import { integerValue, optionalText, requiredText, slugifyWithFallback } from "@/lib/learning/validation";
import {
  CourseVideoError,
  courseVideoMediaKey,
  courseVideoStreamUrl,
  validateExternalVideoUrl,
  validateUploadedVideoFile,
} from "@/lib/learning/videos";

const types = ["VIDEO", "ARTICLE", "DOCUMENT", "LIVE"] as const;

function moduleReference(form: FormData): { courseId: string; moduleId: string } {
  const combined = String(form.get("moduleRef") ?? "").trim();
  if (combined) {
    const [courseId, moduleId, ...extra] = combined.split("::");
    if (!courseId || !moduleId || extra.length) throw new Error("Invalid module reference.");
    return { courseId, moduleId };
  }
  return {
    courseId: requiredText(form, "courseId", 100),
    moduleId: requiredText(form, "moduleId", 100),
  };
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let path = "/admin/learning/courses/lessons";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    const form = await readForm(request);
    const { courseId, moduleId } = moduleReference(form);
    path = learningReturnPath(form, `/admin/learning/courses/${courseId}`);
    if (!session || !hasPermission(session.user, "learning.courses.lesson.manage")) {
      return learningRedirect(request, path, "error", "Lesson permission is required.");
    }

    const moduleRecord = await db.courseModule.findFirst({
      where: { id: moduleId, courseId },
      select: { id: true },
    });
    if (!moduleRecord) {
      return learningRedirect(request, path, "error", "The selected module does not belong to that course.");
    }

    const titleEn = optionalText(form, "title", 180);
    const titleBn = optionalText(form, "titleBn", 180);
    const title = titleEn ?? titleBn;
    if (!title) throw new Error("title is required.");
    const rawType = String(form.get("type") ?? "VIDEO");
    const type = types.includes(rawType as (typeof types)[number])
      ? (rawType as (typeof types)[number])
      : "VIDEO";

    const videoFile = await validateUploadedVideoFile(form.get("videoFile"));
    const rawVideoUrl = optionalText(form, "videoUrl", 1000);
    const validatedVideoUrl = rawVideoUrl ? validateExternalVideoUrl(rawVideoUrl) : null;

    if (videoFile && validatedVideoUrl && !validatedVideoUrl.startsWith("/api/learning/videos/")) {
      throw new CourseVideoError("Choose either a local video upload or a video URL, not both.");
    }

    const existingCount = await db.courseLesson.count({ where: { moduleId } });
    const rawPosition = String(form.get("position") ?? "").trim();
    const position = rawPosition
      ? integerValue(form, "position", 1, 1000, existingCount + 1)
      : existingCount + 1;

    const lesson = await db.courseLesson.create({
      data: {
        moduleId,
        title,
        titleBn,
        slug: slugifyWithFallback(title, "lesson"),
        type,
        summary: optionalText(form, "summary", 1000),
        summaryBn: optionalText(form, "summaryBn", 1000),
        content: optionalText(form, "content", 20000),
        contentBn: optionalText(form, "contentBn", 20000),
        videoUrl: videoFile ? null : validatedVideoUrl,
        documentUrl: optionalText(form, "documentUrl", 1000),
        durationMinutes: integerValue(form, "durationMinutes", 0, 10000, 0),
        position,
        isPreview: String(form.get("isPreview")) === "true",
        isPublished: String(form.get("isPublished") ?? "true") === "true",
      },
      select: { id: true },
    });

    if (videoFile) {
      const key = courseVideoMediaKey(lesson.id);
      await db.storedMediaAsset.upsert({
        where: { key },
        create: {
          key,
          data: videoFile.data,
          mimeType: videoFile.mimeType,
          fileName: videoFile.fileName,
          fileSize: videoFile.fileSize,
          sha256: videoFile.sha256,
          isPublic: false,
        },
        update: {
          data: videoFile.data,
          mimeType: videoFile.mimeType,
          fileName: videoFile.fileName,
          fileSize: videoFile.fileSize,
          sha256: videoFile.sha256,
          isPublic: false,
        },
      });
      await db.courseLesson.update({
        where: { id: lesson.id },
        data: { videoUrl: courseVideoStreamUrl(lesson.id) },
      });
    }

    if (path.startsWith("/admin/learning/courses/content")) {
      const nextUrl = new URL(path, "http://localhost");
      nextUrl.searchParams.set("courseId", courseId);
      nextUrl.searchParams.set("moduleId", moduleId);
      nextUrl.searchParams.set("lessonId", lesson.id);
      nextUrl.searchParams.set("panel", "lesson");
      nextUrl.searchParams.set("tab", "video");
      path = `${nextUrl.pathname}${nextUrl.search}`;
    }

    return learningRedirect(request, path, "success", videoFile ? "Video lesson uploaded and added." : "Lesson added.");
  } catch (error) {
    console.error(error);
    if (error instanceof CourseVideoError) {
      return learningRedirect(request, path, "error", error.message);
    }
    return learningRedirect(
      request,
      path,
      "error",
      "Lesson could not be added. Check course, module, position or duplicate title.",
    );
  }
}
