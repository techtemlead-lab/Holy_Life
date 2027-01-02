import Link from "next/link";
import { notFound } from "next/navigation";
import { ClinicalFlash } from "@/components/clinical/clinical-flash";
import { ClinicalStatStrip } from "@/components/clinical/doctor-ui";
import { WhatsAppQuickButton } from "@/components/messaging/whatsapp-quick-button";
import {
  DoctorPrescriptionPad,
  type PadAppointmentOption,
  type PadDoctorInfo,
  type PadInitialPrescription,
} from "@/components/telemedicine/DoctorPrescriptionPad";
import { PrescriptionDraftDeleteButton } from "@/components/telemedicine/PrescriptionDraftDeleteButton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Label } from "@/components/ui/label";
import { SectionCard } from "@/components/ui/panel-ui";
import { Textarea } from "@/components/ui/textarea";
import { formatDisplayDate, formatDisplayTime, utcDateToInput } from "@/lib/appointments/time";
import { writeAuditLog } from "@/lib/auth/audit";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { clinicalAppointmentAccessWhere } from "@/lib/clinical/access";
import { loadPrescriptionFormLibrary } from "@/lib/clinical/prescription-library";
import { getDoctorPrescriptionLogoUrl } from "@/lib/clinical/prescription-logo";
import { getAdminPrescription } from "@/lib/clinical/queries";
import { prescriptionStatusLabel } from "@/lib/clinical/status";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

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

export default async function PrescriptionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ prescriptionId: string }>;
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  const session = await requirePermission(
    "healthcare.prescriptions.prescription.view",
    "/admin/healthcare/prescriptions",
  );
  const [{ prescriptionId }, query] = await Promise.all([params, searchParams]);
  const prescription = await getAdminPrescription(session.user, prescriptionId);
  if (!prescription) notFound();

  await writeAuditLog({
    actorId: session.user.id,
    action: "VIEW_SENSITIVE_DATA",
    department: "HEALTHCARE",
    targetType: "Prescription",
    targetId: prescription.id,
    metadata: { status: prescription.status, version: prescription.version },
  });

  const canViewClinicalRecord = hasPermission(session.user, "healthcare.patients.clinical-record.view");
  const canEdit =
    hasPermission(session.user, "healthcare.prescriptions.prescription.edit") &&
    prescription.status === "DRAFT";
  const canSign =
    hasPermission(session.user, "healthcare.prescriptions.prescription.sign") &&
    prescription.status === "DRAFT" &&
    (session.user.isSuperAdmin || prescription.doctor.userId === session.user.id);
  const canRevise =
    hasPermission(session.user, "healthcare.prescriptions.prescription.edit") &&
    (prescription.status === "SIGNED" || prescription.status === "VOIDED");
  const canFinalizeSigned =
    hasPermission(session.user, "healthcare.prescriptions.prescription.sign") &&
    prescription.status === "SIGNED" &&
    (session.user.isSuperAdmin || prescription.doctor.userId === session.user.id);
  const canManageLibrary = hasPermission(session.user, "healthcare.prescriptions.prescription.edit");
  const canCreatePrescription = hasPermission(session.user, "healthcare.prescriptions.prescription.create");
  const canRepeat = canCreatePrescription && prescription.status === "SIGNED";

  const [library, repeatAppointments, customLogoUrl] = await Promise.all([
    loadPrescriptionFormLibrary(),
    canRepeat
      ? db.appointment.findMany({
          where: {
            AND: [
              { patientId: prescription.patientId, appointmentDate: { gte: prescription.appointment.appointmentDate } },
              clinicalAppointmentAccessWhere(session.user, "healthcare.prescriptions.prescription.create"),
              { status: { in: ["CHECKED_IN", "IN_CONSULTATION", "COMPLETED"] } },
              { prescriptions: { none: {} } },
            ],
          },
          include: { doctor: { select: { name: true } } },
          orderBy: [{ appointmentDate: "desc" }, { startTime: "desc" }],
          take: 50,
        })
      : Promise.resolve([]),
    getDoctorPrescriptionLogoUrl(prescription.doctorId),
  ]);

  const visitDateLabel = formatDisplayDate(prescription.appointment.appointmentDate);
  const followUpDateLabel = prescription.followUpDate ? formatDisplayDate(prescription.followUpDate) : null;
  const signedAtLabel = prescription.signedAt
    ? prescription.signedAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })
    : null;
  const voidedAtLabel = prescription.voidedAt
    ? prescription.voidedAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })
    : null;

  const padAppointment: PadAppointmentOption = {
    id: prescription.appointment.id,
    code: prescription.appointment.code,
    status: prescription.appointment.status,
    appointmentDateLabel: visitDateLabel,
    patientId: prescription.patientId,
    patientName: prescription.patient.name,
    patientCode: prescription.patient.patientCode,
    patientGender: prescription.patient.gender,
    patientDobIso: prescription.patient.dateOfBirth
      ? prescription.patient.dateOfBirth.toISOString()
      : null,
    patientBloodGroup: prescription.patient.bloodGroup,
    patientAllergies: prescription.patient.allergies,
    patientAddress: prescription.patient.address ?? null,
    doctorCode: prescription.doctor.code,
    doctorName: prescription.doctor.name,
    doctorNameBn: prescription.doctor.nameBn,
    doctorDesignation: prescription.doctor.designation,
    doctorDesignationBn: prescription.doctor.designationBn,
    doctorQualifications: prescription.doctor.qualifications,
    doctorQualificationsBn: prescription.doctor.qualificationsBn,
    doctorSpecialization: prescription.doctor.specialization,
    doctorSpecializationBn: prescription.doctor.specializationBn,
    doctorRoom: prescription.doctor.roomLabel,
    doctorRoomBn: prescription.doctor.roomLabelBn,
    doctorLocation: prescription.doctor.location,
    doctorLocationBn: prescription.doctor.locationBn,
    doctorPhone: prescription.doctor.phone,
    encounterDiagnosis: prescription.appointment.clinicalEncounter?.diagnosis ?? null,
    encounterSymptoms: prescription.appointment.clinicalEncounter?.symptoms ?? null,
    encounterAdvice: prescription.appointment.clinicalEncounter?.advice ?? null,
    encounterNotes: prescription.appointment.clinicalEncounter?.clinicalNotes ?? null,
    encounterFollowUpDate: prescription.appointment.clinicalEncounter?.followUpDate
      ? utcDateToInput(prescription.appointment.clinicalEncounter.followUpDate)
      : null,
  };

  const doctorInfo: PadDoctorInfo = {
    doctorId: prescription.doctorId,
    code: prescription.doctor.code,
    name: prescription.doctor.name,
    nameBn: prescription.doctor.nameBn,
    designation: prescription.doctor.designation,
    designationBn: prescription.doctor.designationBn,
    qualifications: prescription.doctor.qualifications,
    qualificationsBn: prescription.doctor.qualificationsBn,
    specialization: prescription.doctor.specialization,
    specializationBn: prescription.doctor.specializationBn,
    roomLabel: prescription.doctor.roomLabel,
    roomLabelBn: prescription.doctor.roomLabelBn,
    location: prescription.doctor.location,
    locationBn: prescription.doctor.locationBn,
    phone: prescription.doctor.phone,
    visitingHours: formatDoctorVisitingHours(prescription.doctor.schedules),
    prescriptionTemplate: prescription.doctor.prescriptionTemplate,
    logoUrl: customLogoUrl,
  };

  const initialPrescription: PadInitialPrescription = {
    id: prescription.id,
    code: prescription.code,
    status: prescription.status,
    version: prescription.version,
    appointmentId: prescription.appointmentId,
    symptoms: prescription.appointment.clinicalEncounter?.symptoms ?? null,
    diagnosis: prescription.diagnosis,
    notes: prescription.notes,
    advice: prescription.advice,
    lifestyleAdvice: prescription.lifestyleAdvice,
    dietAdvice: prescription.dietAdvice,
    exerciseAdvice: prescription.exerciseAdvice,
    investigationAdvice: prescription.investigationAdvice,
    templateKey: prescription.templateKey,
    followUpDate: prescription.followUpDate ? utcDateToInput(prescription.followUpDate) : null,
    items: prescription.items.map((item) => ({
      medicineName: item.medicineName,
      genericName: item.genericName,
      strength: item.strength,
      dose: item.dose,
      route: item.route,
      frequency: item.frequency,
      duration: item.duration,
      quantity: item.quantity,
      instructions: item.instructions,
    })),
  };

  const sidebarMeta = (
    <>
      <div className="rx-pad-rail-top-row">
        <nav aria-label="Breadcrumb" className="rx-pad-rail-breadcrumb">
          <Link href="/admin">Admin</Link>
          <span>/</span>
          <Link href="/admin/healthcare/prescriptions">Rx</Link>
          <span>/</span>
          <strong>v{prescription.version}</strong>
        </nav>
        <span
          className={`rx-pad-status-pill${
            prescription.status === "SIGNED"
              ? " is-emerald"
              : prescription.status === "VOIDED"
                ? " is-muted"
                : " is-amber"
          }`}
        >
          {prescriptionStatusLabel(prescription.status)}
        </span>
      </div>
      <div className="rx-pad-rail-heading-row">
        <span aria-hidden="true" className="rx-pad-rail-icon-chip">
          <Icon name="file" size={16} />
        </span>
        <div className="min-w-0">
          <h1 className="rx-pad-rail-title truncate">{prescription.code}</h1>
          <p className="rx-pad-rail-desc truncate">{prescription.patient.name}</p>
        </div>
      </div>
      <div className="rx-pad-rail-utility-row">
        <Link
          className="ui-button ui-button-secondary"
          href={`/api/admin/healthcare/prescriptions/${prescription.id}/pdf`}
        >
          <Icon name="file" size={13} />
          PDF
        </Link>
        <Link
          className="ui-button ui-button-secondary"
          href={`/admin/healthcare/prescriptions/compare?source=${prescription.id}`}
        >
          <Icon name="reports" size={13} />
          Compare
        </Link>
        <Link className="ui-button ui-button-secondary" href="/admin/healthcare/prescriptions">
          <Icon name="arrow-left" size={13} />
          List
        </Link>
        {canCreatePrescription ? (
          <Link className="ui-button ui-button-secondary" href="/admin/healthcare/prescriptions/create">
            <Icon name="clipboard" size={13} />
            New
          </Link>
        ) : canManageLibrary ? (
          <Link className="ui-button ui-button-secondary" href="/admin/healthcare/prescriptions/library/manage">
            <Icon name="book" size={13} />
            Catalog
          </Link>
        ) : null}
      </div>
      <div className="rx-pad-rail-quick-links">
        <WhatsAppQuickButton
          contextId={prescription.id}
          contextType="PRESCRIPTION"
          returnTo={`/admin/healthcare/prescriptions/${prescription.id}`}
        />
        {canViewClinicalRecord ? (
          <Link
            className="rx-pad-rail-text-link"
            href={`/admin/healthcare/patients/${prescription.patientId}`}
          >
            Patient record →
          </Link>
        ) : null}
      </div>
    </>
  );

  const sidebarAfterActions = (
    <div className="rx-pad-rail-lifecycle">
      {canEdit ? (
        <PrescriptionDraftDeleteButton
          prescriptionCode={prescription.code}
          prescriptionId={prescription.id}
        />
      ) : null}

      {canRevise ? (
        <form action={`/api/admin/healthcare/prescriptions/${prescription.id}/revise`} method="post">
          <button className="rx-pad-rail-sign-btn" type="submit">
            <Icon name="clipboard" size={14} />
            Create revision
          </button>
        </form>
      ) : null}
    </div>
  );

  return (
    <div className="content-stack doctor-workspace-page doctor-prescription-library doctor-prescription-detail">
      <ClinicalFlash error={query.error} success={query.success} />

      <DoctorPrescriptionPad
        appointments={[padAppointment]}
        canCreatePrescription={canEdit}
        defaultDoctor={doctorInfo}
        formAction={`/api/admin/healthcare/prescriptions/${prescription.id}`}
        initialAppointmentId={prescription.appointmentId}
        initialPrescription={initialPrescription}
        library={library}
        mode={canEdit ? "edit" : "view"}
        sidebarAfterActions={sidebarAfterActions}
        sidebarMeta={sidebarMeta}
        submitLabel="Save Draft Changes"
        title={prescription.code}
        todayLabel={visitDateLabel}
      />

      {/* Collapsible record & lifecycle drawer (hidden in print, keeps pad front and center) */}
      <details className="rx-record-drawer no-print">
        <summary className="rx-record-drawer-summary">
          <span>
            <Icon name="shield" size={15} />
            Visit info, version history, signature audit &amp; lifecycle controls
          </span>
          <span className="rx-record-drawer-hint">
            {prescriptionStatusLabel(prescription.status)} · v{prescription.version} · Click to expand
          </span>
        </summary>

        <div className="rx-record-drawer-body space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              href={`/admin/healthcare/prescriptions/${prescription.id}/print`}
            >
              Print sheet view
            </Link>
            <Link
              className={cn(buttonVariants({ variant: "default", size: "sm" }))}
              href={`/api/admin/healthcare/prescriptions/${prescription.id}/pdf`}
            >
              Download PDF
            </Link>
            <Link
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              href={`/admin/healthcare/prescriptions/compare?source=${prescription.id}`}
            >
              Compare history
            </Link>
            {canManageLibrary ? (
              <Link
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                href="/admin/healthcare/prescriptions/library/manage"
              >
                Medicine &amp; templates
              </Link>
            ) : null}
          </div>

          <ClinicalStatStrip
            ariaLabel="Prescription summary"
            items={[
              {
                label: "Status & version",
                value: `${prescriptionStatusLabel(prescription.status)} · v${prescription.version}`,
                helper: prescription.appointment.code,
                icon: "shield",
                tone: prescription.status === "SIGNED" ? "success" : "warning",
              },
              {
                label: "Visit date",
                value: visitDateLabel,
                helper: prescription.doctor.name,
                icon: "calendar",
                tone: "info",
              },
              {
                label: "Medicines",
                value: String(prescription.items.length),
                helper: "Prescribed items",
                icon: "file",
                tone: "health",
              },
              {
                label: "Follow-up",
                value: followUpDateLabel ?? "Not scheduled",
                helper: prescription.patient.patientCode,
                icon: "activity",
                tone: "neutral",
              },
            ]}
          />

          <div className="content-grid content-grid-main prescription-detail-grid items-start">
            <div className="content-stack prescription-detail-main space-y-5">
              <SectionCard
                description="Signed versions are locked. A correction must be created as a new revision."
                title="Clinical summary & prescribed medicines"
              >
                <div className="data-table-wrap">
                  <table className="data-table prescription-signed-table">
                    <thead>
                      <tr>
                        <th>Medicine</th>
                        <th>Dose / Route</th>
                        <th>Frequency</th>
                        <th>Duration</th>
                        <th>Instructions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {prescription.items.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.medicineName}</strong>
                            <span>{[item.genericName, item.strength].filter(Boolean).join(" · ") || "—"}</span>
                          </td>
                          <td>{[item.dose, item.route].filter(Boolean).join(" · ")}</td>
                          <td>{item.frequency}</td>
                          <td>{item.duration}</td>
                          <td>{item.instructions || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 text-sm">
                  <div><strong>Investigation advice:</strong> <span className="text-muted-foreground">{prescription.investigationAdvice || "—"}</span></div>
                  <div><strong>Lifestyle advice:</strong> <span className="text-muted-foreground">{prescription.lifestyleAdvice || "—"}</span></div>
                  <div><strong>Diet advice:</strong> <span className="text-muted-foreground">{prescription.dietAdvice || "—"}</span></div>
                  <div><strong>Exercise advice:</strong> <span className="text-muted-foreground">{prescription.exerciseAdvice || "—"}</span></div>
                </div>
              </SectionCard>

              {canRevise || canRepeat || canFinalizeSigned ? (
                <SectionCard
                  description="Signed history stays immutable. Create a new revision for corrections, or repeat for a later visit."
                  title="Prescription controls"
                >
                  <div className="prescription-control-grid">
                    {canRevise ? (
                      <div className="prescription-control-panel">
                        <strong>Create revision</strong>
                        <p>
                          A correction must be created as a new revision draft so the signed version remains permanently preserved.
                        </p>
                        <form action={`/api/admin/healthcare/prescriptions/${prescription.id}/revise`} method="post">
                          <Button type="submit" variant="outline">
                            Create revision
                          </Button>
                        </form>
                      </div>
                    ) : null}

                    {canRepeat ? (
                      <div className="prescription-control-panel">
                        <strong>Repeat prescription</strong>
                        <p>
                          Repeat prescription creates a separate new draft for a later eligible visit without overwriting signed history.
                        </p>
                        {repeatAppointments.length > 0 ? (
                          <form
                            action={`/api/admin/healthcare/prescriptions/${prescription.id}/repeat`}
                            className="admin-form-stack"
                            method="post"
                          >
                            <label className="form-field">
                              <span>Target appointment</span>
                              <select name="appointmentId" required>
                                {repeatAppointments.map((appt) => (
                                  <option key={appt.id} value={appt.id}>
                                    {appt.code} · {formatDisplayDate(appt.appointmentDate)} · {appt.doctor.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <Button type="submit" variant="outline">
                              Create repeat draft
                            </Button>
                          </form>
                        ) : (
                          <Alert>
                            <AlertDescription>No eligible later visit without a prescription is available yet.</AlertDescription>
                          </Alert>
                        )}
                      </div>
                    ) : null}

                    {canFinalizeSigned ? (
                      <div className="prescription-control-panel prescription-control-danger">
                        <strong>Void signed version</strong>
                        <p>Provide a clinical or administrative reason before voiding this signed prescription.</p>
                        <form
                          action={`/api/admin/healthcare/prescriptions/${prescription.id}/void`}
                          className="admin-form-stack"
                          method="post"
                        >
                          <div className="space-y-1.5">
                            <Label htmlFor="rx-void-reason">Reason</Label>
                            <Textarea id="rx-void-reason" maxLength={500} name="reason" required rows={2} />
                          </div>
                          <Button type="submit" variant="destructive">
                            Void signed version
                          </Button>
                        </form>
                      </div>
                    ) : null}
                  </div>
                </SectionCard>
              ) : null}
            </div>

            <aside className="content-stack prescription-record-aside">
              <SectionCard title="Visit">
                <dl className="clinical-identity-list">
                  <div><dt>Appointment</dt><dd>{prescription.appointment.code}</dd></div>
                  <div><dt>Date</dt><dd>{visitDateLabel}</dd></div>
                  <div><dt>Department</dt><dd>{prescription.appointment.department.name}</dd></div>
                  <div><dt>Doctor</dt><dd>{prescription.doctor.name}</dd></div>
                  <div><dt>Patient</dt><dd>{prescription.patient.name}</dd></div>
                </dl>
              </SectionCard>

              <SectionCard title="Version history">
                <div className="space-y-2 text-sm">
                  {prescription.supersedes ? (
                    <Link
                      className="flex items-center justify-between rounded-lg border border-border px-3 py-2 hover:bg-muted"
                      href={`/admin/healthcare/prescriptions/${prescription.supersedes.id}`}
                    >
                      <span>Prev: {prescription.supersedes.code}</span>
                      <Badge variant="outline">v{prescription.supersedes.version}</Badge>
                    </Link>
                  ) : null}
                  {prescription.revisions.map((rev) => (
                    <Link
                      className="flex items-center justify-between rounded-lg border border-border px-3 py-2 hover:bg-muted"
                      href={`/admin/healthcare/prescriptions/${rev.id}`}
                      key={rev.id}
                    >
                      <span>Rev: {rev.code}</span>
                      <Badge variant="outline">v{rev.version}</Badge>
                    </Link>
                  ))}
                  {!prescription.supersedes && prescription.revisions.length === 0 ? (
                    <p className="muted-copy">No revisions recorded.</p>
                  ) : null}
                </div>
              </SectionCard>

              <SectionCard title="Signature & audit">
                <dl className="clinical-identity-list">
                  <div><dt>Signed</dt><dd>{signedAtLabel ?? "—"}</dd></div>
                  <div><dt>Signed by</dt><dd>{prescription.signedBy?.name ?? "—"}</dd></div>
                  {prescription.voidedAt ? (
                    <>
                      <div><dt>Voided</dt><dd>{voidedAtLabel}</dd></div>
                      <div><dt>Voided by</dt><dd>{prescription.voidedBy?.name ?? "—"}</dd></div>
                      <div><dt>Reason</dt><dd>{prescription.voidReason ?? "—"}</dd></div>
                    </>
                  ) : null}
                </dl>
              </SectionCard>
            </aside>
          </div>
        </div>
      </details>
    </div>
  );
}
