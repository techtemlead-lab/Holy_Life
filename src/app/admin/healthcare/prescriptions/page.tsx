import {
  PrescriptionsWorkspace,
  type PrescriptionWorkspaceItem,
} from "@/components/clinical/prescriptions-workspace";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { formatDisplayDate } from "@/lib/appointments/time";
import { prescriptionAccessWhere } from "@/lib/clinical/access";
import { loadPatientPhotoVersions, patientPhotoUrl } from "@/lib/clinical/patient-photo";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function PrescriptionsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; doctorId?: string; success?: string; error?: string }>;
}) {
  const session = await requirePermission(
    "healthcare.prescriptions.prescription.view",
    "/admin/healthcare/prescriptions",
  );
  const params = await searchParams;
  const q = params.q?.trim().slice(0, 100) ?? "";
  const status = ["DRAFT", "SIGNED", "VOIDED"].includes(params.status ?? "")
    ? (params.status as "DRAFT" | "SIGNED" | "VOIDED")
    : undefined;
  const doctorId = params.doctorId ?? "";
  const where = {
    AND: [
      prescriptionAccessWhere(session.user),
      status ? { status } : {},
      q
        ? {
            OR: [
              { code: { contains: q, mode: "insensitive" as const } },
              { diagnosis: { contains: q, mode: "insensitive" as const } },
              { patient: { name: { contains: q, mode: "insensitive" as const } } },
              { patient: { phone: { contains: q } } },
              { doctor: { name: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {},
    ],
  };

  const [rawPrescriptions, total, signed, drafts] = await Promise.all([
    db.prescription.findMany({
      where,
      include: {
        patient: {
          select: { id: true, name: true, patientCode: true, phone: true, userId: true },
        },
        doctor: { select: { id: true, name: true, userId: true } },
        appointment: { select: { code: true, appointmentDate: true } },
        items: {
          orderBy: { sortOrder: "asc" },
          take: 3,
          select: { medicineName: true, strength: true },
        },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 300,
    }),
    db.prescription.count({ where: prescriptionAccessWhere(session.user) }),
    db.prescription.count({ where: { AND: [prescriptionAccessWhere(session.user), { status: "SIGNED" }] } }),
    db.prescription.count({ where: { AND: [prescriptionAccessWhere(session.user), { status: "DRAFT" }] } }),
  ]);

  const doctorMap = new Map<string, { id: string; name: string }>();
  for (const item of rawPrescriptions) {
    doctorMap.set(item.doctor.id, { id: item.doctor.id, name: item.doctor.name });
  }
  const doctorOptions = Array.from(doctorMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  const filtered = rawPrescriptions.filter((item) => !doctorId || item.doctor.id === doctorId);
  const patientIds = Array.from(new Set(filtered.map((item) => item.patient.id)));
  const photoVersions = patientIds.length
    ? await loadPatientPhotoVersions(patientIds)
    : new Map<string, number>();

  const canManageLibrary = hasPermission(session.user, "healthcare.prescriptions.prescription.edit");
  const canCreatePrescription = hasPermission(session.user, "healthcare.prescriptions.prescription.create");
  const canSignPermission = hasPermission(session.user, "healthcare.prescriptions.prescription.sign");

  const items: PrescriptionWorkspaceItem[] = filtered.map((rx) => {
    const photoVersion = photoVersions.get(rx.patient.id);
    return {
      id: rx.id,
      code: rx.code,
      version: rx.version,
      status: rx.status,
      diagnosis: rx.diagnosis,
      followUpLabel: rx.followUpDate ? formatDisplayDate(rx.followUpDate) : null,
      visitDateLabel: formatDisplayDate(rx.appointment.appointmentDate),
      appointmentCode: rx.appointment.code,
      doctorId: rx.doctor.id,
      doctorName: rx.doctor.name,
      medicineCount: rx._count.items,
      medicinePreviews: rx.items.map((m) =>
        [m.medicineName, m.strength].filter(Boolean).join(" "),
      ),
      canSignRow:
        canSignPermission && (session.user.isSuperAdmin || rx.doctor.userId === session.user.id),
      patient: {
        id: rx.patient.id,
        name: rx.patient.name,
        patientCode: rx.patient.patientCode,
        phone: rx.patient.phone,
        photoUrl: photoVersion ? patientPhotoUrl(rx.patient.id, photoVersion) : null,
        portalLinked: Boolean(rx.patient.userId),
      },
    };
  });

  return (
    <PrescriptionsWorkspace
      canCreatePrescription={canCreatePrescription}
      canManageLibrary={canManageLibrary}
      doctors={doctorOptions}
      filters={{ q, status: status ?? "", doctorId }}
      flash={{ success: params.success, error: params.error }}
      prescriptions={items}
      stats={{
        total,
        signed,
        drafts,
        listed: items.length,
      }}
    />
  );
}
