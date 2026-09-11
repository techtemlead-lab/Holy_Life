import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission, type AuthenticatedUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { wellnessProgramAccessWhere } from "@/lib/wellness/operations";
import {
  parseWellnessTransformationImageKind,
  readWellnessTransformationImage,
} from "@/lib/wellness/transformation-image";

async function adminEnrollment(programId: string, enrollmentId: string, user: AuthenticatedUser, permissionKey: string) {
  const program = await db.wellnessProgram.findFirst({
    where: { AND: [{ id: programId }, wellnessProgramAccessWhere(user, permissionKey)] },
    select: { id: true, status: true },
  });
  if (!program) return null;
  const enrollment = await db.wellnessEnrollment.findFirst({
    where: { id: enrollmentId, programId },
    select: { id: true, status: true },
  });
  return enrollment ? { program, enrollment } : null;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ programId: string; enrollmentId: string; kind: string }> },
): Promise<NextResponse> {
  const { programId, enrollmentId, kind: rawKind } = await params;
  try {
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "healthcare.wellness.program.view")) {
      return new NextResponse("Forbidden", { status: 403 });
    }
    const access = await adminEnrollment(programId, enrollmentId, session.user, "healthcare.wellness.program.view");
    if (!access) return new NextResponse("Not found", { status: 404 });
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
  { params }: { params: Promise<{ programId: string; enrollmentId: string; kind: string }> },
): Promise<NextResponse> {
  const { programId, enrollmentId, kind: rawKind } = await params;
  const path = `/admin/healthcare/programs/${programId}/participants/${enrollmentId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "healthcare.wellness.program.manage")) {
      return appRedirectWithMessage(path, "error", "Wellness management permission is required.");
    }
    const access = await adminEnrollment(programId, enrollmentId, session.user, "healthcare.wellness.program.manage");
    if (!access) throw new Error("Wellness enrollment was not found or is outside your assigned scope.");
    if (access.program.status === "ARCHIVED") throw new Error("Archived wellness programs are read-only.");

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
        metadata: { programId, enrollmentId, kind },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });
      return appRedirectWithMessage(path, "success", `${kind === "BEFORE" ? "Before" : "After"} image removed.`);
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
      metadata: { programId, enrollmentId, kind, fileSize: image.fileSize, sha256: image.sha256 },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return appRedirectWithMessage(path, "success", `${kind === "BEFORE" ? "Before" : "After"} image saved securely.`);
  } catch (error) {
    console.error("Admin wellness transformation image update failed", error);
    return appRedirectWithMessage(path, "error", error instanceof Error ? error.message : "Transformation image could not be updated.");
  }
}
