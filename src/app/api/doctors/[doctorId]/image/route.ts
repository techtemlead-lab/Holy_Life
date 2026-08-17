import { NextResponse } from "next/server";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { doctorAccessWhere } from "@/lib/appointments/access";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

function notFound(): NextResponse {
  return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
}

export async function GET(_request: Request, { params }: { params: Promise<{ doctorId: string }> }): Promise<NextResponse> {
  const { doctorId } = await params;
  const image = await db.doctorProfileImage.findUnique({
    where: { doctorId },
    select: {
      data: true,
      mimeType: true,
      fileName: true,
      fileSize: true,
      doctor: { select: { status: true, department: { select: { isActive: true } } } },
    },
  });
  if (!image) return notFound();

  let canView = image.doctor.status === "ACTIVE" && image.doctor.department.isActive;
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

  const bytes = Uint8Array.from(image.data);
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "Content-Disposition": `inline; filename="${image.fileName.replace(/["\r\n]/g, "_")}"`,
      "Content-Length": String(image.fileSize),
      "Content-Type": image.mimeType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
