import { AppointmentStatus, Prisma } from "@/generated/prisma/client";
import {
  AppointmentsWorkspace,
  type AppointmentWorkspaceItem,
} from "@/components/clinical/appointments-workspace";
import { appointmentAccessWhere, doctorAccessWhere } from "@/lib/appointments/access";
import {
  dateInputToUtc,
  formatDisplayDate,
  formatDisplayTime,
  todayInDhaka,
} from "@/lib/appointments/time";
import { hasPermission, type AuthSession } from "@/lib/auth/session";
import { loadPatientPhotoVersions, patientPhotoUrl } from "@/lib/clinical/patient-photo";
import { db } from "@/lib/db";
import { canFinanceDomainAction } from "@/lib/finance/department-access";
import { paymentStatusLabel } from "@/lib/finance/status";

export type AppointmentListSearch = {
  status?: string;
  mode?: string;
  doctorId?: string;
  date?: string;
  q?: string;
  success?: string;
  error?: string;
};

const ACTIVE_QUEUE_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.PENDING,
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.CHECKED_IN,
  AppointmentStatus.IN_CONSULTATION,
];

function computeAgeLabel(dob: Date | null): string | null {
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

export async function AdminAppointmentList({
  params,
  preset,
  session,
}: {
  params: AppointmentListSearch;
  preset?: "all" | "pending" | "today";
  session: AuthSession;
}) {
  const today = todayInDhaka();
  const statusValues = [
    "PENDING",
    "CONFIRMED",
    "CHECKED_IN",
    "IN_CONSULTATION",
    "COMPLETED",
    "CANCELLED",
    "NO_SHOW",
  ] as const;
  const rawStatus = params.status?.trim().toUpperCase() ?? "";
  const showAllHistory = rawStatus === "ALL";
  const status = statusValues.includes(rawStatus as (typeof statusValues)[number])
    ? (rawStatus as (typeof statusValues)[number])
    : preset === "pending"
      ? AppointmentStatus.PENDING
      : undefined;
  const selectedDate = params.date || (preset === "today" ? today : "");
  const modeParam = params.mode?.trim().toUpperCase();
  const consultationMode =
    modeParam === "ONLINE" || modeParam === "OFFLINE" ? modeParam : undefined;
  const q = params.q?.trim().slice(0, 100) ?? "";

  const filters: Prisma.AppointmentWhereInput = {};
  if (status) {
    filters.status = status;
  } else if (!showAllHistory) {
    filters.status = { in: ACTIVE_QUEUE_STATUSES };
  }
  if (consultationMode) filters.consultationMode = consultationMode;
  if (params.doctorId) filters.doctorId = params.doctorId;
  if (selectedDate) filters.appointmentDate = dateInputToUtc(selectedDate);
  if (q) {
    const normalizedTrx = q.replace(/\s+/g, "").toUpperCase();
    const matchedPaymentAccounts = await db.paymentAccount.findMany({
      where: {
        domain: "HEALTHCARE",
        referenceType: "Appointment",
        transactions: {
          some: {
            OR: [
              { transactionReference: { contains: q, mode: "insensitive" } },
              { normalizedTransactionReference: { contains: normalizedTrx } },
              { note: { contains: q, mode: "insensitive" } },
            ],
          },
        },
      },
      select: { referenceId: true },
      take: 100,
    });
    const matchedApptIds = matchedPaymentAccounts.map((acc) => acc.referenceId);

    filters.OR = [
      { code: { contains: q, mode: "insensitive" } },
      { patientName: { contains: q, mode: "insensitive" } },
      { patientPhone: { contains: q } },
      ...(matchedApptIds.length > 0 ? [{ id: { in: matchedApptIds } }] : []),
    ];
  }

  const basePath =
    preset === "all"
      ? "/admin/healthcare/appointments/all"
      : preset === "today"
        ? "/admin/healthcare/appointments/schedule"
        : preset === "pending"
          ? "/admin/healthcare/appointments/pending"
          : "/admin/healthcare/appointments";
  const returnQuery = new URLSearchParams();
  if (rawStatus) returnQuery.set("status", rawStatus);
  if (consultationMode) returnQuery.set("mode", consultationMode);
  if (params.doctorId) returnQuery.set("doctorId", params.doctorId);
  if (params.date) returnQuery.set("date", params.date);
  if (q) returnQuery.set("q", q);
  const queueReturnTo = returnQuery.toString() ? `${basePath}?${returnQuery.toString()}` : basePath;

  const scopeWhere = appointmentAccessWhere(session.user);
  const where: Prisma.AppointmentWhereInput = { AND: [scopeWhere, filters] };

  const [rawAppointments, doctors, todayCounts, scopePendingCount] = await Promise.all([
    db.appointment.findMany({
      where,
      include: {
        doctor: { select: { id: true, name: true, userId: true } },
        department: { select: { name: true } },
        clinicalEncounter: { select: { symptoms: true } },
        prescriptions: {
          orderBy: { version: "desc" },
          take: 1,
          select: { id: true, code: true, status: true, version: true },
        },
        patient: {
          include: {
            clinicalProfile: {
              select: {
                diabetesStatus: true,
                hypertensionStatus: true,
                chronicConditions: true,
                currentMedications: true,
              },
            },
            vitals: {
              orderBy: { recordedAt: "desc" },
              take: 1,
            },
            prescriptions: {
              orderBy: [{ createdAt: "desc" }, { version: "desc" }],
              take: 4,
              include: {
                doctor: { select: { name: true } },
                items: {
                  orderBy: { sortOrder: "asc" },
                  take: 3,
                  select: { medicineName: true, strength: true },
                },
                _count: { select: { items: true } },
              },
            },
            _count: { select: { appointments: true, prescriptions: true } },
          },
        },
      },
      orderBy: [{ appointmentDate: "desc" }, { startTime: "asc" }],
      take: 200,
    }),
    db.doctorProfile.findMany({
      where: {
        AND: [
          doctorAccessWhere(session.user, "healthcare.appointments.appointment.view"),
          { status: { not: "ARCHIVED" } },
        ],
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    db.appointment.groupBy({
      where: { AND: [scopeWhere, { appointmentDate: dateInputToUtc(today) }] },
      by: ["status"],
      _count: { _all: true },
    }),
    db.appointment.count({
      where: { AND: [scopeWhere, { status: AppointmentStatus.PENDING }] },
    }),
  ]);

  const appointmentIds = rawAppointments.map((item) => item.id);
  const patientIds = Array.from(new Set(rawAppointments.map((item) => item.patient.id)));

  const [paymentAccounts, photoVersions] = await Promise.all([
    appointmentIds.length
      ? db.paymentAccount.findMany({
          where: { referenceType: "Appointment", referenceId: { in: appointmentIds } },
          select: {
            id: true,
            referenceId: true,
            amountDue: true,
            paidAmount: true,
            refundedAmount: true,
            status: true,
            transactions: {
              where: { type: "PAYMENT" },
              orderBy: { createdAt: "desc" },
              take: 5,
              select: {
                id: true,
                code: true,
                amount: true,
                method: true,
                status: true,
                transactionReference: true,
                note: true,
                createdAt: true,
              },
            },
          },
        })
      : Promise.resolve([]),
    patientIds.length ? loadPatientPhotoVersions(patientIds) : Promise.resolve(new Map<string, number>()),
  ]);

  const paymentByAppt = new Map(paymentAccounts.map((acc) => [acc.referenceId, acc]));
  const hasHealthcareVerify = canFinanceDomainAction(session.user, "HEALTHCARE", "verify");
  const hasHealthcareRecord = canFinanceDomainAction(session.user, "HEALTHCARE", "record");

  const items: AppointmentWorkspaceItem[] = rawAppointments.map((appt) => {
    const account = paymentByAppt.get(appt.id);
    const isAssignedDoctor = Boolean(appt.doctor.userId && appt.doctor.userId === session.user.id);
    const fee = Number(appt.fee);
    const amountPaid = account ? Number(account.paidAmount) : appt.paymentStatus === "PAID" ? fee : 0;
    const balanceDue = account
      ? Math.max(0, Number(account.amountDue) - Number(account.paidAmount))
      : Math.max(0, fee - amountPaid);
    const pendingTx = account?.transactions.find((t) => t.status === "PENDING") ?? null;
    const refTx =
      pendingTx ??
      account?.transactions.find((t) => Boolean(t.transactionReference)) ??
      null;
    const latestSubmission = refTx
      ? {
          id: refTx.id,
          code: refTx.code,
          amount: Number(refTx.amount),
          methodLabel: refTx.method ? paymentStatusLabel(refTx.method) : "Manual",
          transactionReference: refTx.transactionReference,
          note: refTx.note,
          status: refTx.status,
        }
      : null;
    const latestVital = appt.patient.vitals[0] ?? null;
    const photoVersion = photoVersions.get(appt.patient.id);

    return {
      id: appt.id,
      code: appt.code,
      status: appt.status,
      consultationMode: appt.consultationMode,
      serialNumber: appt.serialNumber,
      dateLabel: formatDisplayDate(appt.appointmentDate),
      timeLabel: `${formatDisplayTime(appt.startTime)}–${formatDisplayTime(appt.endTime)}`,
      serviceType: appt.serviceType,
      reason: appt.reason,
      symptoms: appt.clinicalEncounter?.symptoms ?? null,
      doctorId: appt.doctorId,
      doctorName: appt.doctor.name,
      departmentName: appt.department.name,
      meetingUrl: appt.meetingUrl,
      payment: {
        accountId: account?.id ?? null,
        fee,
        amountPaid,
        balanceDue,
        status: appt.paymentStatus,
        pendingVerification: Boolean(pendingTx),
        canVerify: hasHealthcareVerify || isAssignedDoctor,
        canRecord: hasHealthcareRecord || isAssignedDoctor,
        latestSubmission,
      },
      prescription: appt.prescriptions[0] ?? null,
      patient: {
        id: appt.patient.id,
        name: appt.patient.name,
        patientCode: appt.patient.patientCode,
        phone: appt.patient.phone,
        photoUrl: photoVersion ? patientPhotoUrl(appt.patient.id, photoVersion) : null,
        portalLinked: Boolean(appt.patient.userId),
        ageLabel: computeAgeLabel(appt.patient.dateOfBirth),
        genderLabel: formatGenderShort(appt.patient.gender),
        bloodGroup: appt.patient.bloodGroup,
        allergies: appt.patient.allergies,
        hasAllergyAlert: hasRecordedAllergies(appt.patient.allergies),
        diabetesStatus: appt.patient.clinicalProfile?.diabetesStatus ?? "UNKNOWN",
        hypertensionStatus: appt.patient.clinicalProfile?.hypertensionStatus ?? "UNKNOWN",
        chronicConditions: appt.patient.clinicalProfile?.chronicConditions ?? null,
        currentMedications: appt.patient.clinicalProfile?.currentMedications ?? null,
        totalVisits: appt.patient._count.appointments,
        totalPrescriptions: appt.patient._count.prescriptions,
        latestVitals: latestVital
          ? {
              recordedAtLabel: formatDisplayDate(latestVital.recordedAt),
              bp:
                latestVital.systolicMmHg && latestVital.diastolicMmHg
                  ? `${latestVital.systolicMmHg}/${latestVital.diastolicMmHg}`
                  : null,
              pulseBpm: latestVital.pulseBpm,
              temperatureC: latestVital.temperatureC ? Number(latestVital.temperatureC) : null,
              weightKg: latestVital.weightKg ? Number(latestVital.weightKg) : null,
              bmi: latestVital.bmi ? Number(latestVital.bmi) : null,
              oxygenSaturation: latestVital.oxygenSaturation,
              bloodGlucoseMgDl: latestVital.bloodGlucoseMgDl ? Number(latestVital.bloodGlucoseMgDl) : null,
            }
          : null,
        recentPrescriptions: appt.patient.prescriptions.map((rx) => ({
          id: rx.id,
          code: rx.code,
          version: rx.version,
          status: rx.status,
          dateLabel: formatDisplayDate(rx.createdAt),
          doctorName: rx.doctor.name,
          diagnosis: rx.diagnosis,
          medicinePreviews: rx.items.map((m) =>
            [m.medicineName, m.strength].filter(Boolean).join(" "),
          ),
          medicineCount: rx._count.items,
        })),
      },
    };
  });

  const count = (value: string) => todayCounts.find((item) => item.status === value)?._count._all ?? 0;
  const activeQueue = count("PENDING") + count("CONFIRMED") + count("CHECKED_IN") + count("IN_CONSULTATION");
  const paidCount = items.filter((i) => i.payment.status === "PAID").length;
  const pendingVerificationCount = items.filter((i) => i.payment.pendingVerification).length;

  const queueHeading =
    status === "COMPLETED"
      ? "Completed appointments"
      : showAllHistory || status === "CANCELLED" || status === "NO_SHOW"
        ? "Appointment history"
        : preset === "pending"
          ? "Pending appointment requests"
          : "Active appointment queue";

  return (
    <AppointmentsWorkspace
      appointments={items}
      basePath={basePath}
      doctors={doctors}
      filters={{
        status: rawStatus,
        mode: consultationMode ?? "",
        doctorId: params.doctorId ?? "",
        date: selectedDate,
        q,
      }}
      flash={{ success: params.success, error: params.error }}
      preset={preset}
      queueHeading={queueHeading}
      queueReturnTo={queueReturnTo}
      stats={{
        todayQueue: activeQueue,
        pendingCount: scopePendingCount,
        paidCount,
        completedToday: count("COMPLETED"),
        pendingVerificationCount,
      }}
      permissions={{
        canConfirm: hasPermission(session.user, "healthcare.appointments.appointment.confirm"),
        canComplete: hasPermission(session.user, "healthcare.appointments.appointment.complete"),
        canCreateAppointment: hasPermission(session.user, "healthcare.appointments.appointment.create"),
        canCreatePrescription: hasPermission(session.user, "healthcare.prescriptions.prescription.create"),
        canViewClinical: hasPermission(session.user, "healthcare.patients.clinical-record.view"),
        canVerifyPayment: hasHealthcareVerify || items.some((i) => i.payment.canVerify),
      }}
    />
  );
}
