import type { PatientStatus, Prisma } from "@/generated/prisma/client";
import {
  PatientsWorkspace,
  type PatientWorkspaceItem,
} from "@/components/clinical/patients-workspace";
import { patientAccessWhere } from "@/lib/appointments/access";
import { formatDisplayDate } from "@/lib/appointments/time";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { loadPatientPhotoVersions, patientPhotoUrl } from "@/lib/clinical/patient-photo";
import { clinicalVisitWhere } from "@/lib/clinical/visits";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

function formatPatientAge(dob: Date | null): string | null {
  if (!dob) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const mDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  if (age < 0 || age > 130) return null;
  return `${age}y`;
}

function formatGenderShort(gender: string | null): string | null {
  if (gender === "MALE") return "Male";
  if (gender === "FEMALE") return "Female";
  if (gender === "OTHER") return "Other";
  return null;
}

function hasRecordedAllergies(value: string | null | undefined): boolean {
  const normalized = value?.trim().toLowerCase() ?? "";
  if (!normalized) return false;
  return !["none", "nil", "no", "n/a", "na", "not recorded", "none recorded"].includes(normalized);
}

export default async function PatientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; account?: string; success?: string; error?: string }>;
}) {
  const session = await requirePermission("healthcare.patients.patient.view", "/admin/healthcare/patients");
  const params = await searchParams;
  const canViewClinical = hasPermission(session.user, "healthcare.patients.clinical-record.view");
  const canCreatePrescription = hasPermission(session.user, "healthcare.prescriptions.prescription.create");
  const canCreateAppointment = hasPermission(session.user, "healthcare.appointments.appointment.create");
  const q = params.q?.trim().slice(0, 100) ?? "";
  const rawStatus = params.status;
  const status: PatientStatus | undefined =
    rawStatus === "ACTIVE" || rawStatus === "ARCHIVED" ? rawStatus : undefined;
  const account =
    params.account === "LINKED" || params.account === "UNLINKED" ? params.account : "";
  const accessWhere = patientAccessWhere(session.user);
  const patientFilters: Prisma.PatientProfileWhereInput[] = [accessWhere];

  if (status) {
    patientFilters.push({ status });
  }
  if (account === "LINKED") {
    patientFilters.push({ userId: { not: null } });
  } else if (account === "UNLINKED") {
    patientFilters.push({ userId: null });
  }
  if (q) {
    patientFilters.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { phone: { contains: q } },
        { patientCode: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  const patientWhere: Prisma.PatientProfileWhereInput = {
    AND: patientFilters,
  };

  const [rawPatients, totalActive, linkedActive] = await Promise.all([
    db.patientProfile.findMany({
      where: patientWhere,
      include: {
        user: { select: { emailVerifiedAt: true, phoneVerifiedAt: true } },
        clinicalProfile: { select: { diabetesStatus: true, hypertensionStatus: true } },
        vitals: {
          orderBy: { recordedAt: "desc" },
          take: 1,
          select: { systolicMmHg: true, diastolicMmHg: true, weightKg: true },
        },
        appointments: {
          where: clinicalVisitWhere,
          orderBy: [{ appointmentDate: "desc" }, { startTime: "desc" }],
          take: 1,
          select: { id: true, appointmentDate: true, consultationMode: true },
        },
        _count: { select: { appointments: true, prescriptions: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 300,
    }),
    db.patientProfile.count({ where: { AND: [accessWhere, { status: "ACTIVE" }] } }),
    db.patientProfile.count({ where: { AND: [accessWhere, { userId: { not: null }, status: "ACTIVE" }] } }),
  ]);

  const photoVersions = await loadPatientPhotoVersions(rawPatients.map((patient) => patient.id));

  const items: PatientWorkspaceItem[] = rawPatients.map((patient) => {
    const version = photoVersions.get(patient.id);
    const lastVisit = patient.appointments[0] ?? null;
    const latestVital = patient.vitals[0] ?? null;
    const dm = patient.clinicalProfile?.diabetesStatus ?? "UNKNOWN";
    const htn = patient.clinicalProfile?.hypertensionStatus ?? "UNKNOWN";

    return {
      id: patient.id,
      name: patient.name,
      patientCode: patient.patientCode,
      phone: patient.phone,
      email: patient.email,
      status: patient.status,
      photoUrl: version ? patientPhotoUrl(patient.id, version) : null,
      portalLinked: Boolean(patient.userId),
      portalVerified: Boolean(patient.user?.emailVerifiedAt || patient.user?.phoneVerifiedAt),
      ageLabel: formatPatientAge(patient.dateOfBirth),
      genderLabel: formatGenderShort(patient.gender),
      bloodGroup: patient.bloodGroup,
      allergies: patient.allergies,
      hasAllergyAlert: hasRecordedAllergies(patient.allergies),
      diabetesStatus: dm,
      hypertensionStatus: htn,
      lastVisitLabel: lastVisit ? formatDisplayDate(lastVisit.appointmentDate) : null,
      lastVisitMode: lastVisit?.consultationMode ?? null,
      latestBp:
        latestVital?.systolicMmHg && latestVital?.diastolicMmHg
          ? `${latestVital.systolicMmHg}/${latestVital.diastolicMmHg}`
          : null,
      latestWeightKg: latestVital?.weightKg ? Number(latestVital.weightKg) : null,
      appointmentCount: patient._count.appointments,
      prescriptionCount: patient._count.prescriptions,
      writeRxHref: lastVisit
        ? `/admin/healthcare/prescriptions/library?appointmentId=${encodeURIComponent(lastVisit.id)}`
        : "/admin/healthcare/prescriptions/library",
    };
  });

  const alertCount = items.filter(
    (p) =>
      p.hasAllergyAlert ||
      p.diabetesStatus === "YES" ||
      p.diabetesStatus === "CONTROLLED" ||
      p.hypertensionStatus === "YES" ||
      p.hypertensionStatus === "CONTROLLED",
  ).length;
  const totalPrescriptions = items.reduce((sum, p) => sum + p.prescriptionCount, 0);

  return (
    <PatientsWorkspace
      canCreateAppointment={canCreateAppointment}
      canCreatePrescription={canCreatePrescription}
      canViewClinical={canViewClinical}
      filters={{ q, status: status ?? "", account }}
      flash={{ success: params.success, error: params.error }}
      patients={items}
      stats={{
        totalActive,
        linkedActive,
        alertCount,
        totalPrescriptions,
      }}
    />
  );
}
