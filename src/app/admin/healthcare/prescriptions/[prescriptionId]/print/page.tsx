import { notFound } from "next/navigation";
import { PrescriptionPrintView } from "@/components/clinical/prescription-print-view";
import { writeAuditLog } from "@/lib/auth/audit";
import { requirePermission } from "@/lib/auth/authorization";
import { buildPrescriptionPrintViewData } from "@/lib/clinical/prescription-print-data";
import { getDoctorPrescriptionLogoUrl } from "@/lib/clinical/prescription-logo";
import { getAdminPrescription } from "@/lib/clinical/queries";
import { prescriptionStatusLabel } from "@/lib/clinical/status";

export const dynamic = "force-dynamic";

export default async function PrescriptionPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ prescriptionId: string }>;
  searchParams: Promise<{ autoPrint?: string }>;
}) {
  const session = await requirePermission(
    "healthcare.prescriptions.prescription.print",
    "/admin/healthcare/prescriptions",
  );
  const [{ prescriptionId }, query] = await Promise.all([params, searchParams]);
  const prescription = await getAdminPrescription(session.user, prescriptionId);
  if (!prescription) notFound();

  await writeAuditLog({
    actorId: session.user.id,
    action: "VIEW_SENSITIVE_DATA",
    department: "HEALTHCARE",
    targetType: "PrescriptionPrint",
    targetId: prescription.id,
    metadata: { status: prescription.status, version: prescription.version },
  });

  const logoUrl = await getDoctorPrescriptionLogoUrl(prescription.doctorId);

  return (
    <PrescriptionPrintView
      autoPrint={query.autoPrint === "1"}
      backHref={`/admin/healthcare/prescriptions/${prescription.id}`}
      pdfHref={`/api/admin/healthcare/prescriptions/${prescription.id}/pdf`}
      prescription={buildPrescriptionPrintViewData(prescription, { logoUrl })}
      sectionLabels={{
        investigation: "Investigation advice",
        lifestyle: "Lifestyle advice",
        diet: "Diet advice",
        exercise: "Exercise advice",
      }}
      statusLabel={prescriptionStatusLabel(prescription.status)}
    />
  );
}
