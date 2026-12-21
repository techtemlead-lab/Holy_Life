import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { clinicalErrorMessage, clinicalRedirect } from "@/lib/clinical/api";
import { signPrescription } from "@/lib/clinical/service";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";

function safeReturnTo(raw: FormDataEntryValue | null, fallback: string): string {
  const value = String(raw ?? "").trim();
  if (
    value.startsWith("/admin/healthcare/prescriptions") &&
    !value.startsWith("//") &&
    !value.includes("\r") &&
    !value.includes("\n")
  ) {
    return value;
  }
  return fallback;
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ prescriptionId: string }> }): Promise<NextResponse> {
  const { prescriptionId } = await params;
  const fallback = `/admin/healthcare/prescriptions/${prescriptionId}`;
  let path = fallback;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return clinicalRedirect(request, "/login", "error", "Sign in is required.");
    if (!hasPermission(session.user, "healthcare.prescriptions.prescription.sign")) {
      return clinicalRedirect(request, path, "error", "You do not have permission to sign prescriptions.");
    }
    const form = await readForm(request).catch(() => null);
    path = safeReturnTo(form?.get("returnTo") ?? null, fallback);

    const prescription = await signPrescription(session.user, prescriptionId);
    await writeAuditLog({
      actorId: session.user.id,
      action: "VERIFY",
      department: "HEALTHCARE",
      targetType: "Prescription",
      targetId: prescription.id,
      metadata: { version: prescription.version, status: prescription.status },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    const [linked, doctor] = await Promise.all([
      db.patientProfile.findUnique({ where: { id: prescription.patientId }, select: { userId: true } }),
      db.doctorProfile.findUnique({ where: { id: prescription.doctorId }, select: { name: true } }),
    ]);
    await createDashboardNotification({
      userId: linked?.userId,
      dedupeKey: `prescription:${prescription.id}:signed`,
      kind: "SUCCESS",
      department: "HEALTHCARE",
      title: "New prescription available",
      message: `${prescription.code} from ${doctor?.name ?? "your doctor"} is ready in your dashboard.`,
      href: `/dashboard/healthcare/prescriptions/${prescription.id}`,
    });
    revalidatePath("/dashboard/healthcare/prescriptions");
    revalidatePath("/admin/healthcare/prescriptions");
    revalidatePath(`/admin/healthcare/patients/${prescription.patientId}`);
    return clinicalRedirect(request, path, "success", "Prescription signed and published to patient dashboard.");
  } catch (error) {
    console.error("Prescription signing failed", error);
    return clinicalRedirect(request, path, "error", clinicalErrorMessage(error, "Prescription could not be signed."));
  }
}
