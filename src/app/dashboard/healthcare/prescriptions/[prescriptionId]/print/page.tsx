import { notFound } from "next/navigation";
import { PrescriptionPrintView } from "@/components/clinical/prescription-print-view";
import { writeAuditLog } from "@/lib/auth/audit";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { buildPrescriptionPrintViewData } from "@/lib/clinical/prescription-print-data";
import { getDoctorPrescriptionLogoUrl } from "@/lib/clinical/prescription-logo";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function DashboardPrescriptionPrint({
  params,
  searchParams,
}: {
  params: Promise<{ prescriptionId: string }>;
  searchParams: Promise<{ autoPrint?: string }>;
}) {
  const session = await requireAuthenticatedSession("/dashboard/healthcare/prescriptions");
  const [{ prescriptionId }, query] = await Promise.all([params, searchParams]);

  const prescription = await db.prescription.findFirst({
    where: { id: prescriptionId, status: "SIGNED", patient: { userId: session.user.id } },
    include: {
      patient: true,
      doctor: {
        include: {
          department: true,
          schedules: {
            where: { isActive: true },
            select: { startTime: true, endTime: true },
            orderBy: { startTime: "asc" },
            take: 6,
          },
        },
      },
      appointment: {
        include: {
          clinicalEncounter: {
            select: { symptoms: true, clinicalNotes: true },
          },
        },
      },
      items: { orderBy: { sortOrder: "asc" } },
      signedBy: { select: { name: true } },
    },
  });
  if (!prescription) notFound();

  await writeAuditLog({
    actorId: session.user.id,
    action: "VIEW_SENSITIVE_DATA",
    department: "HEALTHCARE",
    targetType: "OwnPrescriptionPrint",
    targetId: prescription.id,
    metadata: { version: prescription.version },
  });

  const logoUrl = await getDoctorPrescriptionLogoUrl(prescription.doctorId);

  return (
    <PrescriptionPrintView
      autoPrint={query.autoPrint === "1"}
      backHref={`/dashboard/healthcare/prescriptions/${prescription.id}`}
      pdfHref={`/api/dashboard/healthcare/prescriptions/${prescription.id}/pdf`}
      prescription={buildPrescriptionPrintViewData(prescription, { logoUrl })}
      sectionLabels={{
        investigation: "Investigation advice",
        lifestyle: "Lifestyle advice",
        diet: "Diet advice",
        exercise: "Exercise advice",
      }}
    />
  );
}
