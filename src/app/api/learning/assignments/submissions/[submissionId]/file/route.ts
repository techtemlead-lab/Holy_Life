import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";

function contentDisposition(fileName: string): string {
  const ascii = fileName.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-150) || "assignment-file";
  const encoded = encodeURIComponent(fileName);
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ submissionId: string }> }): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session) return new NextResponse("Authentication required.", { status: 401 });
  const { submissionId } = await params;
  const submission = await db.assignmentSubmission.findUnique({
    where: { id: submissionId },
    select: {
      userId: true,
      file: { select: { data: true, mimeType: true, fileName: true, fileSize: true } },
    },
  });
  if (!submission?.file) return new NextResponse("File not found.", { status: 404 });
  const canReview = hasPermission(session.user, "learning.assessments.assignment.manage");
  if (submission.userId !== session.user.id && !canReview) return new NextResponse("Forbidden.", { status: 403 });

  return new NextResponse(new Uint8Array(submission.file.data), {
    status: 200,
    headers: {
      "Content-Type": submission.file.mimeType || "application/octet-stream",
      "Content-Length": String(submission.file.fileSize),
      "Content-Disposition": contentDisposition(submission.file.fileName),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
