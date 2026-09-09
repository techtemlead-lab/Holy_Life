import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, readForm, safeMemberReturnTo } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { reconcilePaymentAccountForReference } from "@/lib/finance/service";
import { appUrl } from "@/lib/http/redirect";
import { learningRedirect } from "@/lib/learning/api";

export async function POST(request: NextRequest): Promise<NextResponse> {
  let returnTo = "/dashboard/payments";
  try {
    assertSameOrigin(request);
    const form = await readForm(request);
    returnTo = safeMemberReturnTo(form.get("returnTo"), "/dashboard/payments");
    const session = await getCurrentSession();
    if (!session) {
      const loginUrl = appUrl("/login");
      loginUrl.searchParams.set("returnTo", returnTo);
      return NextResponse.redirect(loginUrl, 303);
    }

    const enrollmentId = String(form.get("enrollmentId") ?? "");
    const enrollment = await db.courseEnrollment.findFirst({
      where: {
        id: enrollmentId,
        userId: session.user.id,
        status: { in: ["ACTIVE", "COMPLETED"] },
      },
      select: { id: true, course: { select: { price: true } } },
    });
    if (!enrollment || Number(enrollment.course.price) <= 0) {
      return learningRedirect(request, returnTo, "error", "A paid course enrollment is required.");
    }

    await reconcilePaymentAccountForReference({
      domain: "LEARNING",
      referenceType: "CourseEnrollment",
      referenceId: enrollment.id,
    });

    return learningRedirect(request, "/dashboard/payments", "success", "Course payment is ready. Complete payment to unlock course content.");
  } catch (error) {
    console.error("Course payment preparation failed", error);
    return learningRedirect(request, returnTo, "error", "Course payment could not be prepared.");
  }
}
