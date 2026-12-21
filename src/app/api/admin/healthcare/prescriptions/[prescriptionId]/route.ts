import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { clinicalErrorMessage, clinicalRedirect } from "@/lib/clinical/api";
import { signPrescription, updatePrescriptionDraft } from "@/lib/clinical/service";
import { readPrescriptionForm } from "@/lib/clinical/validation";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";

export async function POST(request: NextRequest, { params }: { params: Promise<{ prescriptionId: string }> }): Promise<NextResponse> {
  const { prescriptionId } = await params;
  const path = `/admin/healthcare/prescriptions/${prescriptionId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return clinicalRedirect(request, "/login", "error", "Sign in is required.");
    if (!hasPermission(session.user, "healthcare.prescriptions.prescription.edit")) {
      return clinicalRedirect(request, path, "error", "You do not have permission to edit prescriptions.");
    }
    const form = await readForm(request);
    const publishToPatient = String(form.get("publishToPatient") ?? "").trim() === "1";
    const prescription = await updatePrescriptionDraft(session.user, prescriptionId, readPrescriptionForm(form));
    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "HEALTHCARE",
      targetType: "Prescription",
      targetId: prescription.id,
      metadata: { version: prescription.version, publishToPatient },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    if (publishToPatient && hasPermission(session.user, "healthcare.prescriptions.prescription.sign")) {
      try {
        const signed = await signPrescription(session.user, prescription.id);
        await writeAuditLog({
          actorId: session.user.id,
          action: "VERIFY",
          department: "HEALTHCARE",
          targetType: "Prescription",
          targetId: signed.id,
          metadata: { version: signed.version, status: signed.status, publishedOnSave: true },
          ipAddress: clientIp(request),
          userAgent: userAgent(request),
        });
        const [linked, doctor] = await Promise.all([
          db.patientProfile.findUnique({ where: { id: signed.patientId }, select: { userId: true } }),
          db.doctorProfile.findUnique({ where: { id: signed.doctorId }, select: { name: true } }),
        ]);
        await createDashboardNotification({
          userId: linked?.userId,
          dedupeKey: `prescription:${signed.id}:signed`,
          kind: "SUCCESS",
          department: "HEALTHCARE",
          title: "New prescription available",
          message: `${signed.code} from ${doctor?.name ?? "your doctor"} is ready in your dashboard.`,
          href: `/dashboard/healthcare/prescriptions/${signed.id}`,
        });
        revalidatePath("/dashboard/healthcare/prescriptions");
        revalidatePath("/admin/healthcare/prescriptions");
        revalidatePath(`/admin/healthcare/patients/${prescription.patientId}`);
        return clinicalRedirect(
          request,
          path,
          "success",
          "Prescription updated and published to patient dashboard.",
        );
      } catch (signError) {
        console.error("Prescription auto-sign after update failed", signError);
        revalidatePath("/admin/healthcare/prescriptions");
        return clinicalRedirect(
          request,
          path,
          "success",
          "Prescription draft updated (sign manually to publish to the patient).",
        );
      }
    }

    revalidatePath("/admin/healthcare/prescriptions");
    return clinicalRedirect(request, path, "success", "Prescription draft updated.");
  } catch (error) {
    console.error("Prescription update failed", error);
    return clinicalRedirect(request, path, "error", clinicalErrorMessage(error, "Prescription could not be updated."));
  }
}
