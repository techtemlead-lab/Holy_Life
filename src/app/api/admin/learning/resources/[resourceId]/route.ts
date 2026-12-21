import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { learningRedirect, learningReturnPath } from "@/lib/learning/api";
import { courseResourceMediaKey } from "@/lib/learning/resources";

async function deleteResourceRecord(resourceId: string) {
  return db.$transaction(async (tx) => {
    const deleted = await tx.courseResource.delete({
      where: { id: resourceId },
    });
    await tx.storedMediaAsset.deleteMany({
      where: { key: courseResourceMediaKey(resourceId) },
    });
    return deleted;
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ resourceId: string }> },
): Promise<NextResponse> {
  const { resourceId } = await params;
  let path = "/admin/learning/courses/content";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    const form = await readForm(request);
    const courseId = String(form.get("courseId") ?? "").trim();
    const fallback = courseId
      ? `/admin/learning/courses/content?courseId=${encodeURIComponent(courseId)}`
      : "/admin/learning/courses/content";
    path = learningReturnPath(form, fallback);

    if (!session || !hasPermission(session.user, "learning.courses.lesson.manage")) {
      return learningRedirect(request, path, "error", "Lesson permission is required.");
    }

    const intent = String(form.get("intent") ?? "delete").trim();
    if (intent !== "delete") {
      return learningRedirect(request, path, "error", "Unsupported resource action.");
    }

    const existing = await db.courseResource.findUnique({
      where: { id: resourceId },
      select: {
        id: true,
        title: true,
        lessonId: true,
        lesson: { select: { module: { select: { courseId: true } } } },
      },
    });
    if (!existing) {
      return learningRedirect(request, path, "error", "Course resource not found.");
    }

    await deleteResourceRecord(existing.id);

    await writeAuditLog({
      actorId: session.user.id,
      action: "DELETE",
      department: "LEARNING",
      targetType: "CourseResource",
      targetId: existing.id,
      metadata: {
        courseId: existing.lesson.module.courseId,
        lessonId: existing.lessonId,
        title: existing.title,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return learningRedirect(request, path, "success", "Course resource removed.");
  } catch (error) {
    console.error("Course resource deletion failed", error);
    return learningRedirect(request, path, "error", "Course resource could not be removed.");
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ resourceId: string }> },
): Promise<NextResponse> {
  const { resourceId } = await params;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "learning.courses.lesson.manage")) {
      return NextResponse.json({ error: "Lesson permission is required." }, { status: 403 });
    }

    const existing = await db.courseResource.findUnique({
      where: { id: resourceId },
      select: {
        id: true,
        title: true,
        lessonId: true,
        lesson: { select: { module: { select: { courseId: true } } } },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Course resource not found." }, { status: 404 });
    }

    await deleteResourceRecord(existing.id);

    await writeAuditLog({
      actorId: session.user.id,
      action: "DELETE",
      department: "LEARNING",
      targetType: "CourseResource",
      targetId: existing.id,
      metadata: {
        courseId: existing.lesson.module.courseId,
        lessonId: existing.lessonId,
        title: existing.title,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Course resource DELETE failed", error);
    return NextResponse.json({ error: "Course resource could not be removed." }, { status: 500 });
  }
}
