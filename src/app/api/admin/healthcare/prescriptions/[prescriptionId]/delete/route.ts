import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { clinicalErrorMessage, clinicalRedirect } from "@/lib/clinical/api";
import { deletePrescriptionDraft } from "@/lib/clinical/service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ prescriptionId: string }> },
): Promise<NextResponse> {
  const { prescriptionId } = await params;
  const detailPath = `/admin/healthcare/prescriptions/${prescriptionId}`;

  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return clinicalRedirect(request, "/login", "error", "Sign in is required.");
    if (!hasPermission(session.user, "healthcare.prescriptions.prescription.edit")) {
      return clinicalRedirect(
        request,
        detailPath,
        "error",
        "You do not have permission to delete prescription drafts.",
      );
    }

    const deleted = await deletePrescriptionDraft(session.user, prescriptionId);
    await writeAuditLog({
      actorId: session.user.id,
      action: "DELETE",
      department: "HEALTHCARE",
      targetType: "Prescription",
      targetId: deleted.id,
      metadata: {
        code: deleted.code,
        version: deleted.version,
        appointmentId: deleted.appointmentId,
        patientId: deleted.patientId,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return clinicalRedirect(
      request,
      "/admin/healthcare/prescriptions",
      "success",
      `Prescription draft ${deleted.code} deleted.`,
    );
  } catch (error) {
    console.error("Prescription draft deletion failed", error);
    return clinicalRedirect(
      request,
      detailPath,
      "error",
      clinicalErrorMessage(error, "Prescription draft could not be deleted."),
    );
  }
}
