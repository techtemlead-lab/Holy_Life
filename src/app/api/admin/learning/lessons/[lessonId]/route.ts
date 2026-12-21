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
  isUploadedCourseVideoUrl,
  validateExternalVideoUrl,
  validateUploadedVideoFile,
} from "@/lib/learning/videos";

const types = ["VIDEO", "ARTICLE", "DOCUMENT", "LIVE"] as const;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ lessonId: string }> },
): Promise<NextResponse> {
  const { lessonId } = await params;
  let path = "/admin/learning/courses/lessons";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    const form = await readForm(request);
    const courseId = requiredText(form, "courseId", 100);
    const moduleId = requiredText(form, "moduleId", 100);
    path = learningReturnPath(form, `/admin/learning/courses/${courseId}`);
    if (!session || !hasPermission(session.user, "learning.courses.lesson.manage")) {
      return learningRedirect(request, path, "error", "Lesson permission is required.");
    }
    const existing = await db.courseLesson.findFirst({
      where: { id: lessonId, moduleId, module: { courseId } },
      select: { id: true, videoUrl: true },
    });
    if (!existing) return learningRedirect(request, path, "error", "Lesson not found.");

    const intent = String(form.get("intent") ?? "full");

    if (intent === "toggle-preview") {
      const nextPreview = String(form.get("isPreview")) === "true";
      await db.courseLesson.update({
        where: { id: lessonId },
        data: { isPreview: nextPreview },
      });
      return learningRedirect(
        request,
        path,
        "success",
        nextPreview ? "Lesson marked as free preview." : "Free preview removed from lesson.",
      );
    }

    if (intent === "metadata") {
      const nextTitle = form.has("title") ? requiredText(form, "title", 180) : null;
      const rawType = String(form.get("type") ?? "ARTICLE");
      const type = types.includes(rawType as (typeof types)[number])
        ? (rawType as (typeof types)[number])
        : "ARTICLE";
      await db.courseLesson.update({
        where: { id: lessonId },
        data: {
          ...(nextTitle !== null ? { title: nextTitle, slug: slugifyWithFallback(nextTitle, "lesson") } : {}),
          ...(form.has("titleBn") ? { titleBn: optionalText(form, "titleBn", 180) } : {}),
          type,
          durationMinutes: integerValue(form, "durationMinutes", 0, 10000, 0),
          position: integerValue(form, "position", 1, 1000, 1),
          isPreview: String(form.get("isPreview")) === "true",
          isPublished: String(form.get("isPublished")) === "true",
        },
      });
      return learningRedirect(request, path, "success", "Lesson metadata updated.");
    }

    const removeVideo = String(form.get("removeVideo") ?? "") === "on";
    const videoFile = await validateUploadedVideoFile(form.get("videoFile"));
    const rawVideoUrl = optionalText(form, "videoUrl", 1000);
    const validatedVideoUrl = rawVideoUrl ? validateExternalVideoUrl(rawVideoUrl) : null;

    if (removeVideo && (videoFile || validatedVideoUrl)) {
      throw new CourseVideoError("Remove the current video or provide a replacement, not both.");
    }
    if (videoFile && validatedVideoUrl && !isUploadedCourseVideoUrl(validatedVideoUrl)) {
      throw new CourseVideoError("Choose either a local video upload or a video URL, not both.");
    }

    let nextVideoUrl = existing.videoUrl;
    const mediaKey = courseVideoMediaKey(lessonId);

    if (removeVideo) {
      await db.storedMediaAsset.deleteMany({ where: { key: mediaKey } });
      nextVideoUrl = null;
    } else if (videoFile) {
      await db.storedMediaAsset.upsert({
        where: { key: mediaKey },
        create: {
          key: mediaKey,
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
      nextVideoUrl = courseVideoStreamUrl(lessonId);
    } else if (form.has("videoUrl")) {
      if (validatedVideoUrl && !isUploadedCourseVideoUrl(validatedVideoUrl)) {
        await db.storedMediaAsset.deleteMany({ where: { key: mediaKey } });
        nextVideoUrl = validatedVideoUrl;
      } else if (!validatedVideoUrl && !isUploadedCourseVideoUrl(existing.videoUrl)) {
        nextVideoUrl = null;
      }
    }

    if (intent === "content") {
      await db.courseLesson.update({
        where: { id: lessonId },
        data: {
          ...(form.has("summary") ? { summary: optionalText(form, "summary", 1000) } : {}),
          ...(form.has("summaryBn") ? { summaryBn: optionalText(form, "summaryBn", 1000) } : {}),
          ...(form.has("content") ? { content: optionalText(form, "content", 20000) } : {}),
          ...(form.has("contentBn") ? { contentBn: optionalText(form, "contentBn", 20000) } : {}),
          ...(form.has("isPreview") ? { isPreview: String(form.get("isPreview")) === "true" } : {}),
          videoUrl: nextVideoUrl,
          documentUrl: optionalText(form, "documentUrl", 1000),
        },
      });
      return learningRedirect(
        request,
        path,
        "success",
        videoFile ? "Lesson content and local video updated." : "Lesson content updated.",
      );
    }

    const nextTitle = form.has("title") ? requiredText(form, "title", 180) : null;
    const rawType = String(form.get("type") ?? "ARTICLE");
    const type = types.includes(rawType as (typeof types)[number])
      ? (rawType as (typeof types)[number])
      : "ARTICLE";

    await db.courseLesson.update({
      where: { id: lessonId },
      data: {
        ...(nextTitle !== null ? { title: nextTitle, slug: slugifyWithFallback(nextTitle, "lesson") } : {}),
        ...(form.has("titleBn") ? { titleBn: optionalText(form, "titleBn", 180) } : {}),
        type,
        ...(form.has("summary") ? { summary: optionalText(form, "summary", 1000) } : {}),
        ...(form.has("summaryBn") ? { summaryBn: optionalText(form, "summaryBn", 1000) } : {}),
        ...(form.has("content") ? { content: optionalText(form, "content", 20000) } : {}),
        ...(form.has("contentBn") ? { contentBn: optionalText(form, "contentBn", 20000) } : {}),
        videoUrl: nextVideoUrl,
        documentUrl: optionalText(form, "documentUrl", 1000),
        durationMinutes: integerValue(form, "durationMinutes", 0, 10000, 0),
        position: integerValue(form, "position", 1, 1000, 1),
        isPreview: String(form.get("isPreview")) === "true",
        isPublished: String(form.get("isPublished")) === "true",
      },
    });
    return learningRedirect(request, path, "success", "Lesson updated.");
  } catch (error) {
    console.error(error);
    if (error instanceof CourseVideoError) {
      return learningRedirect(request, path, "error", error.message);
    }
    return learningRedirect(request, path, "error", "Lesson could not be updated. Check position or slug.");
  }
}
