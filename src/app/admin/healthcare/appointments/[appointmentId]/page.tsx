import { notFound } from "next/navigation";
import {
  AppointmentFlash,
  AppointmentMeta,
  AppointmentMetaItem,
  AppointmentStatusBadge,
  DoctorAvatar,
  SlotPicker,
} from "@/components/appointments/appointment-ui";
import {
  AppointmentStatusActions,
  EditMeetingLinkModal,
} from "@/components/appointments/appointment-status-actions";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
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
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const CLINICAL_EDITABLE_STATUSES = ["CHECKED_IN", "IN_CONSULTATION", "COMPLETED"] as const;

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
  const rescheduleDate = utcDateToInput(appointment.appointmentDate);
  const availability = rescheduleAllowed
    ? await getDoctorAvailability(appointment.doctorId, rescheduleDate)
    : null;

  return (
    <div className="clinical-workflow-page clinical-appointment-detail-page doctor-workspace-page doctor-appointment-detail">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Appointments", href: "/admin/healthcare/appointments" },
          { label: appointment.code },
        ]}
        description={`${appointment.patientName} · ${appointment.doctor.name}`}
        eyebrow="Appointment record"
        title={appointment.code}
        actions={
          <div className="page-action-group">
            <WhatsAppQuickButton
              contextId={appointment.id}
              contextType="APPOINTMENT"
              returnTo={`/admin/healthcare/appointments/${appointment.id}`}
            />
            {canCreatePrescription ? (
              <ButtonLink
                href={`/admin/healthcare/patients/${appointment.patientId}?tab=prescription`}
                icon="clipboard"
              >
                Write Telemedicine Rx
              </ButtonLink>
            ) : null}
            <ButtonLink href={`/admin/healthcare/appointments/${appointment.id}/print`} icon="file" variant="secondary">
              Print slip
            </ButtonLink>
            {canViewClinical ? (
              <ButtonLink
                href={`/admin/healthcare/patients/${appointment.patientId}`}
                icon="users"
                variant="secondary"
              >
                Clinical record
              </ButtonLink>
            ) : null}
            {canCreatePrescription && clinicalVisitStarted && appointment.prescriptions.length === 0 ? (
              <ButtonLink
                href={`/admin/healthcare/prescriptions/create?appointmentId=${appointment.id}`}
                icon="file"
              >
                Create prescription
              </ButtonLink>
            ) : null}
            {appointment.prescriptions[0] ? (
              <ButtonLink href={`/admin/healthcare/prescriptions/${appointment.prescriptions[0].id}`} icon="file">
                Open Rx v{appointment.prescriptions[0].version}
              </ButtonLink>
            ) : null}
          </div>
        }
      />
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

      <div className="content-grid content-grid-main clinical-appointment-grid">
        <div className="content-stack clinical-appointment-main">
          <SectionCard
            action={<AppointmentStatusBadge status={appointment.status} />}
            description="Clinical schedule, patient identity, source, serial, fee, and current workflow state."
            title="Appointment overview"
          >
            <div className="appointment-detail-doctor clinical-appointment-doctor">
              <DoctorAvatar imageUrl={appointment.doctor.imageUrl} name={appointment.doctor.name} />
              <div>
                <span className="content-kicker">{appointment.doctor.department.name}</span>
                <h3>{appointment.doctor.name}</h3>
                <p>{appointment.doctor.specialization}</p>
              </div>
            </div>
            <AppointmentMeta>
              <AppointmentMetaItem icon="calendar" label="Date" value={formatDisplayDate(appointment.appointmentDate)} />
              <AppointmentMetaItem
                icon="appointment"
                label={isOnlineAppointment ? "Time" : "Chamber hours"}
                value={`${formatDisplayTime(appointment.startTime)}–${formatDisplayTime(appointment.endTime)}`}
              />
              <AppointmentMetaItem
                icon="users"
                label="Queue serial"
                value={appointment.serialNumber ? `#${appointment.serialNumber}` : "Not assigned"}
              />
              <AppointmentMetaItem
                icon="activity"
                label="Consultation mode"
                value={isOnlineAppointment ? "Online (Video)" : "Offline (Chamber)"}
              />
              <AppointmentMetaItem icon="activity" label="Service" value={appointment.serviceType} />
              <AppointmentMetaItem icon="home" label="Room" value={isOnlineAppointment ? meetingPlatform : appointment.doctor.roomLabel ?? "Holy Life"} />
              <AppointmentMetaItem
                icon="doctor"
                label="Fee"
                value={`৳${Number(appointment.fee).toLocaleString("en-BD")}`}
              />
            </AppointmentMeta>
            <div className="appointment-detail-copy clinical-appointment-copy">
              <div>
                <span>Reason for visit</span>
                <p>{appointment.reason ?? "Not provided"}</p>
              </div>
              <div>
                <span>Internal notes</span>
                <p>{appointment.notes ?? "No internal note"}</p>
              </div>
            </div>
            {isOnlineAppointment && (appointment.meetingUrl || (!finalStatus && appointment.status !== "PENDING" && canEditAppointment)) ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 text-sm dark:border-emerald-900/50 dark:bg-emerald-950/20">
                <div className="min-w-0 space-y-0.5">
                  <strong className="block font-semibold text-emerald-950 dark:text-emerald-100">
                    {appointment.meetingUrl ? `${meetingPlatform} session ready` : "Online meeting link pending"}
                  </strong>
                  {appointment.meetingUrl ? (
                    <p className="truncate font-mono text-xs text-emerald-800 dark:text-emerald-300">
                      {appointment.meetingUrl}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Add a Zoom or Google Meet URL so the patient can join directly.
                    </p>
                  )}
                  {appointment.meetingNotes ? (
                    <p className="text-xs text-muted-foreground">{appointment.meetingNotes}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {appointment.meetingUrl ? (
                    <a
                      className="ui-button ui-button-primary"
                      href={appointment.meetingUrl}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      Join {meetingPlatform}
                    </a>
                  ) : null}
                  {!finalStatus && canEditAppointment ? (
                    <EditMeetingLinkModal
                      appointmentCode={appointment.code}
                      appointmentId={appointment.id}
                      existingMeetingNotes={appointment.meetingNotes}
                      existingMeetingUrl={appointment.meetingUrl}
                      label={appointment.meetingUrl ? "Edit link" : "Add meeting link"}
                    />
                  ) : null}
                </div>
              </div>
            ) : null}
          </SectionCard>

          {!finalStatus && transitions.length > 0 ? (
            <SectionCard
              description={
                isOnlineAppointment
                  ? "Confirming an online appointment opens a modal to paste the Zoom or Google Meet link; cancelling opens a reason modal."
                  : "Confirming reserves the queue slot; cancelling opens a modal to record the reason."
              }
              title="Update workflow status"
            >
              <AppointmentStatusActions
                appointmentCode={appointment.code}
                appointmentId={appointment.id}
                consultationMode={appointment.consultationMode}
                existingMeetingNotes={appointment.meetingNotes}
                existingMeetingUrl={appointment.meetingUrl}
                transitions={transitions}
              />
            </SectionCard>
          ) : null}

          {rescheduleAllowed ? (
            <SectionCard
              description="Rescheduling is available only before patient check-in. You can change the consultation time on the booked date."
              title="Change appointment time"
            >
              <div className="clinical-reschedule-workspace">
                <div className="mb-3 rounded-lg border border-border bg-secondary/40 px-3.5 py-2.5 text-xs text-muted-foreground">
                  Booked date: <strong className="text-foreground">{formatDisplayDate(appointment.appointmentDate)}</strong> (date cannot be modified here — only time can be updated).
                </div>
                <form
                  action={`/api/admin/healthcare/appointments/${appointment.id}/reschedule`}
                  className="admin-form-stack clinical-reschedule-form"
                  method="post"
                >
                  <input name="date" type="hidden" value={rescheduleDate} />
                  <input name="consultationMode" type="hidden" value={appointment.consultationMode} />
                  <div className="admin-form-grid">
                    <label className="form-field">
                      <span>Rewrite custom start time (optional)</span>
                      <input name="customStartTime" type="time" />
                    </label>
                    <label className="form-field">
                      <span>Rewrite custom end time (optional)</span>
                      <input name="customEndTime" type="time" />
                    </label>
                  </div>
                  <div className="form-field">
                    <span>Available online slots (or leave unchecked if using custom rewrite / offline chamber)</span>
                    <SlotPicker
                      required={false}
                      selected={isOnlineAppointment ? appointment.startTime : null}
                      slots={availability?.onlineSlots ?? availability?.slots ?? []}
                    />
                  </div>
                  <div className="admin-form-actions">
                    <button
                      className="ui-button ui-button-primary"
                      disabled={!canRescheduleAppointment}
                      type="submit"
                    >
                      Save updated time
                    </button>
                  </div>
                </form>
              </div>
            </SectionCard>
          ) : null}

          {canViewClinical ? (
            <SectionCard
              description="Sensitive consultation notes are access-scoped and audited. Encounter editing opens after check-in."
              title="Clinical encounter"
            >
              {!clinicalVisitStarted ? (
                <div className="notice-box clinical-workflow-notice">
                  <strong>Clinical documentation is not open yet.</strong>
                  <p>Check the patient in before recording encounter notes or creating a prescription.</p>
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
                  className="admin-form-stack clinical-encounter-form"
                  method="post"
                >
                  <div className="admin-form-grid clinical-encounter-grid">
                    <label className="form-field">
                      <span>Symptoms / complaints</span>
                      <textarea
                        defaultValue={appointment.clinicalEncounter?.symptoms ?? ""}
                        maxLength={8000}
                        name="symptoms"
                        rows={3}
                      />
                    </label>
                    <label className="form-field">
                      <span>Diagnosis</span>
                      <textarea
                        defaultValue={appointment.clinicalEncounter?.diagnosis ?? ""}
                        maxLength={8000}
                        name="diagnosis"
                        rows={3}
                      />
                    </label>
                    <label className="form-field">
                      <span>Clinical notes</span>
                      <textarea
                        defaultValue={appointment.clinicalEncounter?.clinicalNotes ?? ""}
                        maxLength={12000}
                        name="clinicalNotes"
                        rows={3}
                      />
                    </label>
                    <label className="form-field">
                      <span>Advice</span>
                      <textarea
                        defaultValue={appointment.clinicalEncounter?.advice ?? ""}
                        maxLength={8000}
                        name="advice"
                        rows={3}
                      />
                    </label>
                    <label className="form-field clinical-follow-up-field">
                      <span>Follow-up date</span>
                      <input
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
                  <div className="admin-form-actions">
                    <button className="ui-button ui-button-secondary" type="submit">
                      Save clinical encounter
                    </button>
                  </div>
                </form>
              ) : clinicalVisitStarted ? (
                <div className="appointment-detail-copy clinical-readonly-summary">
                  <div>
                    <span>Symptoms</span>
                    <p>{appointment.clinicalEncounter?.symptoms ?? "Not recorded"}</p>
                  </div>
                  <div>
                    <span>Diagnosis</span>
                    <p>{appointment.clinicalEncounter?.diagnosis ?? "Not recorded"}</p>
                  </div>
                  <div>
                    <span>Clinical notes</span>
                    <p>{appointment.clinicalEncounter?.clinicalNotes ?? "Not recorded"}</p>
                  </div>
                  <div>
                    <span>Advice</span>
                    <p>{appointment.clinicalEncounter?.advice ?? "Not recorded"}</p>
                  </div>
                </div>
              ) : null}
            </SectionCard>
          ) : null}
        </div>

        <aside className="content-stack clinical-appointment-aside">
          <SectionCard title="Patient">
            <div className="patient-summary-card clinical-patient-summary">
              <span className="list-avatar list-avatar-health">
                {appointment.patientName
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join("")}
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
          </SectionCard>

          <SectionCard title="Operational record">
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
            <div className="admin-form-stack appointment-payment-form clinical-finance-link">
              <p className="muted-copy">Payment changes use the auditable manual finance ledger.</p>
              {canViewFinance ? (
                <ButtonLink
                  href={`${paymentWorkspacePath("HEALTHCARE", "manual")}?search=${encodeURIComponent(appointment.code)}`}
                  icon="file"
                  variant="secondary"
                >
                  Open finance ledger
                </ButtonLink>
              ) : (
                <p className="muted-copy">
                  A Finance Manager or another admin with finance-view permission must record the payment.
                </p>
              )}
            </div>
          </SectionCard>

          {appointment.cancellationReason ? (
            <SectionCard title="Cancellation">
              <div className="notice-box">
                <strong>Reason</strong>
                <p>{appointment.cancellationReason}</p>
              </div>
            </SectionCard>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
