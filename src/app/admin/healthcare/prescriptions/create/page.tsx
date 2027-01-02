import Link from "next/link";
import { notFound } from "next/navigation";
import { ClinicalFlash } from "@/components/clinical/clinical-flash";
import {
  DoctorPrescriptionPad,
  type PadAppointmentOption,
  type PadDoctorInfo,
} from "@/components/telemedicine/DoctorPrescriptionPad";
import { PrescriptionPadModalTrigger } from "@/components/telemedicine/PrescriptionPadModal";
import { ButtonLink } from "@/components/ui/panel-ui";
import { appointmentAccessWhere, patientAccessWhere } from "@/lib/appointments/access";
import {
  dateInputToUtc,
  formatDisplayDate,
  formatDisplayTime,
  todayInDhaka,
  utcDateToInput,
} from "@/lib/appointments/time";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { loadPrescriptionFormLibrary } from "@/lib/clinical/prescription-library";
import { getDoctorPrescriptionLogoUrl } from "@/lib/clinical/prescription-logo";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

function statusRank(status: string) {
  if (["CHECKED_IN", "IN_CONSULTATION", "COMPLETED"].includes(status)) return 0;
  if (status === "CONFIRMED") return 1;
  if (status === "PENDING") return 2;
  return 3;
}

function formatDoctorVisitingHours(
  schedules: Array<{ startTime: string; endTime: string }> | undefined,
): string {
  if (!schedules || schedules.length === 0) return "বিকাল ৩টা – রাত ৯টা";
  const earliest = schedules[0]?.startTime;
  const latest = schedules.reduce(
    (max, item) => (item.endTime > max ? item.endTime : max),
    schedules[0]?.endTime ?? "",
  );
  if (!earliest || !latest) return "বিকাল ৩টা – রাত ৯টা";
  return `${formatDisplayTime(earliest)} – ${formatDisplayTime(latest)}`;
}

export default async function CreatePrescriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ appointmentId?: string; patientId?: string; error?: string; success?: string }>;
}) {
  const session = await requirePermission(
    "healthcare.prescriptions.prescription.create",
    "/admin/healthcare/prescriptions",
  );
  const params = await searchParams;
  const patientId = params.patientId?.trim() || undefined;
  const canManageLibrary = hasPermission(session.user, "healthcare.prescriptions.prescription.edit");

  const [rawAppointments, library, doctorProfile] = await Promise.all([
    db.appointment.findMany({
      where: {
        AND: [
          appointmentAccessWhere(session.user, "healthcare.prescriptions.prescription.create"),
          patientId
            ? { patientId, patient: patientAccessWhere(session.user, "healthcare.prescriptions.prescription.create") }
            : {},
          { status: { in: ["CHECKED_IN", "IN_CONSULTATION", "COMPLETED", "CONFIRMED", "PENDING"] } },
        ],
      },
      include: {
        patient: true,
        doctor: true,
        clinicalEncounter: true,
        prescriptions: { select: { id: true } },
      },
      orderBy: [{ appointmentDate: "desc" }, { startTime: "desc" }],
      take: 100,
    }),
    loadPrescriptionFormLibrary(),
    db.doctorProfile.findFirst({
      where: { userId: session.user.id },
      select: {
        id: true,
        code: true,
        name: true,
        nameBn: true,
        designation: true,
        designationBn: true,
        qualifications: true,
        qualificationsBn: true,
        specialization: true,
        specializationBn: true,
        roomLabel: true,
        roomLabelBn: true,
        location: true,
        locationBn: true,
        phone: true,
        prescriptionTemplate: true,
        schedules: {
          where: { isActive: true },
          select: { startTime: true, endTime: true },
          orderBy: { startTime: "asc" },
          take: 6,
        },
      },
    }),
  ]);

  const padAppointments: PadAppointmentOption[] = rawAppointments
    .filter((appointment) => appointment.prescriptions.length === 0)
    .sort((a, b) => statusRank(a.status) - statusRank(b.status))
    .map((item) => ({
      id: item.id,
      code: item.code,
      status: item.status,
      appointmentDateLabel: formatDisplayDate(item.appointmentDate),
      patientId: item.patientId,
      patientName: item.patient.name,
      patientCode: item.patient.patientCode,
      patientGender: item.patient.gender,
      patientDobIso: item.patient.dateOfBirth ? item.patient.dateOfBirth.toISOString() : null,
      patientBloodGroup: item.patient.bloodGroup,
      patientAllergies: item.patient.allergies,
      patientAddress: item.patient.address ?? null,
      doctorCode: item.doctor.code,
      doctorName: item.doctor.name,
      doctorNameBn: item.doctor.nameBn,
      doctorDesignation: item.doctor.designation,
      doctorDesignationBn: item.doctor.designationBn,
      doctorQualifications: item.doctor.qualifications,
      doctorQualificationsBn: item.doctor.qualificationsBn,
      doctorSpecialization: item.doctor.specialization,
      doctorSpecializationBn: item.doctor.specializationBn,
      doctorRoom: item.doctor.roomLabel,
      doctorRoomBn: item.doctor.roomLabelBn,
      doctorLocation: item.doctor.location,
      doctorLocationBn: item.doctor.locationBn,
      doctorPhone: item.doctor.phone,
      encounterDiagnosis: item.clinicalEncounter?.diagnosis ?? null,
      encounterSymptoms: item.clinicalEncounter?.symptoms ?? null,
      encounterAdvice: item.clinicalEncounter?.advice ?? null,
      encounterNotes: item.clinicalEncounter?.clinicalNotes ?? null,
      encounterFollowUpDate: item.clinicalEncounter?.followUpDate
        ? utcDateToInput(item.clinicalEncounter.followUpDate)
        : null,
    }));

  if (params.appointmentId && !padAppointments.some((item) => item.id === params.appointmentId)) {
    notFound();
  }

  const customLogoUrl = await getDoctorPrescriptionLogoUrl(doctorProfile?.id);
  const defaultDoctor: PadDoctorInfo = {
    doctorId: doctorProfile?.id ?? null,
    code: doctorProfile?.code ?? null,
    name: doctorProfile?.name ?? session.user.name,
    nameBn: doctorProfile?.nameBn ?? null,
    designation: doctorProfile?.designation ?? null,
    designationBn: doctorProfile?.designationBn ?? null,
    qualifications: doctorProfile?.qualifications ?? null,
    qualificationsBn: doctorProfile?.qualificationsBn ?? null,
    specialization: doctorProfile?.specialization ?? null,
    specializationBn: doctorProfile?.specializationBn ?? null,
    roomLabel: doctorProfile?.roomLabel ?? null,
    roomLabelBn: doctorProfile?.roomLabelBn ?? null,
    location: doctorProfile?.location ?? null,
    locationBn: doctorProfile?.locationBn ?? null,
    phone: doctorProfile?.phone ?? null,
    visitingHours: formatDoctorVisitingHours(doctorProfile?.schedules),
    prescriptionTemplate: doctorProfile?.prescriptionTemplate ?? null,
    logoUrl: customLogoUrl,
  };

  const todayLabel = formatDisplayDate(dateInputToUtc(todayInDhaka()));
  const padReturnTo = "/admin/healthcare/prescriptions/create";

  return (
    <div className="content-stack doctor-workspace-page doctor-prescription-library doctor-prescription-editor">
      <ClinicalFlash error={params.error} success={params.success} />

      <div className="rx-pad-library-section">
        <DoctorPrescriptionPad
          appointments={padAppointments}
          canCreatePrescription
          defaultDoctor={defaultDoctor}
          initialAppointmentId={params.appointmentId}
          library={library}
          mode="create"
          returnTo={padReturnTo}
          sidebarMeta={
            <>
              <div className="rx-pad-rail-top-row">
                <nav aria-label="Breadcrumb" className="rx-pad-rail-breadcrumb">
                  <Link href="/admin">Admin</Link>
                  <span>/</span>
                  <Link href="/admin/healthcare/prescriptions">Rx</Link>
                  <span>/</span>
                  <strong>New</strong>
                </nav>
                <span className="rx-pad-rail-badge">New Rx</span>
              </div>
              <div className="rx-pad-rail-heading-row">
                <span aria-hidden="true" className="rx-pad-rail-icon-chip">
                  <svg fill="none" height="16" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="16">
                    <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
                    <rect height="4" rx="1" width="6" x="9" y="3" />
                    <path d="M12 11v6M9 14h6" />
                  </svg>
                </span>
                <div>
                  <h1 className="rx-pad-rail-title">New Prescription</h1>
                  <p className="rx-pad-rail-desc">A4 clinical notepad</p>
                </div>
              </div>
              <div className="rx-pad-rail-utility-row">
                <PrescriptionPadModalTrigger
                  appointments={padAppointments}
                  canCreatePrescription
                  defaultDoctor={defaultDoctor}
                  initialAppointmentId={params.appointmentId}
                  label="Fullscreen"
                  library={library}
                  returnTo={padReturnTo}
                  todayLabel={todayLabel}
                  variant="secondary"
                />
                <ButtonLink href="/admin/healthcare/prescriptions" icon="arrow-left" variant="secondary">
                  List
                </ButtonLink>
                {canManageLibrary ? (
                  <ButtonLink href="/admin/healthcare/prescriptions/library/manage" icon="book" variant="secondary">
                    Catalog
                  </ButtonLink>
                ) : null}
                <ButtonLink href="/admin/healthcare/prescriptions/compare" icon="reports" variant="secondary">
                  Compare
                </ButtonLink>
              </div>
            </>
          }
          title="Create prescription"
          todayLabel={todayLabel}
        />
      </div>
    </div>
  );
}
