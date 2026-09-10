import { NextRequest } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { buildPrescriptionPdf } from "@/lib/clinical/prescription-pdf";
import { getAdminPrescription } from "@/lib/clinical/queries";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ prescriptionId: string }> }): Promise<Response> {
  const session = await getCurrentSession();
  if (!session) return Response.json({ error: "Sign in is required." }, { status: 401 });
  if (!hasPermission(session.user, "healthcare.prescriptions.prescription.print")) {
    return Response.json({ error: "Prescription download permission is required." }, { status: 403 });
  }

  const { prescriptionId } = await params;
  const prescription = await getAdminPrescription(session.user, prescriptionId);
  if (!prescription) return Response.json({ error: "Prescription not found." }, { status: 404 });

  await writeAuditLog({
    actorId: session.user.id,
    action: "VIEW_SENSITIVE_DATA",
    department: "HEALTHCARE",
    targetType: "PrescriptionPdf",
    targetId: prescription.id,
    metadata: { code: prescription.code, version: prescription.version, status: prescription.status },
  });

  const pdf = buildPrescriptionPdf(prescription);
  return new Response(pdf, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${prescription.code}-v${prescription.version}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
