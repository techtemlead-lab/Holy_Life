import { NextRequest } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import {
  getDoctorPrescriptionLogoUrl,
  loadPrescriptionLogoAsset,
} from "@/lib/clinical/prescription-logo";
import { buildPrescriptionPdf } from "@/lib/clinical/prescription-pdf";
import { normalizePrescriptionTemplate } from "@/lib/clinical/prescription-templates";
import { getAdminPrescription } from "@/lib/clinical/queries";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ prescriptionId: string }> }): Promise<Response> {
  const session = await getCurrentSession();
  if (!session) return Response.json({ error: "Sign in is required." }, { status: 401 });
  if (!hasPermission(session.user, "healthcare.prescriptions.prescription.print")) {
    return Response.json({ error: "Prescription download permission is required." }, { status: 403 });
  }

  const { prescriptionId } = await params;
  const prescription = await getAdminPrescription(session.user, prescriptionId);
  if (!prescription) return Response.json({ error: "Prescription not found." }, { status: 404 });

  const requestedTemplate = request.nextUrl.searchParams.get("template");
  const templateKey = requestedTemplate
    ? normalizePrescriptionTemplate(requestedTemplate)
    : prescription.templateKey;

  await writeAuditLog({
    actorId: session.user.id,
    action: "VIEW_SENSITIVE_DATA",
    department: "HEALTHCARE",
    targetType: "PrescriptionPdf",
    targetId: prescription.id,
    metadata: { code: prescription.code, version: prescription.version, status: prescription.status, templateKey },
  });

  const logoUrl = await getDoctorPrescriptionLogoUrl(prescription.doctorId);
  const customLogoAsset = await loadPrescriptionLogoAsset(logoUrl);
  const pdf = buildPrescriptionPdf({ ...prescription, templateKey, customLogoAsset });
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
