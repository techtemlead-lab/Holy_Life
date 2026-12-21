import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ManagedImageError, persistPublicManagedImage, readManagedImageSelection } from "@/lib/media/managed-image";
import { learningRedirect } from "@/lib/learning/api";
import { listValue, optionalText, requiredText, slugify } from "@/lib/learning/validation";

export async function POST(request: NextRequest, { params }: { params: Promise<{ instructorId: string }> }): Promise<NextResponse> {
  const path = "/admin/learning/courses/instructors";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "learning.courses.course.edit")) return learningRedirect(request, path, "error", "Instructor permission is required.");
    const { instructorId } = await params;
    const form = await readForm(request);
    const imageSelection = await readManagedImageSelection(form, { urlField: "photoUrl", fileField: "photoFile", removeField: "removePhoto" });
    const photoUrl = imageSelection.action === "replace" ? await persistPublicManagedImage(imageSelection.image, `instructor-${instructorId}`) : null;
    await db.instructorProfile.update({
      where: { id: instructorId },
      data: {
        ...(form.has("name") ? { name: requiredText(form, "name", 120) } : {}),
        ...(form.has("nameBn") ? { nameBn: optionalText(form, "nameBn", 120) } : {}),
        ...(form.has("slug") ? { slug: slugify(requiredText(form, "slug", 120)) } : {}),
        ...(form.has("title") ? { title: optionalText(form, "title", 160) } : {}),
        ...(form.has("titleBn") ? { titleBn: optionalText(form, "titleBn", 160) } : {}),
        ...(form.has("bio") ? { bio: optionalText(form, "bio", 2000) } : {}),
        ...(form.has("bioBn") ? { bioBn: optionalText(form, "bioBn", 2000) } : {}),
        ...(form.has("expertise") ? { expertise: listValue(optionalText(form, "expertise", 500)) } : {}),
        ...(form.has("expertiseBn") ? { expertiseBn: listValue(optionalText(form, "expertiseBn", 500)) } : {}),
        ...(imageSelection.action === "replace" ? { photoUrl } : imageSelection.action === "remove" ? { photoUrl: null } : {}),
        email: optionalText(form, "email", 200),
        phone: optionalText(form, "phone", 30),
        isActive: String(form.get("isActive")) === "true",
      },
    });
    return learningRedirect(request, path, "success", "Instructor updated.");
  } catch (error) {
    console.error(error);
    if (error instanceof ManagedImageError) return learningRedirect(request, path, "error", error.message);
    return learningRedirect(request, path, "error", "Instructor could not be updated. Check slug and field values.");
  }
}
