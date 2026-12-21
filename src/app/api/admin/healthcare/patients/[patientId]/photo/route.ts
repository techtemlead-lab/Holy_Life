import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, safeReturnTo, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { clinicalPatientAccessWhere } from "@/lib/clinical/access";
import { clinicalRedirect } from "@/lib/clinical/api";
import {
  deletePatientPhoto,
  patientPhotoKey,
  readPatientPhotoSelection,
  savePatientPhoto,
} from "@/lib/clinical/patient-photo";
import { db } from "@/lib/db";
import { ManagedImageError } from "@/lib/media/managed-image";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ patientId: string }> },
): Promise<NextResponse> {
  const { patientId } = await params;
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!hasPermission(session.user, "healthcare.patients.patient.view")) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const patient = await db.patientProfile.findFirst({
    where: {
      AND: [
        { id: patientId },
        clinicalPatientAccessWhere(session.user, "healthcare.patients.patient.view"),
      ],
    },
    select: { id: true },
  });
  if (!patient) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const asset = await db.storedMediaAsset.findFirst({
    where: { key: patientPhotoKey(patientId), isPublic: false },
    select: { data: true, mimeType: true, updatedAt: true },
  });
  if (!asset) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(asset.data), {
    status: 200,
    headers: {
      "Content-Type": asset.mimeType,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
      "Last-Modified": asset.updatedAt.toUTCString(),
    },
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ patientId: string }> },
): Promise<NextResponse> {
  const { patientId } = await params;
  const defaultPath = `/admin/healthcare/patients/${patientId}?tab=profile`;
  let redirectPath = defaultPath;

  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return clinicalRedirect(request, "/login", "error", "Sign in is required.");
    }

    const canEdit =
      hasPermission(session.user, "healthcare.patients.patient.edit") ||
      hasPermission(session.user, "healthcare.patients.clinical-record.edit");
    if (!canEdit) {
      return clinicalRedirect(
        request,
        defaultPath,
        "error",
        "You do not have permission to update patient photos.",
      );
    }

    const existing = await db.patientProfile.findFirst({
      where: {
        AND: [
          { id: patientId },
          clinicalPatientAccessWhere(session.user, "healthcare.patients.patient.view"),
        ],
      },
      select: { id: true },
    });
    if (!existing) {
      return clinicalRedirect(
        request,
        "/admin/healthcare/patients",
        "error",
        "Patient record not found in your scope.",
      );
    }

    const form = await request.formData();
    const candidateReturnTo = safeReturnTo(form.get("returnTo"), defaultPath);
    if (candidateReturnTo.startsWith("/admin/healthcare/patients")) {
      redirectPath = candidateReturnTo;
    }

    const selection = await readPatientPhotoSelection(form);
    if (selection.action === "replace") {
      await savePatientPhoto(patientId, selection.image);
      await writeAuditLog({
        actorId: session.user.id,
        action: "UPDATE",
        department: "HEALTHCARE",
        targetType: "PatientPhoto",
        targetId: patientId,
        metadata: { action: "replace", mimeType: selection.image.mimeType, fileSize: selection.image.fileSize },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });
      return clinicalRedirect(request, redirectPath, "success", "Patient photo updated.");
    }

    if (selection.action === "remove") {
      await deletePatientPhoto(patientId);
      await writeAuditLog({
        actorId: session.user.id,
        action: "UPDATE",
        department: "HEALTHCARE",
        targetType: "PatientPhoto",
        targetId: patientId,
        metadata: { action: "remove" },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });
      return clinicalRedirect(request, redirectPath, "success", "Patient photo removed.");
    }

    return clinicalRedirect(request, redirectPath, "error", "Choose a JPG, PNG, or WEBP photo to upload.");
  } catch (error) {
    console.error("Patient photo update failed", error);
    const message =
      error instanceof ManagedImageError
        ? error.message
        : "Patient photo could not be updated.";
    return clinicalRedirect(request, redirectPath, "error", message);
  }
}
