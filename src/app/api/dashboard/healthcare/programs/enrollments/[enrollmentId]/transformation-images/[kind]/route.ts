import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { dashboardRedirect } from "@/lib/dashboard/api";
import {
  parseWellnessTransformationImageKind,
  readWellnessTransformationImage,
} from "@/lib/wellness/transformation-image";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ enrollmentId: string; kind: string }> },
): Promise<NextResponse> {
  const { enrollmentId, kind: rawKind } = await params;
  try {
    const session = await getCurrentSession();
    if (!session) return new NextResponse("Unauthorized", { status: 401 });
    const enrollment = await db.wellnessEnrollment.findFirst({
      where: { id: enrollmentId, userId: session.user.id },
      select: { id: true },
    });
    if (!enrollment) return new NextResponse("Not found", { status: 404 });
    const kind = parseWellnessTransformationImageKind(rawKind);
    const image = await db.wellnessTransformationImage.findUnique({
      where: { enrollmentId_kind: { enrollmentId, kind } },
      select: { data: true, mimeType: true, fileName: true, fileSize: true },
    });
    if (!image) return new NextResponse("Not found", { status: 404 });

    const bytes = Uint8Array.from(image.data);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": image.mimeType,
        "Content-Disposition": `inline; filename="${image.fileName.replace(/["\r\n]/g, "_")}"`,
        "Content-Length": String(image.fileSize),
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ enrollmentId: string; kind: string }> },
): Promise<NextResponse> {
  const { enrollmentId, kind: rawKind } = await params;
  const path = `/dashboard/healthcare/programs/${enrollmentId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return dashboardRedirect(request, "/dashboard/healthcare/programs", "error", "Sign in to update your transformation images.");

    const enrollment = await db.wellnessEnrollment.findFirst({
      where: { id: enrollmentId, userId: session.user.id, status: { not: "CANCELLED" } },
      select: { id: true, programId: true },
    });
    if (!enrollment) throw new Error("Wellness enrollment was not found.");

    const kind = parseWellnessTransformationImageKind(rawKind);
    const form = await request.formData();
    const action = String(form.get("action") ?? "upload").trim().toLowerCase();

    if (action === "remove") {
      await db.wellnessTransformationImage.deleteMany({ where: { enrollmentId, kind } });
      await writeAuditLog({
        actorId: session.user.id,
        action: "DELETE",
        department: "HEALTHCARE",
        targetType: "WellnessTransformationImage",
        targetId: `${enrollmentId}:${kind}`,
        metadata: { programId: enrollment.programId, enrollmentId, kind, ownerUpload: true },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });
      return dashboardRedirect(request, path, "success", `${kind === "BEFORE" ? "Before" : "After"} image removed.`);
    }

    const image = await readWellnessTransformationImage(form.get("image"));
    const stored = await db.wellnessTransformationImage.upsert({
      where: { enrollmentId_kind: { enrollmentId, kind } },
      create: { enrollmentId, kind, uploadedById: session.user.id, ...image },
      update: { uploadedById: session.user.id, ...image },
      select: { id: true },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "HEALTHCARE",
      targetType: "WellnessTransformationImage",
      targetId: stored.id,
      metadata: { programId: enrollment.programId, enrollmentId, kind, ownerUpload: true, fileSize: image.fileSize, sha256: image.sha256 },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return dashboardRedirect(request, path, "success", `${kind === "BEFORE" ? "Before" : "After"} image saved securely.`);
  } catch (error) {
    console.error("Member wellness transformation image update failed", error);
    return dashboardRedirect(request, path, "error", error instanceof Error ? error.message : "Transformation image could not be updated.");
  }
}
