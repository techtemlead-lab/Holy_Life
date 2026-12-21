import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ManagedImageError, persistPublicManagedImage, readManagedImageSelection } from "@/lib/media/managed-image";
import { learningRedirect, learningReturnPath } from "@/lib/learning/api";
import { decimalValue, integerValue, listValue, optionalText, requiredText, slugify } from "@/lib/learning/validation";

const statuses = ["DRAFT", "PUBLISHED", "UNPUBLISHED", "ARCHIVED"] as const;
const levels = ["BEGINNER", "INTERMEDIATE", "ADVANCED", "ALL_LEVELS"] as const;

export async function POST(request: NextRequest, { params }: { params: Promise<{ courseId: string }> }): Promise<NextResponse> {
  const { courseId } = await params;
  const path = `/admin/learning/courses/${courseId}`;
  let returnPath = path;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    const form = await readForm(request);
    returnPath = learningReturnPath(form, path);
    const intent = String(form.get("intent") ?? "status");

    if (intent === "finish") {
      if (
        !session ||
        (!hasPermission(session.user, "learning.courses.course.publish") &&
          !hasPermission(session.user, "learning.courses.course.edit"))
      ) {
        return learningRedirect(request, returnPath, "error", "Course management permission is required.");
      }
      const isFinished = String(form.get("isFinished")) === "true";
      const updated = await db.course.update({
        where: { id: courseId },
        data: {
          isFinished,
          finishedAt: isFinished ? new Date() : null,
          updatedById: session.user.id,
        },
        select: { id: true, title: true, isFinished: true },
      });
      await writeAuditLog({
        actorId: session.user.id,
        action: "UPDATE",
        department: "LEARNING",
        targetType: "Course",
        targetId: updated.id,
        metadata: {
          title: updated.title,
          isFinished: updated.isFinished,
        },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });
      return learningRedirect(
        request,
        returnPath,
        "success",
        updated.isFinished
          ? "Course marked as finished. Eligible learners can now download certificates."
          : "Course reopened as in progress. Certificate downloads are paused until finished.",
      );
    }

    if (intent === "status") {
      if (!session || !hasPermission(session.user, "learning.courses.course.publish")) return learningRedirect(request, returnPath, "error", "Publishing permission is required.");
      const raw = String(form.get("status") ?? "");
      if (!statuses.includes(raw as typeof statuses[number])) return learningRedirect(request, returnPath, "error", "Invalid course status.");
      const status = raw as typeof statuses[number];
      await db.course.update({ where: { id: courseId }, data: { status, publishedAt: status === "PUBLISHED" ? new Date() : undefined, archivedAt: status === "ARCHIVED" ? new Date() : null, updatedById: session.user.id } });
      return learningRedirect(request, returnPath, "success", "Course status updated.");
    }

    if (!session || !hasPermission(session.user, "learning.courses.course.edit")) return learningRedirect(request, returnPath, "error", "Course edit permission is required.");
    const rawLevel = String(form.get("level") ?? "ALL_LEVELS");
    const level = levels.includes(rawLevel as typeof levels[number]) ? rawLevel as typeof levels[number] : "ALL_LEVELS";
    const compareAt = optionalText(form, "compareAtPrice", 50);
    const imageSelection = await readManagedImageSelection(form, { urlField: "thumbnailUrl", fileField: "thumbnailFile", removeField: "removeThumbnail" });
    const thumbnailUrl = imageSelection.action === "replace" ? await persistPublicManagedImage(imageSelection.image, `course-${courseId}`) : null;
    await db.course.update({
      where: { id: courseId },
      data: {
        ...(form.has("title") ? { title: requiredText(form, "title", 160) } : {}),
        ...(form.has("titleBn") ? { titleBn: optionalText(form, "titleBn", 160) } : {}),
        ...(form.has("slug") ? { slug: slugify(requiredText(form, "slug", 120)) } : {}),
        categoryId: requiredText(form, "categoryId", 100),
        instructorId: optionalText(form, "instructorId", 100),
        ...(form.has("shortDescription") ? { shortDescription: optionalText(form, "shortDescription", 500) } : {}),
        ...(form.has("shortDescriptionBn") ? { shortDescriptionBn: optionalText(form, "shortDescriptionBn", 500) } : {}),
        ...(form.has("description") ? { description: optionalText(form, "description", 10000) } : {}),
        ...(form.has("descriptionBn") ? { descriptionBn: optionalText(form, "descriptionBn", 10000) } : {}),
        ...(form.has("learningOutcomes") ? { learningOutcomes: listValue(optionalText(form, "learningOutcomes", 3000)) } : {}),
        ...(form.has("learningOutcomesBn") ? { learningOutcomesBn: listValue(optionalText(form, "learningOutcomesBn", 3000)) } : {}),
        ...(form.has("requirements") ? { requirements: listValue(optionalText(form, "requirements", 3000)) } : {}),
        ...(form.has("requirementsBn") ? { requirementsBn: listValue(optionalText(form, "requirementsBn", 3000)) } : {}),
        level,
        language: optionalText(form, "language", 60) ?? "English",
        ...(imageSelection.action === "replace" ? { thumbnailUrl } : imageSelection.action === "remove" ? { thumbnailUrl: null } : {}),
        trailerUrl: optionalText(form, "trailerUrl", 1000),
        price: decimalValue(form, "price"),
        compareAtPrice: compareAt ? decimalValue(form, "compareAtPrice") : null,
        estimatedMinutes: integerValue(form, "estimatedMinutes", 0, 100000, 0),
        isFeatured: String(form.get("isFeatured")) === "true",
        allowSelfEnrollment: String(form.get("allowSelfEnrollment")) === "true",
        certificateEnabled: String(form.get("certificateEnabled")) === "true",
        ...(form.has("isFinished")
          ? {
              isFinished: String(form.get("isFinished")) === "true",
              finishedAt: String(form.get("isFinished")) === "true" ? new Date() : null,
            }
          : {}),
        updatedById: session.user.id,
      },
    });
    return learningRedirect(request, returnPath, "success", "Course details updated.");
  } catch (error) {
    console.error(error);
    if (error instanceof ManagedImageError) return learningRedirect(request, returnPath, "error", error.message);
    return learningRedirect(request, returnPath, "error", "Course could not be updated. Check slug, category and field values.");
  }
}
