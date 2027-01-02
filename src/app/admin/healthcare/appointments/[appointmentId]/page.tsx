import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  ArrowUpRight,
  Banknote,
  ChevronRight,
  ClipboardPlus,
  CreditCard,
  ExternalLink,
  FileText,
  MapPin,
  Printer,
  Users,
  Video,
} from "lucide-react";
import {
  AppointmentFlash,
  AppointmentStatusBadge,
  DoctorAvatar,
  SlotPicker,
} from "@/components/appointments/appointment-ui";
import {
  AppointmentStatusActions,
  EditMeetingLinkModal,
} from "@/components/appointments/appointment-status-actions";
import { StatusBadge } from "@/components/ui/panel-ui";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ManualPaymentReviewCard } from "@/components/finance/manual-payment-review-card";
import { ConsultationRecordingsCard } from "@/components/consultation/consultation-recordings-card";
import { ClinicalStatStrip } from "@/components/clinical/doctor-ui";
import { WhatsAppQuickButton } from "@/components/messaging/whatsapp-quick-button";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { canFinanceDomainAction, paymentWorkspacePath } from "@/lib/finance/department-access";
import { appointmentAccessWhere } from "@/lib/appointments/access";
import { getDoctorAvailability } from "@/lib/appointments/queries";
import {
  availableAppointmentTransitions,
  appointmentStatusLabel,
  requiredPermissionForAppointmentStatus,
} from "@/lib/appointments/status";
import {
  formatDisplayDate,
  formatDisplayTime,
  utcDateToInput,
} from "@/lib/appointments/time";
import { meetingPlatformLabel } from "@/lib/appointments/validation";
import { canViewerDeleteRecording } from "@/lib/consultation/recordings";
import {
  isDoctorRecordingAllowed,
  listVisibleAppointmentRecordings,
} from "@/lib/consultation/recordings-service";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const CLINICAL_EDITABLE_STATUSES = ["CHECKED_IN", "IN_CONSULTATION", "COMPLETED"] as const;

function paymentPillClass(status: string): string {
  switch (status) {
    case "PAID":
      return "border-emerald-200/90 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200";
    case "PARTIAL":
      return "border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200";
    case "REFUNDED":
      return "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300";
    default:
      return "border-rose-200/90 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200";
  }
}

function formatBdt(amount: number): string {
  return `৳${Number(amount || 0).toLocaleString("en-BD", { maximumFractionDigits: 0 })}`;
}

export default async function AppointmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ appointmentId: string }>;
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  const session = await requirePermission(
    "healthcare.appointments.appointment.view",
    "/admin/healthcare/appointments",
  );
  const canViewFinance = canFinanceDomainAction(session.user, "HEALTHCARE", "view");
  const canVerifyFinance = canFinanceDomainAction(session.user, "HEALTHCARE", "verify");
  const canViewClinical = hasPermission(session.user, "healthcare.patients.clinical-record.view");
  const canEditClinical = hasPermission(session.user, "healthcare.patients.clinical-record.edit");
  const canCreatePrescription = hasPermission(
    session.user,
    "healthcare.prescriptions.prescription.create",
  );
  const [{ appointmentId }, query] = await Promise.all([params, searchParams]);
  const appointment = await db.appointment.findFirst({
    where: { AND: [{ id: appointmentId }, appointmentAccessWhere(session.user)] },
    include: {
      doctor: { include: { department: true } },
      patient: true,
      clinicalEncounter: true,
      prescriptions: {
        orderBy: { version: "desc" },
        take: 1,
        select: { id: true, code: true, status: true, version: true },
      },
      createdBy: { select: { name: true } },
      updatedBy: { select: { name: true } },
    },
  });
  if (!appointment) notFound();

  const canRescheduleAppointment = hasPermission(
    session.user,
    "healthcare.appointments.appointment.reschedule",
  );
  const canEditAppointment = hasPermission(
    session.user,
    "healthcare.appointments.appointment.edit",
  );
  const transitions = availableAppointmentTransitions(appointment.status).filter((nextStatus) =>
    hasPermission(session.user, requiredPermissionForAppointmentStatus(nextStatus)),
  );
  const finalStatus = ["COMPLETED", "CANCELLED", "NO_SHOW"].includes(appointment.status);
  const rescheduleAllowed = appointment.status === "PENDING" || appointment.status === "CONFIRMED";
  const isOnlineAppointment = appointment.consultationMode === "ONLINE";
  const meetingPlatform = meetingPlatformLabel(appointment.meetingUrl);
  const clinicalVisitStarted = CLINICAL_EDITABLE_STATUSES.includes(
    appointment.status as (typeof CLINICAL_EDITABLE_STATUSES)[number],
  );
  const clinicalFormEditable = canEditClinical && clinicalVisitStarted;
  const isAssignedDoctor = Boolean(
    appointment.doctor.userId && appointment.doctor.userId === session.user.id,
  );
  const canViewPaymentPanel = canViewFinance || isAssignedDoctor;
  const canVerifyPayment = canVerifyFinance || isAssignedDoctor;
  const canRecordPayment =
    (canFinanceDomainAction(session.user, "HEALTHCARE", "record") || isAssignedDoctor) &&
    appointment.status !== "CANCELLED";
  const rescheduleDate = utcDateToInput(appointment.appointmentDate);
  const [availability, paymentAccount, doctorRecordingEnabled, visibleRecordings] = await Promise.all([
    rescheduleAllowed ? getDoctorAvailability(appointment.doctorId, rescheduleDate) : Promise.resolve(null),
    canViewPaymentPanel
      ? db.paymentAccount.findUnique({
          where: {
            domain_referenceType_referenceId: {
              domain: "HEALTHCARE",
              referenceType: "Appointment",
              referenceId: appointment.id,
            },
          },
          select: {
            id: true,
            currency: true,
            amountDue: true,
            paidAmount: true,
            status: true,
            transactions: {
              where: { type: "PAYMENT" },
              orderBy: { createdAt: "desc" },
              take: 10,
              select: {
                id: true,
                code: true,
                amount: true,
                method: true,
                status: true,
                transactionReference: true,
                note: true,
                createdAt: true,
                verifiedAt: true,
              },
            },
          },
        })
      : Promise.resolve(null),
    isOnlineAppointment ? isDoctorRecordingAllowed(appointment.doctorId) : Promise.resolve(false),
    isOnlineAppointment
      ? listVisibleAppointmentRecordings(appointment.id, {
          userId: session.user.id,
          role: "doctor",
        })
      : Promise.resolve([]),
  ]);

  const recordingItems = visibleRecordings.map((item) => ({
    ...item,
    canDelete: canViewerDeleteRecording(item, {
      userId: session.user.id,
      isSuperAdmin: session.user.isSuperAdmin,
    }),
  }));

  const totalFee = paymentAccount ? Number(paymentAccount.amountDue) : Number(appointment.fee);
  const paidAmount = paymentAccount
    ? Number(paymentAccount.paidAmount)
    : appointment.paymentStatus === "PAID"
      ? Number(appointment.fee)
      : 0;
  const paymentBalanceDue = Math.max(0, totalFee - paidAmount);

  const patientInitials = appointment.patientName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="clinical-workflow-page clinical-appointment-detail-page doctor-workspace-page doctor-appointment-detail w-full space-y-5 pb-12">
      {/* Clean Flat Header */}
      <header className="rounded-2xl border border-border/75 bg-card p-5 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
              <Link className="transition hover:text-foreground" href="/admin">
                Admin
              </Link>
              <ChevronRight className="size-3 text-muted-foreground/60" />
              <Link className="transition hover:text-foreground" href="/admin/healthcare/appointments/all">
                Appointments
              </Link>
              <ChevronRight className="size-3 text-muted-foreground/60" />
              <span className="font-mono font-medium text-foreground">{appointment.code}</span>
            </nav>

            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
                {appointment.code}
              </h1>
              <AppointmentStatusBadge status={appointment.status} />
              <Badge
                className={
                  isOnlineAppointment
                    ? "border-sky-200/90 bg-sky-50 text-[11px] font-semibold text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200"
                    : "border-emerald-200/90 bg-emerald-50 text-[11px] font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                }
                variant="outline"
              >
                {isOnlineAppointment ? <Video className="mr-1 size-3" /> : <MapPin className="mr-1 size-3" />}
                {isOnlineAppointment ? "Online Video" : "Offline Chamber"}
              </Badge>
              <Badge className={`text-[11px] font-semibold ${paymentPillClass(appointment.paymentStatus)}`} variant="outline">
                <CreditCard className="mr-1 size-3" />
                {appointment.paymentStatus}
              </Badge>
            </div>

            <p className="text-sm text-muted-foreground">
              <strong className="font-semibold text-foreground">{appointment.patientName}</strong>
              {" · "}
              {appointment.doctor.name}
              {" · "}
              {appointment.doctor.department.name}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <WhatsAppQuickButton
              contextId={appointment.id}
              contextType="APPOINTMENT"
              returnTo={`/admin/healthcare/appointments/${appointment.id}`}
            />
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
              href={`/admin/healthcare/appointments/${appointment.id}/print`}
            >
              <Printer className="size-3.5 text-muted-foreground" />
              Print slip
            </Link>
            {canViewClinical ? (
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
                href={`/admin/healthcare/patients/${appointment.patientId}`}
              >
                <Users className="size-3.5 text-emerald-700 dark:text-emerald-400" />
                Clinical record
              </Link>
            ) : null}
            {canCreatePrescription ? (
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold !text-white transition hover:opacity-95"
                href={`/admin/healthcare/patients/${appointment.patientId}?tab=prescription`}
                style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
              >
                <ClipboardPlus className="size-3.5" />
                Write Telemedicine Rx
              </Link>
            ) : null}
            {canCreatePrescription && clinicalVisitStarted && appointment.prescriptions.length === 0 ? (
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold !text-white transition hover:bg-emerald-800"
                href={`/admin/healthcare/prescriptions/create?appointmentId=${appointment.id}`}
                style={{ backgroundColor: "#047857", color: "#ffffff" }}
              >
                <FileText className="size-3.5" />
                Create prescription
              </Link>
            ) : null}
            {appointment.prescriptions[0] ? (
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                href={`/admin/healthcare/prescriptions/${appointment.prescriptions[0].id}`}
              >
                <FileText className="size-3.5" />
                Open Rx v{appointment.prescriptions[0].version}
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      <AppointmentFlash error={query.error} success={query.success} />

      <ClinicalStatStrip
        ariaLabel="Consultation overview"
        items={[
          {
            label: "Visit status",
            value: appointmentStatusLabel(appointment.status),
            helper: appointment.serialNumber ? `Serial #${appointment.serialNumber}` : appointment.serviceType,
            icon: "appointment",
            tone: "health",
          },
          {
            label: isOnlineAppointment ? "Booked slot" : "Chamber hours",
            value: isOnlineAppointment
              ? formatDisplayTime(appointment.startTime)
              : `${formatDisplayTime(appointment.startTime)}–${formatDisplayTime(appointment.endTime)}`,
            helper: `${formatDisplayDate(appointment.appointmentDate)} · ${isOnlineAppointment ? "Online Video" : "Offline Chamber"}`,
            icon: "calendar",
            tone: "info",
          },
          {
            label: "Clinical encounter",
            value: appointment.clinicalEncounter?.diagnosis ? "Recorded" : clinicalVisitStarted ? "In progress" : "Pre-visit",
            helper: appointment.clinicalEncounter?.diagnosis ?? "Consultation notes",
            icon: "activity",
            tone: appointment.clinicalEncounter?.diagnosis ? "success" : "neutral",
          },
          {
            label: "Prescriptions",
            value: String(appointment.prescriptions.length),
            helper: appointment.prescriptions[0] ? `Latest v${appointment.prescriptions[0].version}` : "None yet",
            icon: "file",
            tone: "warning",
          },
        ]}
      />

      {/* Clean Responsive 12-Column Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left Main Column */}
        <div className="min-w-0 space-y-5 xl:col-span-8">
          {/* Flat Appointment Overview Card */}
          <Card className="overflow-hidden rounded-2xl border-border/75 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-6 py-4">
              <div>
                <h2 className="text-[15px] font-bold tracking-tight text-foreground">Appointment overview</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Schedule details, assigned doctor, queue serial, and visit notes.
                </p>
              </div>
              <AppointmentStatusBadge status={appointment.status} />
            </div>

            <div className="space-y-5 p-6">
              {/* Doctor Identity Row (borderless, bottom divider) */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 pb-5">
                <div className="flex min-w-0 items-center gap-3.5">
                  <DoctorAvatar imageUrl={appointment.doctor.imageUrl} name={appointment.doctor.name} />
                  <div className="min-w-0 space-y-0.5">
                    <span className="block text-[10.5px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      {appointment.doctor.department.name}
                    </span>
                    <h3 className="truncate text-base font-bold text-foreground">
                      {appointment.doctor.name}
                    </h3>
                    <p className="truncate text-xs text-muted-foreground">
                      {appointment.doctor.specialization}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="block text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">
                    Consultation fee
                  </span>
                  <strong className="text-lg font-bold tabular-nums text-foreground">
                    {formatBdt(Number(appointment.fee))}
                  </strong>
                </div>
              </div>

              {/* Clean Borderless Key-Value Definition Grid */}
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
                <div>
                  <dt className="text-[11px] font-medium text-muted-foreground">Date</dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">
                    {formatDisplayDate(appointment.appointmentDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-muted-foreground">
                    {isOnlineAppointment ? "Time" : "Chamber hours"}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                    {formatDisplayTime(appointment.startTime)}–{formatDisplayTime(appointment.endTime)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-muted-foreground">Queue serial</dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">
                    {appointment.serialNumber ? `#${appointment.serialNumber}` : "Not assigned"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-muted-foreground">Consultation mode</dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">
                    {isOnlineAppointment ? "Online (Video)" : "Offline (Chamber)"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-muted-foreground">Service</dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">
                    {appointment.serviceType}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-muted-foreground">Room</dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">
                    {isOnlineAppointment
                      ? appointment.meetingUrl
                        ? meetingPlatform
                        : "Built-in Video Room"
                      : appointment.doctor.roomLabel ?? "Holy Life"}
                  </dd>
                </div>
              </dl>

              {/* Reason & Internal Notes (flat top-divider, no nested boxes) */}
              <div className="grid grid-cols-1 gap-5 border-t border-border/70 pt-5 sm:grid-cols-2">
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Reason for visit
                  </span>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                    {appointment.reason || "Not provided"}
                  </p>
                </div>
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Internal notes
                  </span>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                    {appointment.notes || "No internal note"}
                  </p>
                </div>
              </div>

              {/* Online Video Room Bar */}
              {isOnlineAppointment && (appointment.meetingUrl || (!finalStatus && appointment.status !== "PENDING")) ? (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200/80 bg-emerald-50/55 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white">
                      <Video className="size-4" />
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <strong className="block text-sm font-semibold text-emerald-950 dark:text-emerald-100">
                        {appointment.meetingUrl
                          ? `${meetingPlatform} session ready`
                          : "Built-in WebRTC video consultation ready"}
                      </strong>
                      {appointment.meetingUrl ? (
                        <p className="truncate font-mono text-xs text-emerald-800 dark:text-emerald-300">
                          {appointment.meetingUrl}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Start a free 1-on-1 encrypted video call directly in Holy Life, or add an external link.
                        </p>
                      )}
                      {appointment.meetingNotes ? (
                        <p className="text-xs text-muted-foreground">{appointment.meetingNotes}</p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {appointment.meetingUrl ? (
                      <>
                        <a
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 !text-xs !font-semibold !text-white transition hover:bg-emerald-800"
                          href={appointment.meetingUrl}
                          rel="noopener noreferrer"
                          style={{ backgroundColor: "#047857", color: "#ffffff" }}
                          target="_blank"
                        >
                          Join {meetingPlatform}
                          <ExternalLink className="size-3" />
                        </a>
                        {!finalStatus && appointment.status !== "PENDING" ? (
                          <a
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
                            href={`/consultation/${appointment.id}`}
                          >
                            <Video className="size-3.5" />
                            Start Consultation
                          </a>
                        ) : null}
                      </>
                    ) : !finalStatus && appointment.status !== "PENDING" ? (
                      <a
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg px-4 !text-xs !font-semibold !text-white transition hover:opacity-95"
                        href={`/consultation/${appointment.id}`}
                        style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                      >
                        <Video className="size-3.5" />
                        Start Consultation
                      </a>
                    ) : null}
                    {!finalStatus && canEditAppointment ? (
                      <EditMeetingLinkModal
                        appointmentCode={appointment.code}
                        appointmentId={appointment.id}
                        existingMeetingNotes={appointment.meetingNotes}
                        existingMeetingUrl={appointment.meetingUrl}
                        label={appointment.meetingUrl ? "Edit external link" : "Add external link (optional)"}
                      />
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          </Card>

          {/* Update Workflow Status */}
          {!finalStatus && transitions.length > 0 ? (
            <Card className="overflow-hidden rounded-2xl border-border/75 shadow-2xs">
              <div className="border-b border-border/70 px-6 py-4">
                <h2 className="text-[15px] font-bold tracking-tight text-foreground">Update workflow status</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {isOnlineAppointment
                    ? "Confirming opens a popup to choose the built-in video room or share a Zoom, Google Meet, WhatsApp, or other meeting link; cancelling opens a reason modal."
                    : "Confirming reserves the queue slot; cancelling opens a modal to record the reason."}
                </p>
              </div>
              <div className="p-6">
                <AppointmentStatusActions
                  appointmentCode={appointment.code}
                  appointmentId={appointment.id}
                  consultationMode={appointment.consultationMode}
                  existingMeetingNotes={appointment.meetingNotes}
                  existingMeetingUrl={appointment.meetingUrl}
                  patientName={appointment.patientName}
                  transitions={transitions}
                />
              </div>
            </Card>
          ) : null}

          {/* Change Appointment Time (Pre-check-in only) */}
          {rescheduleAllowed ? (
            <Card className="overflow-hidden rounded-2xl border-border/75 shadow-2xs">
              <div className="border-b border-border/70 px-6 py-4">
                <h2 className="text-[15px] font-bold tracking-tight text-foreground">Change appointment time</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Rescheduling is available only before patient check-in. You can change the consultation time on the booked date.
                </p>
              </div>
              <div className="space-y-4 p-6">
                <p className="text-xs text-muted-foreground">
                  Booked date: <strong className="text-foreground">{formatDisplayDate(appointment.appointmentDate)}</strong>
                  {" "}(only the time slot can be updated here).
                </p>
                <form
                  action={`/api/admin/healthcare/appointments/${appointment.id}/reschedule`}
                  className="space-y-4"
                  method="post"
                >
                  <input name="date" type="hidden" value={rescheduleDate} />
                  <input name="consultationMode" type="hidden" value={appointment.consultationMode} />
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-muted-foreground">Custom start time (optional)</span>
                      <input
                        className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                        name="customStartTime"
                        type="time"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-muted-foreground">Custom end time (optional)</span>
                      <input
                        className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                        name="customEndTime"
                        type="time"
                      />
                    </label>
                  </div>
                  <div className="space-y-2">
                    <span className="block text-xs font-medium text-muted-foreground">
                      Available online slots
                    </span>
                    <SlotPicker
                      required={false}
                      selected={isOnlineAppointment ? appointment.startTime : null}
                      slots={availability?.onlineSlots ?? availability?.slots ?? []}
                    />
                  </div>
                  <div className="flex justify-end border-t border-border/70 pt-3.5">
                    <button
                      className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg px-4 !text-xs !font-semibold !leading-none !text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={!canRescheduleAppointment}
                      style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                      type="submit"
                    >
                      Save updated time
                    </button>
                  </div>
                </form>
              </div>
            </Card>
          ) : null}

          {/* Clinical Encounter Card */}
          {canViewClinical ? (
            <Card className="overflow-hidden rounded-2xl border-border/75 shadow-2xs">
              <div className="border-b border-border/70 px-6 py-4">
                <h2 className="text-[15px] font-bold tracking-tight text-foreground">Clinical encounter</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Sensitive consultation notes are access-scoped and audited. Encounter editing opens after check-in.
                </p>
              </div>
              <div className="space-y-4 p-6">
                {!clinicalVisitStarted ? (
                  <div className="flex items-start gap-2.5 rounded-xl bg-amber-50/75 px-3.5 py-3 text-xs text-amber-900 dark:bg-amber-950/25 dark:text-amber-200">
                    <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400" />
                    <p>
                      <strong className="font-semibold">Clinical documentation is not open yet.</strong>{" "}
                      Check the patient in before recording encounter notes or creating a prescription.
                    </p>
                  </div>
                ) : null}

                {appointment.status === "COMPLETED" && canEditClinical ? (
                  <div className="notice-box clinical-workflow-notice is-completed">
                    <strong>Completed visit</strong>
                    <p>Corrections remain permission-gated and audited; the completed appointment itself stays closed.</p>
                  </div>
                ) : null}

                {clinicalFormEditable ? (
                  <form
                    action={`/api/admin/healthcare/appointments/${appointment.id}/clinical`}
                    className="space-y-4"
                    method="post"
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-muted-foreground">Symptoms / complaints</span>
                        <textarea
                          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                          defaultValue={appointment.clinicalEncounter?.symptoms ?? ""}
                          maxLength={8000}
                          name="symptoms"
                          rows={3}
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-muted-foreground">Diagnosis</span>
                        <textarea
                          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                          defaultValue={appointment.clinicalEncounter?.diagnosis ?? ""}
                          maxLength={8000}
                          name="diagnosis"
                          rows={3}
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-muted-foreground">Clinical notes</span>
                        <textarea
                          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                          defaultValue={appointment.clinicalEncounter?.clinicalNotes ?? ""}
                          maxLength={12000}
                          name="clinicalNotes"
                          rows={3}
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-muted-foreground">Advice</span>
                        <textarea
                          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                          defaultValue={appointment.clinicalEncounter?.advice ?? ""}
                          maxLength={8000}
                          name="advice"
                          rows={3}
                        />
                      </label>
                      <label className="block space-y-1.5 sm:max-w-xs">
                        <span className="text-xs font-medium text-muted-foreground">Follow-up date</span>
                        <input
                          className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                          defaultValue={
                            appointment.clinicalEncounter?.followUpDate
                              ? utcDateToInput(appointment.clinicalEncounter.followUpDate)
                              : ""
                          }
                          name="followUpDate"
                          type="date"
                        />
                      </label>
                    </div>
                    <div className="flex justify-end border-t border-border/70 pt-3.5">
                      <button
                        className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-emerald-700 px-4 !text-xs !font-semibold !leading-none !text-white transition hover:bg-emerald-800"
                        style={{ backgroundColor: "#047857", color: "#ffffff" }}
                        type="submit"
                      >
                        Save clinical encounter
                      </button>
                    </div>
                  </form>
                ) : clinicalVisitStarted ? (
                  <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Symptoms</dt>
                      <dd className="mt-1 text-sm text-foreground">{appointment.clinicalEncounter?.symptoms ?? "Not recorded"}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Diagnosis</dt>
                      <dd className="mt-1 text-sm text-foreground">{appointment.clinicalEncounter?.diagnosis ?? "Not recorded"}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Clinical notes</dt>
                      <dd className="mt-1 text-sm text-foreground">{appointment.clinicalEncounter?.clinicalNotes ?? "Not recorded"}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Advice</dt>
                      <dd className="mt-1 text-sm text-foreground">{appointment.clinicalEncounter?.advice ?? "Not recorded"}</dd>
                    </div>
                  </dl>
                ) : null}
              </div>
            </Card>
          ) : null}
        </div>

        {/* Right Sidebar */}
        <aside className="min-w-0 space-y-5 xl:col-span-4">
          {/* Clean Flat Payment & Billing Card */}
          <Card className="overflow-hidden rounded-2xl border-border/75 shadow-2xs">
            <div className="flex items-center justify-between gap-2 border-b border-border/70 px-5 py-4">
              <div className="flex items-center gap-2">
                <Banknote className="size-4 text-emerald-700 dark:text-emerald-400" />
                <h2 className="text-[15px] font-bold tracking-tight text-foreground">Payment &amp; billing</h2>
              </div>
              <Badge className={`text-[10.5px] font-semibold ${paymentPillClass(appointment.paymentStatus)}`} variant="outline">
                {appointment.paymentStatus}
              </Badge>
            </div>
            <div className="space-y-3 p-5">
              {/* Single divided balance strip instead of 3 nested colored boxes */}
              <div className="grid grid-cols-3 divide-x divide-border/70 rounded-xl bg-secondary/45 py-2.5 text-center">
                <div className="px-2">
                  <span className="block text-[10.5px] font-medium text-muted-foreground">Fee</span>
                  <strong className="mt-0.5 block text-sm font-bold tabular-nums text-foreground">
                    {formatBdt(totalFee)}
                  </strong>
                </div>
                <div className="px-2">
                  <span className="block text-[10.5px] font-medium text-muted-foreground">Paid</span>
                  <strong className="mt-0.5 block text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                    {formatBdt(paidAmount)}
                  </strong>
                </div>
                <div className="px-2">
                  <span className="block text-[10.5px] font-medium text-muted-foreground">Due</span>
                  <strong
                    className={`mt-0.5 block text-sm font-bold tabular-nums ${
                      paymentBalanceDue > 0 ? "text-rose-700 dark:text-rose-300" : "text-foreground"
                    }`}
                  >
                    {formatBdt(paymentBalanceDue)}
                  </strong>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                {canViewFinance
                  ? "Payment changes use the auditable manual finance ledger."
                  : isAssignedDoctor
                    ? "Verify submitted TrxIDs or record chamber payments directly below."
                    : "Payment changes use the auditable manual finance ledger."}
              </p>

              {canViewPaymentPanel ? (
                <ManualPaymentReviewCard
                  appointmentId={appointment.id}
                  balanceDue={paymentBalanceDue}
                  canRecordPayment={canRecordPayment}
                  canVerify={canVerifyPayment}
                  currency={paymentAccount?.currency ?? "BDT"}
                  paymentAccountId={paymentAccount?.id ?? null}
                  returnTo={`/admin/healthcare/appointments/${appointment.id}`}
                  transactions={paymentAccount?.transactions ?? []}
                />
              ) : null}

              {canViewFinance ? (
                <Link
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
                  href={`${paymentWorkspacePath("HEALTHCARE", "manual")}?search=${encodeURIComponent(appointment.code)}`}
                >
                  <FileText className="size-3.5 text-muted-foreground" />
                  Open finance ledger
                </Link>
              ) : !isAssignedDoctor ? (
                <p className="rounded-lg bg-secondary/40 p-3 text-xs text-muted-foreground">
                  A Finance Manager or another admin with finance-view permission must record the payment.
                </p>
              ) : null}
            </div>
          </Card>

          {/* Patient Summary Card */}
          <Card className="overflow-hidden rounded-2xl border-border/75 shadow-2xs">
            <div className="flex items-center justify-between gap-2 border-b border-border/70 px-5 py-4">
              <h2 className="text-[15px] font-bold tracking-tight text-foreground">Patient</h2>
              {canViewClinical ? (
                <Link
                  className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                  href={`/admin/healthcare/patients/${appointment.patientId}`}
                >
                  Full chart
                  <ArrowUpRight className="size-3" />
                </Link>
              ) : null}
            </div>
            <div className="p-5">
              <div className="patient-summary-card clinical-patient-summary">
                <span className="list-avatar list-avatar-health">
                  {patientInitials}
                </span>
                <h3>{appointment.patientName}</h3>
                <p>{appointment.patient.patientCode}</p>
                <div>
                  <span>
                    Phone<strong>{appointment.patientPhone}</strong>
                  </span>
                  <span>
                    Email<strong>{appointment.patientEmail ?? "Not provided"}</strong>
                  </span>
                  <span>
                    Account<strong>{appointment.userId ? "Linked" : "Reception record"}</strong>
                  </span>
                </div>
              </div>
            </div>
          </Card>

          {/* Operational Record Card */}
          <Card className="overflow-hidden rounded-2xl border-border/75 shadow-2xs">
            <div className="border-b border-border/70 px-5 py-4">
              <h2 className="text-[15px] font-bold tracking-tight text-foreground">Operational record</h2>
            </div>
            <div className="p-5">
              <div className="status-list clinical-operational-list">
                <div>
                  <span>Source</span>
                  <StatusBadge tone="info">{appointment.source}</StatusBadge>
                </div>
                <div>
                  <span>Payment</span>
                  <StatusBadge
                    tone={
                      appointment.paymentStatus === "PAID"
                        ? "success"
                        : appointment.paymentStatus === "REFUNDED"
                          ? "neutral"
                          : "warning"
                    }
                  >
                    {appointment.paymentStatus}
                  </StatusBadge>
                </div>
                <div>
                  <span>Created</span>
                  <strong>{appointment.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</strong>
                </div>
                <div>
                  <span>Created by</span>
                  <strong>
                    {appointment.createdBy?.name ??
                      (appointment.source === "PUBLIC" ? appointment.patientName : "System")}
                  </strong>
                </div>
                <div>
                  <span>Last updated by</span>
                  <strong>{appointment.updatedBy?.name ?? "—"}</strong>
                </div>
              </div>
            </div>
          </Card>

          {/* Cancellation Card */}
          {appointment.cancellationReason ? (
            <Card className="overflow-hidden rounded-2xl border-rose-200/90 bg-rose-50/40 shadow-2xs dark:border-rose-900/60 dark:bg-rose-950/20">
              <div className="border-b border-rose-200/70 px-5 py-3.5 dark:border-rose-900/50">
                <h2 className="text-sm font-bold text-rose-900 dark:text-rose-200">Cancellation</h2>
              </div>
              <div className="p-5 text-xs">
                <strong className="block font-semibold text-rose-950 dark:text-rose-100">Reason</strong>
                <p className="mt-1 text-sm leading-relaxed text-rose-900/90 dark:text-rose-200">
                  {appointment.cancellationReason}
                </p>
              </div>
            </Card>
          ) : null}

          {/* Consultation Video Recordings (Doctor view: strictly shared BOTH recordings only) */}
          {isOnlineAppointment && (doctorRecordingEnabled || recordingItems.length > 0) ? (
            <Card className="overflow-hidden rounded-2xl border-border/75 shadow-2xs">
              <div className="border-b border-border/70 px-5 py-4">
                <h2 className="text-[15px] font-bold tracking-tight text-foreground">
                  Consultation video recordings
                </h2>
              </div>
              <div className="p-5">
                <ConsultationRecordingsCard
                  appointmentId={appointment.id}
                  recordingEnabled={doctorRecordingEnabled}
                  recordings={recordingItems}
                  viewerRole="doctor"
                />
              </div>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
