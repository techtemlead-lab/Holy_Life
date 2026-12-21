import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { learningRedirect, learningReturnPath } from "@/lib/learning/api";
import {
  COURSE_RESOURCE_MAX_BYTES,
  CourseResourceError,
  courseResourceDownloadUrl,
  courseResourceMediaKey,
  validateCourseResourceForm,
} from "@/lib/learning/resources";
import { requiredText } from "@/lib/learning/validation";

export async function POST(request: NextRequest): Promise<NextResponse> {
  let path = "/admin/learning/courses/content";
  try {
    assertSameOrigin(request);

    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > COURSE_RESOURCE_MAX_BYTES + 512 * 1024) {
      throw new CourseResourceError("Resource upload request exceeds the 10 MB limit.");
    }

    const session = await getCurrentSession();
    const form = await readForm(request);
    const courseId = requiredText(form, "courseId", 100);
    path = learningReturnPath(form, `/admin/learning/courses/content?courseId=${courseId}`);

    if (!session || !hasPermission(session.user, "learning.courses.lesson.manage")) {
      return learningRedirect(request, path, "error", "Lesson permission is required.");
    }

    const lessonId = requiredText(form, "lessonId", 100);
    const lesson = await db.courseLesson.findFirst({
      where: { id: lessonId, module: { courseId } },
      select: { id: true, title: true, _count: { select: { resources: true } } },
    });
    if (!lesson) {
      return learningRedirect(request, path, "error", "Selected lesson was not found in this course.");
    }

    const parsed = await validateCourseResourceForm(form, lesson._count.resources + 1);

    const resource = await db.$transaction(async (tx) => {
      if (parsed.kind === "upload") {
        const created = await tx.courseResource.create({
          data: {
            lessonId: lesson.id,
            title: parsed.title,
            url: "/api/learning/resources/pending",
            fileType: parsed.file.fileType,
            position: parsed.position,
            isDownloadable: parsed.isDownloadable,
          },
        });
        const downloadUrl = courseResourceDownloadUrl(created.id);
        await tx.storedMediaAsset.create({
          data: {
            key: courseResourceMediaKey(created.id),
            data: parsed.file.data,
            mimeType: parsed.file.mimeType,
            fileName: parsed.file.fileName,
            fileSize: parsed.file.fileSize,
            sha256: parsed.file.sha256,
            isPublic: false,
          },
        });
        return tx.courseResource.update({
          where: { id: created.id },
          data: { url: downloadUrl },
        });
      }

      return tx.courseResource.create({
        data: {
          lessonId: lesson.id,
          title: parsed.title,
          url: parsed.url,
          fileType: parsed.fileType,
          position: parsed.position,
          isDownloadable: parsed.isDownloadable,
        },
      });
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "LEARNING",
      targetType: "CourseResource",
      targetId: resource.id,
      metadata: {
        courseId,
        lessonId: lesson.id,
        kind: parsed.kind,
        fileType: resource.fileType,
        title: resource.title,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return learningRedirect(
      request,
      path,
      "success",
      parsed.kind === "upload" ? "Course resource file uploaded." : "Course resource link added.",
    );
  } catch (error) {
    console.error("Course resource creation failed", error);
    const message = error instanceof CourseResourceError ? error.message : "Course resource could not be added.";
    return learningRedirect(request, path, "error", message);
  }
}
