import { NextRequest } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { getCurrentSession } from "@/lib/auth/session";
import { buildPrescriptionPdf } from "@/lib/clinical/prescription-pdf";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ prescriptionId: string }> }): Promise<Response> {
  const session = await getCurrentSession();
  if (!session) return Response.json({ error: "Sign in is required." }, { status: 401 });

  const { prescriptionId } = await params;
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
  if (!prescription) return Response.json({ error: "Prescription not found." }, { status: 404 });

  await writeAuditLog({
    actorId: session.user.id,
    action: "VIEW_SENSITIVE_DATA",
    department: "HEALTHCARE",
    targetType: "OwnPrescriptionPdf",
    targetId: prescription.id,
    metadata: { code: prescription.code, version: prescription.version },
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
