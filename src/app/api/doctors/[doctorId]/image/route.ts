import { NextResponse } from "next/server";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { doctorAccessWhere } from "@/lib/appointments/access";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

function notFound(): NextResponse {
  return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ doctorId: string }> },
): Promise<NextResponse> {
  const { doctorId } = await params;
  const image = await db.doctorProfileImage.findUnique({
    where: { doctorId },
    select: {
      data: true,
      mimeType: true,
      fileName: true,
      fileSize: true,
      updatedAt: true,
      doctor: { select: { status: true, department: { select: { isActive: true } } } },
    },
  });
  if (!image) return notFound();

  const isPublicActive = image.doctor.status === "ACTIVE" && image.doctor.department.isActive;
  let canView = isPublicActive;
  if (!canView) {
    const session = await getCurrentSession();
    if (session && hasPermission(session.user, "healthcare.doctors.doctor.view")) {
      const accessible = await db.doctorProfile.findFirst({
        where: { AND: [{ id: doctorId }, doctorAccessWhere(session.user)] },
        select: { id: true },
      });
      canView = Boolean(accessible);
    }
  }
  if (!canView) return notFound();

  const etag = `"doc-${doctorId}-${image.updatedAt.getTime()}-${image.fileSize}"`;
  const cacheControl = isPublicActive
    ? "public, max-age=300, stale-while-revalidate=3600"
    : "private, no-store, max-age=0";

  if (isPublicActive) {
    const ifNoneMatch = request.headers.get("if-none-match");
    if (ifNoneMatch && ifNoneMatch.split(",").map((v) => v.trim()).includes(etag)) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          "Cache-Control": cacheControl,
          ETag: etag,
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
  }

  const bytes = Uint8Array.from(image.data);
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Cache-Control": cacheControl,
      "Content-Disposition": `inline; filename="${image.fileName.replace(/["\r\n]/g, "_")}"`,
      "Content-Length": String(image.fileSize),
      "Content-Type": image.mimeType,
      ETag: etag,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
