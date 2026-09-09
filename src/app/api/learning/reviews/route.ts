import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, readForm, safeMemberReturnTo } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/http/redirect";
import { learningRedirect } from "@/lib/learning/api";
import { integerValue, optionalText } from "@/lib/learning/validation";
import { getCourseEnrollmentPaymentAccess } from "@/lib/learning/access";

export async function POST(request: NextRequest): Promise<NextResponse> {
  let returnTo = "/dashboard/learning/courses";
  try {
    assertSameOrigin(request);
    const form = await readForm(request);
    returnTo = safeMemberReturnTo(form.get("returnTo"), "/dashboard/learning/courses");
    const session = await getCurrentSession();
    if (!session) {
      const loginUrl = appUrl("/login");
      loginUrl.searchParams.set("returnTo", returnTo);
      return NextResponse.redirect(loginUrl, 303);
    }

    const courseId = String(form.get("courseId") ?? "");
    const enrollment = await db.courseEnrollment.findFirst({
      where: { courseId, userId: session.user.id, status: "COMPLETED" },
      include: { course: { select: { price: true } } },
    });
    if (!enrollment) {
      return learningRedirect(request, returnTo, "error", "Complete the course before reviewing it.");
    }
    const access = await getCourseEnrollmentPaymentAccess({ enrollmentId: enrollment.id, coursePrice: enrollment.course.price });
    if (!access.allowed) {
      return learningRedirect(request, returnTo, "error", "Verified payment is required before reviewing this paid course.");
    }

    await db.courseReview.upsert({
      where: { courseId_userId: { courseId, userId: session.user.id } },
      update: {
        rating: integerValue(form, "rating", 1, 5, 5),
        title: optionalText(form, "title", 160),
        comment: optionalText(form, "comment", 2000),
        status: "PENDING",
      },
      create: {
        courseId,
        enrollmentId: enrollment.id,
        userId: session.user.id,
        rating: integerValue(form, "rating", 1, 5, 5),
        title: optionalText(form, "title", 160),
        comment: optionalText(form, "comment", 2000),
      },
    });

    return learningRedirect(request, returnTo, "success", "Review submitted for moderation.");
  } catch (error) {
    console.error("Course review submission failed", error);
    return learningRedirect(request, returnTo, "error", "Review could not be submitted.");
  }
}
