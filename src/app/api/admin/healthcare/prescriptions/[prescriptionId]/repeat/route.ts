import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { clinicalErrorMessage, clinicalRedirect } from "@/lib/clinical/api";
import { repeatPrescriptionDraft } from "@/lib/clinical/service";
import { readRepeatPrescriptionForm } from "@/lib/clinical/validation";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ prescriptionId: string }> },
): Promise<NextResponse> {
  const { prescriptionId } = await params;
  const sourcePath = `/admin/healthcare/prescriptions/${prescriptionId}`;

  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return clinicalRedirect(request, "/login", "error", "Sign in is required.");
    if (!hasPermission(session.user, "healthcare.prescriptions.prescription.create")) {
      return clinicalRedirect(request, sourcePath, "error", "You do not have permission to repeat prescriptions.");
    }

    const { appointmentId } = readRepeatPrescriptionForm(await readForm(request));
    const prescription = await repeatPrescriptionDraft(session.user, prescriptionId, appointmentId);

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "HEALTHCARE",
      targetType: "Prescription",
      targetId: prescription.id,
      metadata: {
        repeatFromPrescriptionId: prescriptionId,
        appointmentId: prescription.appointmentId,
        patientId: prescription.patientId,
        version: prescription.version,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return clinicalRedirect(
      request,
      `/admin/healthcare/prescriptions/${prescription.id}`,
      "success",
      "Repeat prescription draft created for the selected appointment.",
    );
  } catch (error) {
    console.error("Repeat prescription creation failed", error);
    return clinicalRedirect(request, sourcePath, "error", clinicalErrorMessage(error, "Repeat prescription could not be created."));
  }
}
