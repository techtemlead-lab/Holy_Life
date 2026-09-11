import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { clinicalErrorMessage, clinicalRedirect } from "@/lib/clinical/api";
import {
  savePrescriptionLibraryEntry,
  togglePrescriptionLibraryEntry,
} from "@/lib/clinical/prescription-library";
import { readPrescriptionLibraryMutation } from "@/lib/clinical/validation";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const path = "/admin/healthcare/prescriptions/library";

  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return clinicalRedirect(request, "/login", "error", "Sign in is required.");
    if (!hasPermission(session.user, "healthcare.prescriptions.prescription.edit")) {
      return clinicalRedirect(request, "/admin/healthcare/prescriptions", "error", "You do not have permission to manage the prescription library.");
    }

    const input = readPrescriptionLibraryMutation(await readForm(request));
    const row = input.action === "toggle"
      ? await togglePrescriptionLibraryEntry(input)
      : await savePrescriptionLibraryEntry(input);

    await writeAuditLog({
      actorId: session.user.id,
      action: input.action === "create" ? "CREATE" : "UPDATE",
      department: "HEALTHCARE",
      targetType: `PrescriptionLibrary:${input.entity}`,
      targetId: row.id,
      metadata: { entity: input.entity, action: input.action },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return clinicalRedirect(
      request,
      path,
      "success",
      input.action === "create"
        ? "Prescription library entry created."
        : input.action === "update"
          ? "Prescription library entry updated."
          : "Prescription library status updated.",
    );
  } catch (error) {
    console.error("Prescription library update failed", error);
    return clinicalRedirect(request, path, "error", clinicalErrorMessage(error, "Prescription library could not be updated."));
  }
}
