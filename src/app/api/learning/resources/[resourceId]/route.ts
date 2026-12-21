import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { listAccessibleCourseIdsForUser } from "@/lib/learning/access";
import {
  buildResourceContentDisposition,
  canInlinePreviewResourceMime,
  courseResourceMediaKey,
} from "@/lib/learning/resources";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ resourceId: string }> },
): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session) {
    return new NextResponse("Authentication required.", {
      status: 401,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  const { resourceId } = await params;
  const resource = await db.courseResource.findUnique({
    where: { id: resourceId },
    select: {
      id: true,
      url: true,
      isDownloadable: true,
      lesson: {
        select: {
          id: true,
          isPublished: true,
          module: {
            select: {
              courseId: true,
              isPublished: true,
            },
          },
        },
      },
    },
  });

  if (!resource) {
    return new NextResponse("Resource not found.", {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  const isLearningStaff =
    hasPermission(session.user, "learning.courses.lesson.manage") ||
    hasPermission(session.user, "learning.courses.course.view");

  if (!isLearningStaff) {
    if (!resource.lesson.isPublished || !resource.lesson.module.isPublished) {
      return new NextResponse("Forbidden.", {
        status: 403,
        headers: { "Cache-Control": "private, no-store" },
      });
    }
    const accessibleCourseIds = await listAccessibleCourseIdsForUser(session.user.id);
    if (!accessibleCourseIds.includes(resource.lesson.module.courseId)) {
      return new NextResponse("Enrollment and verified payment required.", {
        status: 403,
        headers: { "Cache-Control": "private, no-store" },
      });
    }
  }

  const asset = await db.storedMediaAsset.findUnique({
    where: { key: courseResourceMediaKey(resource.id) },
    select: {
      data: true,
      mimeType: true,
      fileName: true,
      fileSize: true,
    },
  });

  if (!asset) {
    return new NextResponse("Resource file not found.", {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  const requestedInline =
    request.nextUrl.searchParams.get("disposition") === "inline" || !resource.isDownloadable;
  const mode =
    requestedInline && canInlinePreviewResourceMime(asset.mimeType) ? "inline" : "attachment";

  return new NextResponse(new Uint8Array(asset.data), {
    status: 200,
    headers: {
      "Content-Type": asset.mimeType || "application/octet-stream",
      "Content-Length": String(asset.fileSize),
      "Content-Disposition": buildResourceContentDisposition(asset.fileName, mode),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
