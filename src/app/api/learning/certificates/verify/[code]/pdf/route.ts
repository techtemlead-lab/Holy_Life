import { NextRequest, NextResponse } from "next/server";
import { verifyPublicCertificateByCode } from "@/lib/learning/certificate";
import { buildCourseCertificatePdf } from "@/lib/learning/certificate-pdf";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> },
): Promise<NextResponse> {
  const { code } = await params;
  const wantDownload = request.nextUrl.searchParams.get("download") === "1";
  const result = await verifyPublicCertificateByCode(code);

  if (result.state === "invalid") {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  if (result.state === "not_found") {
    return NextResponse.json({ error: result.error }, { status: 404 });
  }
  if (result.certificate.status === "REVOKED") {
    return NextResponse.json(
      { error: "This certificate has been revoked and cannot be downloaded." },
      { status: 403 },
    );
  }

  const cert = result.certificate;
  const pdfBytes = buildCourseCertificatePdf({
    certificateCode: cert.code,
    studentName: cert.studentName,
    courseTitle: cert.courseTitle,
    instructorName: cert.instructorName,
    instructorTitle: cert.instructorTitle,
    learningOutcomes: cert.learningOutcomes,
    issuedAt: new Date(cert.issuedAt),
    totalLessons: cert.totalLessons,
    passedQuizzes: cert.totalQuizzes,
    totalQuizzes: cert.totalQuizzes,
    passedAssignments: cert.totalAssignments,
    totalAssignments: cert.totalAssignments,
  });

  const safeCode = cert.code.replace(/[^A-Za-z0-9_-]/g, "");
  const disposition = wantDownload ? "attachment" : "inline";

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="HolyLife-Certificate-${safeCode}.pdf"`,
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
