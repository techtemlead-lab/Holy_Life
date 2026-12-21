import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { clinicalErrorMessage, clinicalRedirect } from "@/lib/clinical/api";
import { createPrescriptionDraft, signPrescription } from "@/lib/clinical/service";
import { readPrescriptionForm } from "@/lib/clinical/validation";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";

function safePrescriptionReturnTo(raw: FormDataEntryValue | null): string {
  const value = String(raw ?? "").trim();
  if (
    value.startsWith("/admin/healthcare/") &&
    !value.includes("//") &&
    !value.includes("\r") &&
    !value.includes("\n")
  ) {
    return value;
  }
  return "/admin/healthcare/prescriptions/create";
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let returnTo = "/admin/healthcare/prescriptions/create";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return clinicalRedirect(request, "/login", "error", "Sign in is required.");
    if (!hasPermission(session.user, "healthcare.prescriptions.prescription.create")) {
      return clinicalRedirect(
        request,
        "/admin/healthcare/prescriptions",
        "error",
        "You do not have permission to create prescriptions.",
      );
    }
    const form = await readForm(request);
    returnTo = safePrescriptionReturnTo(form.get("returnTo"));
    const autoCheckIn = String(form.get("autoCheckIn") ?? "").trim() === "1";
    const publishToPatient = String(form.get("publishToPatient") ?? "").trim() === "1";
    const prescription = await createPrescriptionDraft(session.user, readPrescriptionForm(form), {
      autoCheckIn,
    });
    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "HEALTHCARE",
      targetType: "Prescription",
      targetId: prescription.id,
      metadata: {
        appointmentId: prescription.appointmentId,
        patientId: prescription.patientId,
        version: prescription.version,
        autoCheckIn,
        publishToPatient,
      },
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
        revalidatePath("/admin/healthcare/appointments/all");
        return clinicalRedirect(
          request,
          `/admin/healthcare/prescriptions/${signed.id}`,
          "success",
          "Prescription saved and published to patient dashboard.",
        );
      } catch (signError) {
        console.error("Prescription auto-sign after create failed", signError);
        revalidatePath("/admin/healthcare/prescriptions");
        return clinicalRedirect(
          request,
          `/admin/healthcare/prescriptions/${prescription.id}`,
          "success",
          "Prescription draft saved (sign manually to publish to the patient).",
        );
      }
    }

    revalidatePath("/admin/healthcare/prescriptions");
    revalidatePath(`/admin/healthcare/patients/${prescription.patientId}`);
    return clinicalRedirect(
      request,
      `/admin/healthcare/prescriptions/${prescription.id}`,
      "success",
      "Prescription draft created.",
    );
  } catch (error) {
    console.error("Prescription creation failed", error);
    return clinicalRedirect(
      request,
      returnTo,
      "error",
      clinicalErrorMessage(error, "Prescription could not be created."),
    );
  }
}
