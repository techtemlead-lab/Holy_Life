import Link from "next/link";
import { notFound } from "next/navigation";
import { AppointmentStatusBadge } from "@/components/appointments/appointment-ui";
import { ClinicalFlash } from "@/components/clinical/clinical-flash";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { WhatsAppQuickButton } from "@/components/messaging/whatsapp-quick-button";
import { writeAuditLog } from "@/lib/auth/audit";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { formatDisplayDate } from "@/lib/appointments/time";
import { getAdminPatientClinicalRecord } from "@/lib/clinical/queries";
import { prescriptionStatusLabel, prescriptionStatusTone } from "@/lib/clinical/status";
import { isClinicalVisitStatus } from "@/lib/clinical/visits";

export const dynamic = "force-dynamic";

function display(value: string | null | undefined): string {
  return value?.trim() || "Not recorded";
}

function conditionLabel(value: string | null | undefined): string {
  if (!value || value === "UNKNOWN") return "Unknown / not assessed";
  if (value === "NO") return "No";
  if (value === "YES") return "Yes";
  if (value === "CONTROLLED") return "Yes · controlled";
  return value.replaceAll("_", " ");
}

export default async function PatientClinicalPage({
  params,
  searchParams,
}: {
  params: Promise<{ patientId: string }>;
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  const session = await requirePermission(
    "healthcare.patients.clinical-record.view",
    "/admin/healthcare/patients",
  );
  const [{ patientId }, query] = await Promise.all([params, searchParams]);
  const patient = await getAdminPatientClinicalRecord(session.user, patientId);
  if (!patient) notFound();

  const canEdit = hasPermission(session.user, "healthcare.patients.clinical-record.edit");
  const canCreatePrescription = hasPermission(
    session.user,
    "healthcare.prescriptions.prescription.create",
  );
  const eligibleVitalAppointments = patient.appointments.filter((appointment) =>
    isClinicalVisitStatus(appointment.status),
  );

  await writeAuditLog({
    actorId: session.user.id,
    action: "VIEW_SENSITIVE_DATA",
    department: "HEALTHCARE",
    targetType: "PatientClinicalRecord",
    targetId: patient.id,
    metadata: { patientCode: patient.patientCode },
  });

  return (
    <div className="clinical-workflow-page clinical-patient-detail-page">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Patients", href: "/admin/healthcare/patients" },
          { label: patient.patientCode },
        ]}
        description={`${patient.name} · ${patient.phone}`}
        eyebrow="Sensitive clinical record"
        title={patient.patientCode}
        actions={
          <div className="page-action-group">
            <WhatsAppQuickButton
              contextId={patient.id}
              contextType="PATIENT"
              returnTo={`/admin/healthcare/patients/${patient.id}`}
            />
            <ButtonLink href="/admin/healthcare/prescriptions" icon="file" variant="secondary">
              Prescriptions
            </ButtonLink>
            {canCreatePrescription ? (
              <ButtonLink
                href={`/admin/healthcare/prescriptions/create?patientId=${encodeURIComponent(patient.id)}`}
                icon="file"
              >
                New prescription
              </ButtonLink>
            ) : null}
          </div>
        }
      />
      <ClinicalFlash error={query.error} success={query.success} />

      <div className="content-grid content-grid-main clinical-patient-grid">
        <div className="content-stack clinical-patient-main">
          <SectionCard
            description="Longitudinal medical history. Changes are permission-gated and audited."
            title="Clinical profile"
          >
            {canEdit ? (
              <form
                action={`/api/admin/healthcare/patients/${patient.id}/clinical-profile`}
                className="admin-form-stack clinical-profile-form"
                method="post"
              >
                <div className="admin-form-grid clinical-profile-grid">
                  <label className="form-field">
                    <span>Chronic conditions</span>
                    <textarea
                      defaultValue={patient.clinicalProfile?.chronicConditions ?? ""}
                      maxLength={5000}
                      name="chronicConditions"
                      rows={2}
                    />
                  </label>
                  <label className="form-field">
                    <span>Current medications</span>
                    <textarea
                      defaultValue={patient.clinicalProfile?.currentMedications ?? ""}
                      maxLength={5000}
                      name="currentMedications"
                      rows={2}
                    />
                  </label>
                  <label className="form-field">
                    <span>Diabetes status</span>
                    <select defaultValue={patient.clinicalProfile?.diabetesStatus ?? "UNKNOWN"} name="diabetesStatus">
                      <option value="UNKNOWN">Unknown / not assessed</option>
                      <option value="NO">No</option>
                      <option value="YES">Yes</option>
                      <option value="CONTROLLED">Yes · controlled</option>
                    </select>
                  </label>
                  <label className="form-field">
                    <span>Hypertension status</span>
                    <select defaultValue={patient.clinicalProfile?.hypertensionStatus ?? "UNKNOWN"} name="hypertensionStatus">
                      <option value="UNKNOWN">Unknown / not assessed</option>
                      <option value="NO">No</option>
                      <option value="YES">Yes</option>
                      <option value="CONTROLLED">Yes · controlled</option>
                    </select>
                  </label>
                  <label className="form-field">
                    <span>Past medical history</span>
                    <textarea
                      defaultValue={patient.clinicalProfile?.pastMedicalHistory ?? ""}
                      maxLength={8000}
                      name="pastMedicalHistory"
                      rows={2}
                    />
                  </label>
                  <label className="form-field">
                    <span>Surgical history</span>
                    <textarea
                      defaultValue={patient.clinicalProfile?.surgicalHistory ?? ""}
                      maxLength={5000}
                      name="surgicalHistory"
                      rows={2}
                    />
                  </label>
                  <label className="form-field">
                    <span>Family history</span>
                    <textarea
                      defaultValue={patient.clinicalProfile?.familyHistory ?? ""}
                      maxLength={5000}
                      name="familyHistory"
                      rows={2}
                    />
                  </label>
                  <label className="form-field">
                    <span>Social history</span>
                    <textarea
                      defaultValue={patient.clinicalProfile?.socialHistory ?? ""}
                      maxLength={5000}
                      name="socialHistory"
                      rows={2}
                    />
                  </label>
                </div>
                <label className="form-field">
                  <span>Clinical notes</span>
                  <textarea
                    defaultValue={patient.clinicalProfile?.clinicalNotes ?? ""}
                    maxLength={8000}
                    name="clinicalNotes"
                    rows={2}
                  />
                </label>
                <div className="admin-form-actions clinical-profile-actions">
                  <button className="ui-button ui-button-primary" type="submit">
                    Save clinical profile
                  </button>
                </div>
              </form>
            ) : (
              <div className="appointment-detail-copy clinical-profile-readonly">
                <div>
                  <span>Chronic conditions</span>
                  <p>{display(patient.clinicalProfile?.chronicConditions)}</p>
                </div>
                <div>
                  <span>Current medications</span>
                  <p>{display(patient.clinicalProfile?.currentMedications)}</p>
                </div>
                <div>
                  <span>Diabetes status</span>
                  <p>{conditionLabel(patient.clinicalProfile?.diabetesStatus)}</p>
                </div>
                <div>
                  <span>Hypertension status</span>
                  <p>{conditionLabel(patient.clinicalProfile?.hypertensionStatus)}</p>
                </div>
                <div>
                  <span>Past medical history</span>
                  <p>{display(patient.clinicalProfile?.pastMedicalHistory)}</p>
                </div>
                <div>
                  <span>Surgical history</span>
                  <p>{display(patient.clinicalProfile?.surgicalHistory)}</p>
                </div>
                <div>
                  <span>Family history</span>
                  <p>{display(patient.clinicalProfile?.familyHistory)}</p>
                </div>
                <div>
                  <span>Social history</span>
                  <p>{display(patient.clinicalProfile?.socialHistory)}</p>
                </div>
                <div>
                  <span>Clinical notes</span>
                  <p>{display(patient.clinicalProfile?.clinicalNotes)}</p>
                </div>
              </div>
            )}
          </SectionCard>

          <SectionCard
            description="Append-only observations. Existing measurements are preserved for auditability."
            title="Vitals & measurements"
          >
            {canEdit ? (
              <form
                action={`/api/admin/healthcare/patients/${patient.id}/vitals`}
                className="admin-form-stack clinical-vitals-form"
                method="post"
              >
                <div className="clinical-vitals-context">
                  <label className="form-field">
                    <span>Appointment</span>
                    <select defaultValue="" name="appointmentId">
                      <option value="">Unlinked measurement (general record)</option>
                      {eligibleVitalAppointments.length === 0 ? (
                        <option disabled value="__none">
                          No attended appointment available
                        </option>
                      ) : null}
                      {eligibleVitalAppointments.slice(0, 20).map((appointment) => (
                        <option key={appointment.id} value={appointment.id}>
                          {appointment.code} · {formatDisplayDate(appointment.appointmentDate)} ·{" "}
                          {appointment.status.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                    <small className="form-helper">
                      {eligibleVitalAppointments.length === 0
                        ? "No eligible attended appointment yet. Use the general record option for an unlinked observation."
                        : "Link vitals to an attended appointment when the measurement belongs to that visit."}
                    </small>
                  </label>
                </div>

                <div className="admin-form-grid admin-form-grid-three clinical-vitals-grid">
                  <label className="form-field">
                    <span>Height (cm)</span>
                    <input inputMode="decimal" max="300" min="20" name="heightCm" step="0.01" type="number" />
                  </label>
                  <label className="form-field">
                    <span>Weight (kg)</span>
                    <input inputMode="decimal" max="500" min="0.5" name="weightKg" step="0.01" type="number" />
                  </label>
                  <label className="form-field">
                    <span>Temperature (°C)</span>
                    <input inputMode="decimal" max="50" min="25" name="temperatureC" step="0.1" type="number" />
                  </label>
                  <label className="form-field">
                    <span>Pulse (bpm)</span>
                    <input max="300" min="10" name="pulseBpm" type="number" />
                  </label>
                  <label className="form-field clinical-bp-field">
                    <span>Blood pressure</span>
                    <div className="filter-inline-form clinical-bp-inputs">
                      <input max="300" min="20" name="systolicMmHg" placeholder="Systolic" type="number" />
                      <input max="250" min="20" name="diastolicMmHg" placeholder="Diastolic" type="number" />
                    </div>
                  </label>
                  <label className="form-field">
                    <span>Respiratory rate</span>
                    <input max="100" min="1" name="respiratoryRate" type="number" />
                  </label>
                  <label className="form-field">
                    <span>SpO₂ (%)</span>
                    <input max="100" min="0" name="oxygenSaturation" type="number" />
                  </label>
                  <label className="form-field">
                    <span>Blood glucose (mg/dL)</span>
                    <input max="2000" min="1" name="bloodGlucoseMgDl" step="0.01" type="number" />
                  </label>
                </div>
                <label className="form-field">
                  <span>Measurement note</span>
                  <textarea maxLength={3000} name="notes" rows={2} />
                </label>
                <div className="admin-form-actions clinical-vitals-actions">
                  <button className="ui-button ui-button-secondary" type="submit">
                    Record vitals
                  </button>
                </div>
              </form>
            ) : null}

            <div className="data-table-wrap clinical-vitals-history">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Recorded</th>
                    <th>Appointment</th>
                    <th>Measurements</th>
                    <th>Recorder</th>
                  </tr>
                </thead>
                <tbody>
                  {patient.vitals.map((vital) => (
                    <tr key={vital.id}>
                      <td>
                        <strong>{vital.recordedAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</strong>
                        <span>{vital.notes ?? ""}</span>
                      </td>
                      <td>{vital.appointment?.code ?? "—"}</td>
                      <td>
                        <span>
                          {vital.heightCm ? `${Number(vital.heightCm)} cm` : ""}{" "}
                          {vital.weightKg ? `· ${Number(vital.weightKg)} kg` : ""}{" "}
                          {vital.bmi ? `· BMI ${Number(vital.bmi).toFixed(2)}` : ""}
                        </span>
                        <span>
                          {vital.temperatureC ? `${Number(vital.temperatureC)} °C` : ""}{" "}
                          {vital.pulseBpm ? `· Pulse ${vital.pulseBpm}` : ""}
                        </span>
                        <span>
                          {vital.systolicMmHg && vital.diastolicMmHg
                            ? `BP ${vital.systolicMmHg}/${vital.diastolicMmHg}`
                            : ""}{" "}
                          {vital.oxygenSaturation !== null ? `· SpO₂ ${vital.oxygenSaturation}%` : ""}{" "}
                          {vital.bloodGlucoseMgDl ? `· Glucose ${Number(vital.bloodGlucoseMgDl)} mg/dL` : ""}
                        </span>
                      </td>
                      <td>{vital.recordedBy?.name ?? "System"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {patient.vitals.length === 0 ? <div className="table-empty">No vitals recorded yet.</div> : null}
            </div>
          </SectionCard>

          <SectionCard
            description="All appointment outcomes are preserved here; attended visits may also include encounter notes and linked prescription versions."
            title="Appointment & clinical timeline"
          >
            <div className="data-table-wrap clinical-timeline-table">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Appointment</th>
                    <th>Doctor</th>
                    <th>Status</th>
                    <th>Clinical summary</th>
                    <th>Prescription</th>
                  </tr>
                </thead>
                <tbody>
                  {patient.appointments.map((appointment) => (
                    <tr key={appointment.id}>
                      <td>
                        <Link href={`/admin/healthcare/appointments/${appointment.id}`}>
                          <strong>{formatDisplayDate(appointment.appointmentDate)}</strong>
                          <span>{appointment.code}</span>
                        </Link>
                      </td>
                      <td>
                        <strong>{appointment.doctor.name}</strong>
                        <span>{appointment.doctor.specialization}</span>
                      </td>
                      <td>
                        <AppointmentStatusBadge status={appointment.status} />
                      </td>
                      <td>
                        <strong>
                          {appointment.clinicalEncounter?.diagnosis ??
                            (isClinicalVisitStatus(appointment.status)
                              ? "Clinical encounter not recorded"
                              : "Not an attended clinical visit")}
                        </strong>
                        <span>
                          {appointment.clinicalEncounter?.followUpDate
                            ? `Follow-up ${formatDisplayDate(appointment.clinicalEncounter.followUpDate)}`
                            : ""}
                        </span>
                      </td>
                      <td>
                        {appointment.prescriptions.length
                          ? appointment.prescriptions.map((prescription) => (
                              <Link href={`/admin/healthcare/prescriptions/${prescription.id}`} key={prescription.id}>
                                <span>
                                  {prescription.code} v{prescription.version}
                                </span>
                              </Link>
                            ))
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {patient.appointments.length === 0 ? <div className="table-empty">No appointment history.</div> : null}
            </div>
          </SectionCard>
        </div>

        <aside className="content-stack clinical-patient-aside">
          <SectionCard title="Patient identity">
            <div className="status-list clinical-identity-list">
              <div>
                <span>Name</span>
                <strong>{patient.name}</strong>
              </div>
              <div>
                <span>Phone</span>
                <strong>{patient.phone}</strong>
              </div>
              <div>
                <span>Email</span>
                <strong>{patient.email ?? "—"}</strong>
              </div>
              <div>
                <span>Date of birth</span>
                <strong>{patient.dateOfBirth ? formatDisplayDate(patient.dateOfBirth) : "—"}</strong>
              </div>
              <div>
                <span>Gender</span>
                <strong>{patient.gender ?? "—"}</strong>
              </div>
              <div>
                <span>Blood group</span>
                <strong>{patient.bloodGroup ?? "—"}</strong>
              </div>
              <div>
                <span>Allergies</span>
                <strong>{patient.allergies ?? "Not recorded"}</strong>
              </div>
              <div>
                <span>Status</span>
                <StatusBadge tone={patient.status === "ACTIVE" ? "success" : "neutral"}>
                  {patient.status}
                </StatusBadge>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Prescriptions">
            <div className="content-stack clinical-prescription-list">
              {patient.prescriptions.map((prescription) => (
                <div className="notice-box clinical-prescription-card" key={prescription.id}>
                  <div className="clinical-prescription-card-head">
                    <div>
                      <span>{prescription.code}</span>
                      <strong>Version {prescription.version}</strong>
                    </div>
                    <StatusBadge tone={prescriptionStatusTone(prescription.status)}>
                      {prescriptionStatusLabel(prescription.status)}
                    </StatusBadge>
                  </div>
                  <p>
                    {prescription.doctor.name} · {prescription.items.length} medicine(s)
                  </p>
                  <ButtonLink href={`/admin/healthcare/prescriptions/${prescription.id}`} variant="quiet">
                    Open prescription
                  </ButtonLink>
                </div>
              ))}
              {patient.prescriptions.length === 0 ? (
                <p className="muted-copy">No prescriptions recorded.</p>
              ) : null}
            </div>
          </SectionCard>

          {patient.clinicalProfile?.updatedAt ? (
            <SectionCard title="Record audit">
              <div className="status-list">
                <div>
                  <span>Clinical profile updated</span>
                  <strong>
                    {patient.clinicalProfile.updatedAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}
                  </strong>
                </div>
                <div>
                  <span>Updated by</span>
                  <strong>{patient.clinicalProfile.updatedBy?.name ?? "System"}</strong>
                </div>
              </div>
            </SectionCard>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
