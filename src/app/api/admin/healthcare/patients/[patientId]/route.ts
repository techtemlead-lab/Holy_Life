import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { clinicalPatientAccessWhere } from "@/lib/clinical/access";
import { clinicalRedirect } from "@/lib/clinical/api";
import {
  deletePatientPhoto,
  readPatientPhotoSelection,
  savePatientPhoto,
} from "@/lib/clinical/patient-photo";
import {
  normalizePatientProfileUpdate,
  PatientProfileValidationError,
} from "@/lib/clinical/patient-tabs";
import { db } from "@/lib/db";
import { ManagedImageError } from "@/lib/media/managed-image";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ patientId: string }> },
): Promise<NextResponse> {
  const { patientId } = await params;
  const path = `/admin/healthcare/patients/${patientId}?tab=profile`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return clinicalRedirect(request, "/login", "error", "Sign in is required.");

    const canEdit =
      hasPermission(session.user, "healthcare.patients.patient.edit") ||
      hasPermission(session.user, "healthcare.patients.clinical-record.edit");
    if (!canEdit) {
      return clinicalRedirect(request, path, "error", "You do not have permission to edit patient profiles.");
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
      return clinicalRedirect(request, "/admin/healthcare/patients", "error", "Patient record not found in your scope.");
    }

    const form = await request.formData();
    const data = normalizePatientProfileUpdate(form);
    const photoSelection = await readPatientPhotoSelection(form);

    await db.patientProfile.update({
      where: { id: patientId },
      data,
    });

    const updatedFields = Object.keys(data);
    if (photoSelection.action === "replace") {
      await savePatientPhoto(patientId, photoSelection.image);
      updatedFields.push("photo");
    } else if (photoSelection.action === "remove") {
      await deletePatientPhoto(patientId);
      updatedFields.push("photoRemoved");
    }

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "HEALTHCARE",
      targetType: "PatientProfile",
      targetId: patientId,
      metadata: { updatedFields },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return clinicalRedirect(request, path, "success", "Patient profile updated.");
  } catch (error) {
    console.error("Patient profile update failed", error);
    const message =
      error instanceof PatientProfileValidationError || error instanceof ManagedImageError
        ? error.message
        : "Patient profile could not be updated.";
    return clinicalRedirect(request, path, "error", message);
  }
}
