import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { appUrl } from "@/lib/http/redirect";
import { getEnrollmentCertificateEligibility } from "@/lib/learning/certificate";
import { buildCourseCertificatePdf } from "@/lib/learning/certificate-pdf";
import { issueCertificate, LearningError } from "@/lib/learning/service";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ enrollmentId: string }> },
): Promise<NextResponse> {
  const { enrollmentId } = await params;
  const wantRedirect = request.nextUrl.searchParams.get("redirect") === "1";
  const wantPreview = request.nextUrl.searchParams.get("preview") === "1";

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const result = await getEnrollmentCertificateEligibility(enrollmentId);
  if (!result) {
    return NextResponse.json({ error: "Enrollment not found." }, { status: 404 });
  }

  const { enrollment, eligibility } = result;
  const isOwner = enrollment.userId === session.user.id;
  const canIssueAdmin = hasPermission(session.user, "learning.certificates.certificate.issue");
  if (!isOwner && !canIssueAdmin) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  if (!eligibility.eligible) {
    const message = eligibility.primaryBlocker ?? "Certificate is not yet available for this course.";
    if (wantRedirect) {
      const url = appUrl("/dashboard/learning/certificates");
      url.searchParams.set("error", message);
      return NextResponse.redirect(url, 303);
    }
    return NextResponse.json({ error: message, eligibility }, { status: 403 });
  }

  try {
    let certificate = enrollment.certificate;
    if (!certificate || certificate.status !== "ISSUED") {
      certificate = await issueCertificate({
        enrollmentId: enrollment.id,
        issuedById: isOwner ? null : session.user.id,
      });
      await createDashboardNotification({
        userId: certificate.userId,
        dedupeKey: `certificate:${certificate.id}:issued`,
        kind: "SUCCESS",
        department: "LEARNING",
        title: "Course certificate issued",
        message: `${enrollment.course.title} · ${certificate.code}`,
        href: "/dashboard/learning/certificates",
      });
    }

    const pdfBytes = buildCourseCertificatePdf({
      certificateCode: certificate.code,
      studentName: enrollment.user.name || enrollment.user.email || "Holy Life Learner",
      courseTitle: enrollment.course.title,
      instructorName: enrollment.course.instructor?.name ?? "Holy Life Academy",
      instructorTitle: enrollment.course.instructor?.title ?? null,
      learningOutcomes: enrollment.course.learningOutcomes,
      issuedAt: certificate.issuedAt,
      totalLessons: eligibility.totalLessons,
      passedQuizzes: eligibility.passedQuizzes,
      totalQuizzes: eligibility.totalQuizzes,
      passedAssignments: eligibility.passedAssignments,
      totalAssignments: eligibility.totalAssignments,
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "EXPORT",
      department: "LEARNING",
      targetType: "CourseCertificate",
      targetId: certificate.id,
      metadata: {
        enrollmentId: enrollment.id,
        courseId: enrollment.courseId,
        code: certificate.code,
        preview: wantPreview,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    const safeCode = certificate.code.replace(/[^A-Za-z0-9_-]/g, "");
    const disposition = wantPreview ? "inline" : "attachment";

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="HolyLife-Certificate-${safeCode}.pdf"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Certificate download failed", error);
    const message =
      error instanceof LearningError
        ? error.message
        : "Certificate could not be generated right now.";
    if (wantRedirect) {
      const url = appUrl("/dashboard/learning/certificates");
      url.searchParams.set("error", message);
      return NextResponse.redirect(url, 303);
    }
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
