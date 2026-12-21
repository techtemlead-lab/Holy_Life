import { NextRequest, NextResponse } from "next/server";
import { appUrl } from "@/lib/http/redirect";
import {
  assertSameOrigin,
  readForm,
  safeMemberReturnTo,
} from "@/lib/auth/request";
import {
  getCurrentSession,
  hasVerifiedContact,
} from "@/lib/auth/session";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { learningRedirect } from "@/lib/learning/api";
import { enrollStudent, LearningError } from "@/lib/learning/service";
import { reconcilePaymentAccountForReference } from "@/lib/finance/service";
import { applicationRuntimeSettings } from "@/lib/settings/runtime";

export async function POST(request: NextRequest): Promise<NextResponse> {
  let returnTo = "/courses";
  try {
    assertSameOrigin(request);
    const form = await readForm(request);
    returnTo = safeMemberReturnTo(form.get("returnTo"), "/courses");
    const runtimeSettings = await applicationRuntimeSettings();
    if (!runtimeSettings.courseEnrollmentEnabled) {
      return learningRedirect(
        request,
        returnTo,
        "error",
        "Course enrollment is currently paused by the administrator.",
      );
    }
    const session = await getCurrentSession();

    if (!session) {
      return NextResponse.redirect(
        appUrl(`/login?returnTo=${encodeURIComponent(returnTo)}`),
        303,
      );
    }

    if (!hasVerifiedContact(session.user)) {
      const verificationUrl = appUrl("/verify");
      verificationUrl.searchParams.set("returnTo", returnTo);
      return NextResponse.redirect(verificationUrl, 303);
    }

    const enrollment = await enrollStudent({
      courseId: String(form.get("courseId") ?? ""),
      userId: session.user.id,
    });

    let paymentRequired = false;
    let paymentSetupFailed = false;
    try {
      const paymentAccount = await reconcilePaymentAccountForReference({
        domain: "LEARNING",
        referenceType: "CourseEnrollment",
        referenceId: enrollment.id,
      });
      paymentRequired = Boolean(paymentAccount && paymentAccount.status !== "PAID");
    } catch (financeError) {
      paymentSetupFailed = true;
      console.error("Course payment account sync failed", financeError);
    }

    await createDashboardNotification({
      userId: session.user.id,
      dedupeKey: `course:${enrollment.courseId}:enrollment:${enrollment.id}`,
      kind: paymentSetupFailed ? "WARNING" : "SUCCESS",
      department: "LEARNING",
      title: "Course enrollment created",
      message: paymentSetupFailed
        ? "Enrollment is created, but payment setup must be retried before paid content can unlock."
        : paymentRequired
          ? "Complete and verify payment to unlock this paid course."
          : "Continue learning from your dashboard.",
      href: paymentRequired || paymentSetupFailed ? "/dashboard/payments" : "/dashboard/learning/courses",
    });

    return learningRedirect(
      request,
      returnTo,
      "success",
      paymentSetupFailed ? "Enrollment created, but payment setup needs to be retried before paid course content can unlock." : paymentRequired ? "Enrollment created. Complete payment to unlock course content." : "Enrollment is active.",
    );
  } catch (error) {
    return learningRedirect(
      request,
      returnTo,
      "error",
      error instanceof LearningError ? error.message : "Enrollment failed.",
    );
  }
}
