import Link from "next/link";
import { notFound } from "next/navigation";
import { ClinicalFlash } from "@/components/clinical/clinical-flash";
import { PrescriptionFormFields } from "@/components/clinical/prescription-form";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { writeAuditLog } from "@/lib/auth/audit";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { formatDisplayDate, utcDateToInput } from "@/lib/appointments/time";
import { getAdminPrescription } from "@/lib/clinical/queries";
import { prescriptionStatusLabel, prescriptionStatusTone } from "@/lib/clinical/status";

export const dynamic = "force-dynamic";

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

  return (
    <div className="clinical-workflow-page prescription-detail-page">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Prescriptions", href: "/admin/healthcare/prescriptions" },
          { label: prescription.code },
        ]}
        description={`${prescription.patient.name} · ${prescription.doctor.name} · Version ${prescription.version}`}
        eyebrow="Prescription record"
        title={prescription.code}
        actions={
          <div className="page-action-group">
            <ButtonLink
              href={`/admin/healthcare/prescriptions/${prescription.id}/print`}
              icon="file"
              variant="secondary"
            >
              Print
            </ButtonLink>
            <ButtonLink
              href={`/api/admin/healthcare/prescriptions/${prescription.id}/pdf`}
              icon="file"
              variant="secondary"
            >
              Download PDF
            </ButtonLink>
            {canViewClinicalRecord ? (
              <ButtonLink href={`/admin/healthcare/patients/${prescription.patientId}`} icon="users" variant="quiet">
                Patient record
              </ButtonLink>
            ) : null}
          </div>
        }
      />
      <ClinicalFlash error={query.error} success={query.success} />

      <div className="content-grid content-grid-main prescription-detail-grid">
        <div className="content-stack prescription-detail-main">
          <SectionCard
            action={
              <StatusBadge tone={prescriptionStatusTone(prescription.status)}>
                {prescriptionStatusLabel(prescription.status)}
              </StatusBadge>
            }
            description="Signed versions are locked. A correction must be created as a new revision."
            title={`Version ${prescription.version}`}
          >
            {canEdit ? (
              <form
                action={`/api/admin/healthcare/prescriptions/${prescription.id}`}
                className="admin-form-stack prescription-draft-form"
                method="post"
              >
                <PrescriptionFormFields
                  appointmentId={prescription.appointmentId}
                  advice={prescription.advice}
                  lifestyleAdvice={prescription.lifestyleAdvice}
                  dietAdvice={prescription.dietAdvice}
                  exerciseAdvice={prescription.exerciseAdvice}
                  investigationAdvice={prescription.investigationAdvice}
                  diagnosis={prescription.diagnosis}
                  followUpDate={prescription.followUpDate ? utcDateToInput(prescription.followUpDate) : null}
                  items={prescription.items}
                  notes={prescription.notes}
                />
                <div className="admin-form-actions prescription-primary-actions">
                  <button className="ui-button ui-button-primary" type="submit">
                    Save draft
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="appointment-detail-copy prescription-summary-grid">
                  <div>
                    <span>Diagnosis</span>
                    <p>{prescription.diagnosis ?? "Not recorded"}</p>
                  </div>
                  <div>
                    <span>Clinical notes</span>
                    <p>{prescription.notes ?? "Not recorded"}</p>
                  </div>
                  <div>
                    <span>General advice</span>
                    <p>{prescription.advice ?? "Not recorded"}</p>
                  </div>
                  <div>
                    <span>Lifestyle advice</span>
                    <p>{prescription.lifestyleAdvice ?? "Not recorded"}</p>
                  </div>
                  <div>
                    <span>Diet advice</span>
                    <p>{prescription.dietAdvice ?? "Not recorded"}</p>
                  </div>
                  <div>
                    <span>Exercise advice</span>
                    <p>{prescription.exerciseAdvice ?? "Not recorded"}</p>
                  </div>
                  <div>
                    <span>Investigation advice</span>
                    <p>{prescription.investigationAdvice ?? "Not recorded"}</p>
                  </div>
                  <div>
                    <span>Follow-up</span>
                    <p>{prescription.followUpDate ? formatDisplayDate(prescription.followUpDate) : "Not scheduled"}</p>
                  </div>
                </div>

                <div className="data-table-wrap prescription-signed-items">
                  <table className="data-table prescription-signed-table">
                    <thead>
                      <tr>
                        <th>Medicine</th>
                        <th>Dose</th>
                        <th>Frequency</th>
                        <th>Duration / Qty</th>
                        <th>Instructions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {prescription.items.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.medicineName}</strong>
                            <span>{[item.genericName, item.strength].filter(Boolean).join(" · ")}</span>
                          </td>
                          <td>
                            <strong>{item.dose}</strong>
                            {item.route ? <span>{item.route}</span> : null}
                          </td>
                          <td>{item.frequency}</td>
                          <td>
                            <strong>{item.duration}</strong>
                            {item.quantity ? <span>Qty {item.quantity}</span> : null}
                          </td>
                          <td className="prescription-instructions-cell">{item.instructions ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </SectionCard>

          {canSign ? (
            <SectionCard
              description="Signing permanently locks this version. Only the assigned doctor or primary Super Admin can perform this action."
              title="Clinical signature"
            >
              <form action={`/api/admin/healthcare/prescriptions/${prescription.id}/sign`} method="post">
                <div className="admin-form-actions prescription-primary-actions">
                  <button className="ui-button ui-button-primary" type="submit">
                    Sign and lock prescription
                  </button>
                </div>
              </form>
            </SectionCard>
          ) : null}

          {canRevise || canFinalizeSigned ? (
            <SectionCard
              description="Signed history stays immutable. Corrections create a new revision; voiding requires a clear audit reason."
              title="Prescription controls"
            >
              <div className="prescription-control-grid">
                {canRevise ? (
                  <div className="prescription-control-panel">
                    <div>
                      <span className="content-kicker">Correction workflow</span>
                      <h3>Create a revision</h3>
                      <p>Copy this version into a new draft while preserving the signed or voided record.</p>
                    </div>
                    <form action={`/api/admin/healthcare/prescriptions/${prescription.id}/revise`} method="post">
                      <button className="ui-button ui-button-secondary" type="submit">
                        Create revision
                      </button>
                    </form>
                  </div>
                ) : null}

                {canFinalizeSigned ? (
                  <div className="prescription-control-panel prescription-control-danger">
                    <div>
                      <span className="content-kicker">Signed-version control</span>
                      <h3>Void signed version</h3>
                      <p>The signed version remains in history with the reason and audit trail.</p>
                    </div>
                    <form
                      action={`/api/admin/healthcare/prescriptions/${prescription.id}/void`}
                      className="admin-form-stack"
                      method="post"
                    >
                      <label className="form-field">
                        <span>Void reason</span>
                        <textarea maxLength={1000} name="voidReason" required rows={2} />
                      </label>
                      <div className="admin-form-actions">
                        <button className="ui-button ui-button-quiet" type="submit">
                          Void signed version
                        </button>
                      </div>
                    </form>
                  </div>
                ) : null}
              </div>
            </SectionCard>
          ) : null}
        </div>

        <aside className="content-stack prescription-record-aside">
          <SectionCard title="Visit">
            <div className="status-list prescription-visit-list">
              <div>
                <span>Appointment</span>
                <Link href={`/admin/healthcare/appointments/${prescription.appointmentId}`}>
                  <strong>{prescription.appointment.code}</strong>
                </Link>
              </div>
              <div>
                <span>Date</span>
                <strong>{formatDisplayDate(prescription.appointment.appointmentDate)}</strong>
              </div>
              <div>
                <span>Department</span>
                <strong>{prescription.appointment.department.name}</strong>
              </div>
              <div>
                <span>Doctor</span>
                <strong>{prescription.doctor.name}</strong>
              </div>
              <div>
                <span>Patient</span>
                <strong>{prescription.patient.name}</strong>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Version history">
            <div className="content-stack prescription-version-history">
              {prescription.supersedes ? (
                <div className="notice-box">
                  <span>Supersedes</span>
                  <Link href={`/admin/healthcare/prescriptions/${prescription.supersedes.id}`}>
                    {prescription.supersedes.code} · v{prescription.supersedes.version}
                  </Link>
                </div>
              ) : null}
              {prescription.revisions.map((revision) => (
                <div className="notice-box" key={revision.id}>
                  <span>Revision</span>
                  <Link href={`/admin/healthcare/prescriptions/${revision.id}`}>
                    {revision.code} · v{revision.version} · {prescriptionStatusLabel(revision.status)}
                  </Link>
                </div>
              ))}
              {!prescription.supersedes && prescription.revisions.length === 0 ? (
                <p className="muted-copy">No revisions.</p>
              ) : null}
            </div>
          </SectionCard>

          <SectionCard title="Signature & audit">
            <div className="status-list prescription-audit-list">
              <div>
                <span>Signed</span>
                <strong>
                  {prescription.signedAt
                    ? prescription.signedAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })
                    : "—"}
                </strong>
              </div>
              <div>
                <span>Signed by</span>
                <strong>{prescription.signedBy?.name ?? "—"}</strong>
              </div>
              {prescription.voidedAt ? (
                <>
                  <div>
                    <span>Voided</span>
                    <strong>{prescription.voidedAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</strong>
                  </div>
                  <div>
                    <span>Void reason</span>
                    <strong>{prescription.voidReason ?? "—"}</strong>
                  </div>
                </>
              ) : null}
            </div>
          </SectionCard>
        </aside>
      </div>
    </div>
  );
}
