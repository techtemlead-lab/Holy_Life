import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { listAccessibleCourseIdsForUser } from "@/lib/learning/access";
import { resolveCoursePreviewLessonIds } from "@/lib/learning/preview";
import { courseVideoMediaKey } from "@/lib/learning/videos";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ lessonId: string }> },
): Promise<NextResponse> {
  const { lessonId } = await params;
  const lesson = await db.courseLesson.findUnique({
    where: { id: lessonId },
    select: {
      id: true,
      isPublished: true,
      isPreview: true,
      module: {
        select: {
          courseId: true,
          isPublished: true,
          course: {
            select: {
              status: true,
              price: true,
            },
          },
        },
      },
    },
  });

  if (!lesson) {
    return new NextResponse("Lesson not found.", {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  let isPublicPreview = false;
  if (lesson.isPublished && lesson.module.isPublished && lesson.module.course.status === "PUBLISHED") {
    if (lesson.isPreview) {
      isPublicPreview = true;
    } else if (Number(lesson.module.course.price) === 0) {
      const courseLessons = await db.courseLesson.findMany({
        where: {
          isPublished: true,
          module: {
            courseId: lesson.module.courseId,
            isPublished: true,
          },
        },
        select: {
          id: true,
          isPublished: true,
          isPreview: true,
          videoUrl: true,
        },
        orderBy: [{ module: { position: "asc" } }, { position: "asc" }],
      });
      isPublicPreview = resolveCoursePreviewLessonIds({
        coursePrice: 0,
        lessons: courseLessons,
      }).has(lesson.id);
    }
  }
  if (!isPublicPreview) {
    const session = await getCurrentSession();
    if (!session) {
      return new NextResponse("Authentication required.", {
        status: 401,
        headers: { "Cache-Control": "private, no-store" },
      });
    }

    const isLearningStaff =
      hasPermission(session.user, "learning.courses.lesson.manage") ||
      hasPermission(session.user, "learning.courses.course.view");

    if (!isLearningStaff) {
      if (!lesson.isPublished || !lesson.module.isPublished) {
        return new NextResponse("Forbidden.", {
          status: 403,
          headers: { "Cache-Control": "private, no-store" },
        });
      }
      const accessibleCourseIds = await listAccessibleCourseIdsForUser(session.user.id);
      if (!accessibleCourseIds.includes(lesson.module.courseId)) {
        return new NextResponse("Enrollment and verified payment required.", {
          status: 403,
          headers: { "Cache-Control": "private, no-store" },
        });
      }
    }
  }

  const asset = await db.storedMediaAsset.findUnique({
    where: { key: courseVideoMediaKey(lesson.id) },
    select: {
      data: true,
      mimeType: true,
      fileName: true,
      fileSize: true,
    },
  });

  if (!asset) {
    return new NextResponse("Lesson video not found.", {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  const totalSize = asset.data.byteLength;
  const contentType = asset.mimeType || "video/mp4";
  const rangeHeader = request.headers.get("range");

  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (!match) {
      return new NextResponse("Range not satisfiable.", {
        status: 416,
        headers: {
          "Content-Range": `bytes */${totalSize}`,
          "Cache-Control": "private, no-store",
        },
      });
    }

    const start = match[1] ? Number.parseInt(match[1], 10) : 0;
    const end = match[2] ? Math.min(Number.parseInt(match[2], 10), totalSize - 1) : totalSize - 1;

    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= totalSize) {
      return new NextResponse("Range not satisfiable.", {
        status: 416,
        headers: {
          "Content-Range": `bytes */${totalSize}`,
          "Cache-Control": "private, no-store",
        },
      });
    }

    const chunk = new Uint8Array(asset.data.buffer, asset.data.byteOffset + start, end - start + 1);
    return new NextResponse(new Uint8Array(chunk), {
      status: 206,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(end - start + 1),
        "Content-Range": `bytes ${start}-${end}/${totalSize}`,
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  return new NextResponse(new Uint8Array(asset.data), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(totalSize),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
