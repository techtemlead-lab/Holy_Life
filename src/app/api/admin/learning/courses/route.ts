import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission, isDoctorUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ManagedImageError, persistPublicManagedImage, readManagedImageSelection } from "@/lib/media/managed-image";
import { learningRedirect } from "@/lib/learning/api";
import { resolveCourseInstructorId } from "@/lib/learning/doctor-instructor";
import { decimalValue, integerValue, listValue, optionalText, requiredText, slugifyWithFallback } from "@/lib/learning/validation";

const levels = ["BEGINNER", "INTERMEDIATE", "ADVANCED", "ALL_LEVELS"] as const;

export async function POST(request: NextRequest): Promise<NextResponse> {
  const path = "/admin/learning/courses/create";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "learning.courses.course.create")) {
      return learningRedirect(request, path, "error", "Course creation permission is required.");
    }
    const form = await readForm(request);
    const titleEn = optionalText(form, "title", 160);
    const titleBn = optionalText(form, "titleBn", 160);
    const title = titleEn ?? titleBn;
    if (!title) throw new Error("title is required.");

    const rawLevel = String(form.get("level") ?? "ALL_LEVELS");
    const level = levels.includes(rawLevel as typeof levels[number])
      ? (rawLevel as typeof levels[number])
      : "ALL_LEVELS";
    const compareAt = optionalText(form, "compareAtPrice", 50);

    const canPublish = hasPermission(session.user, "learning.courses.course.publish");
    const requestedStatus = String(form.get("initialStatus") ?? "DRAFT").toUpperCase();
    const initialStatus = requestedStatus === "PUBLISHED" && canPublish ? "PUBLISHED" : "DRAFT";
    const nextStep = String(form.get("nextStep") ?? "settings").toLowerCase();

    const instructorId = await resolveCourseInstructorId(optionalText(form, "instructorId", 100), {
      id: session.user.id,
      isDoctor: isDoctorUser(session.user),
    });

    const imageSelection = await readManagedImageSelection(form, {
      urlField: "thumbnailUrl",
      fileField: "thumbnailFile",
    });
    const thumbnailUrl =
      imageSelection.action === "replace"
        ? await persistPublicManagedImage(imageSelection.image, "course-thumbnail")
        : null;

    const course = await db.course.create({
      data: {
        title,
        titleBn,
        slug: slugifyWithFallback(optionalText(form, "slug", 120) ?? title, "course"),
        categoryId: requiredText(form, "categoryId", 100),
        instructorId,
        shortDescription: optionalText(form, "shortDescription", 500),
        shortDescriptionBn: optionalText(form, "shortDescriptionBn", 500),
        description: optionalText(form, "description", 10000),
        descriptionBn: optionalText(form, "descriptionBn", 10000),
        learningOutcomes: listValue(optionalText(form, "learningOutcomes", 3000)),
        learningOutcomesBn: listValue(optionalText(form, "learningOutcomesBn", 3000)),
        requirements: listValue(optionalText(form, "requirements", 3000)),
        requirementsBn: listValue(optionalText(form, "requirementsBn", 3000)),
        level,
        status: initialStatus,
        publishedAt: initialStatus === "PUBLISHED" ? new Date() : null,
        language: optionalText(form, "language", 60) ?? (titleBn && !titleEn ? "Bangla" : "English"),
        thumbnailUrl,
        trailerUrl: optionalText(form, "trailerUrl", 1000),
        price: decimalValue(form, "price"),
        compareAtPrice: compareAt ? decimalValue(form, "compareAtPrice") : null,
        estimatedMinutes: integerValue(form, "estimatedMinutes", 0, 100000, 0),
        isFeatured: String(form.get("isFeatured")) === "true",
        allowSelfEnrollment: String(form.get("allowSelfEnrollment")) === "true",
        certificateEnabled: String(form.get("certificateEnabled")) === "true",
        createdById: session.user.id,
        updatedById: session.user.id,
      },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "LEARNING",
      targetType: "Course",
      targetId: course.id,
      metadata: { title: course.title, slug: course.slug, status: initialStatus, instructorId },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    if (nextStep === "content") {
      return learningRedirect(
        request,
        `/admin/learning/courses/content?courseId=${course.id}&panel=add-module`,
        "success",
        "Course created. Add your first module and video lessons below.",
      );
    }

    return learningRedirect(
      request,
      `/admin/learning/courses/${course.id}`,
      "success",
      initialStatus === "PUBLISHED" ? "Course created and published." : "Course created as draft.",
    );
  } catch (error) {
    console.error(error);
    if (error instanceof ManagedImageError) {
      return learningRedirect(request, path, "error", error.message);
    }
    return learningRedirect(
      request,
      path,
      "error",
      "Course could not be created. Check category and duplicate slug.",
    );
  }
}
