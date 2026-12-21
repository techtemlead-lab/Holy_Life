import Link from "next/link";
import { notFound } from "next/navigation";
import { AppointmentStatusBadge } from "@/components/appointments/appointment-ui";
import { ClinicalFlash } from "@/components/clinical/clinical-flash";
import { ClinicalStatStrip } from "@/components/clinical/doctor-ui";
import { PatientAvatar } from "@/components/clinical/patient-avatar";
import { PatientChartTabs } from "@/components/clinical/patient-chart-tabs";
import { WhatsAppQuickButton } from "@/components/messaging/whatsapp-quick-button";
import {
  DoctorPrescriptionPad,
  type PadAppointmentOption,
  type PadDoctorInfo,
  type PadPatientInfo,
} from "@/components/telemedicine/DoctorPrescriptionPad";
import { PrescriptionPadModalTrigger } from "@/components/telemedicine/PrescriptionPadModal";
import { Icon } from "@/components/ui/icon";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  dateInputToUtc,
  formatDisplayDate,
  formatDisplayTime,
  todayInDhaka,
  utcDateToInput,
} from "@/lib/appointments/time";
import { writeAuditLog } from "@/lib/auth/audit";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import {
  ALLOWED_BLOOD_GROUPS,
  resolveInitialPatientTab,
} from "@/lib/clinical/patient-tabs";
import { loadPatientPhotoVersions, patientPhotoUrl } from "@/lib/clinical/patient-photo";
import { loadPrescriptionFormLibrary } from "@/lib/clinical/prescription-library";
import { getAdminPatientClinicalRecord } from "@/lib/clinical/queries";
import { prescriptionStatusLabel, prescriptionStatusTone } from "@/lib/clinical/status";
import { isClinicalVisitStatus } from "@/lib/clinical/visits";
import { db } from "@/lib/db";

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

function formatGenderShort(gender: string | null | undefined): string | null {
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

export default async function PatientClinicalPage({
  params,
  searchParams,
}: {
  params: Promise<{ patientId: string }>;
  searchParams: Promise<{ tab?: string; appointmentId?: string; success?: string; error?: string }>;
}) {
  const session = await requirePermission(
    "healthcare.patients.clinical-record.view",
    "/admin/healthcare/patients",
  );
  const [{ patientId }, query] = await Promise.all([params, searchParams]);
  const [patient, padLibrary, doctorProfile, photoVersions] = await Promise.all([
    getAdminPatientClinicalRecord(session.user, patientId),
    loadPrescriptionFormLibrary(),
    db.doctorProfile.findFirst({
      where: { userId: session.user.id },
      select: {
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
        schedules: {
          where: { isActive: true },
          select: { startTime: true, endTime: true },
          orderBy: { startTime: "asc" },
          take: 6,
        },
      },
    }),
    loadPatientPhotoVersions([patientId]),
  ]);
  if (!patient) notFound();

  const photoVersion = photoVersions.get(patient.id);
  const photoUrl = photoVersion ? patientPhotoUrl(patient.id, photoVersion) : null;

  const canEditClinical = hasPermission(session.user, "healthcare.patients.clinical-record.edit");
  const canEditPatient =
    hasPermission(session.user, "healthcare.patients.patient.edit") || canEditClinical;
  const canCreatePrescription = hasPermission(
    session.user,
    "healthcare.prescriptions.prescription.create",
  );
  const eligibleVitalAppointments = patient.appointments.filter((appointment) =>
    isClinicalVisitStatus(appointment.status),
  );
  const allergyAlert = hasRecordedAllergies(patient.allergies);
  const latestVital = patient.vitals[0] ?? null;
  const initialTab = resolveInitialPatientTab(query);
  const dobInputValue = patient.dateOfBirth ? utcDateToInput(patient.dateOfBirth) : "";

  const padStatusRank = (status: string) => {
    if (isClinicalVisitStatus(status as Parameters<typeof isClinicalVisitStatus>[0])) return 0;
    if (status === "CONFIRMED") return 1;
    if (status === "PENDING") return 2;
    return 3;
  };

  const formatDoctorVisitingHours = (
    schedules: Array<{ startTime: string; endTime: string }> | undefined,
  ): string => {
    if (!schedules || schedules.length === 0) return "বিকাল ৩টা – রাত ৯টা";
    const earliest = schedules[0]?.startTime;
    const latest = schedules.reduce(
      (max, item) => (item.endTime > max ? item.endTime : max),
      schedules[0]?.endTime ?? "",
    );
    if (!earliest || !latest) return "বিকাল ৩টা – রাত ৯টা";
    return `${formatDisplayTime(earliest)} – ${formatDisplayTime(latest)}`;
  };

  const padAppointments: PadAppointmentOption[] = patient.appointments
    .filter(
      (item) =>
        !["CANCELLED", "NO_SHOW"].includes(item.status) &&
        item.prescriptions.length === 0,
    )
    .sort((a, b) => padStatusRank(a.status) - padStatusRank(b.status))
    .map((item) => ({
      id: item.id,
      code: item.code,
      status: item.status,
      appointmentDateLabel: formatDisplayDate(item.appointmentDate),
      patientId: patient.id,
      patientName: patient.name,
      patientCode: patient.patientCode,
      patientGender: patient.gender,
      patientDobIso: patient.dateOfBirth ? patient.dateOfBirth.toISOString() : null,
      patientBloodGroup: patient.bloodGroup,
      patientAllergies: patient.allergies,
      patientAddress: patient.address ?? null,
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

  const defaultDoctor: PadDoctorInfo = {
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
  };

  const defaultPatient: PadPatientInfo = {
    id: patient.id,
    name: patient.name,
    code: patient.patientCode,
    gender: patient.gender,
    dobIso: patient.dateOfBirth ? patient.dateOfBirth.toISOString() : null,
    bloodGroup: patient.bloodGroup,
    allergies: patient.allergies,
    address: patient.address ?? null,
  };

  const todayLabel = formatDisplayDate(dateInputToUtc(todayInDhaka()));
  const padReturnTo = `/admin/healthcare/patients/${patient.id}?tab=prescription`;

  await writeAuditLog({
    actorId: session.user.id,
    action: "VIEW_SENSITIVE_DATA",
    department: "HEALTHCARE",
    targetType: "PatientClinicalRecord",
    targetId: patient.id,
    metadata: { patientCode: patient.patientCode },
  });

  const prescriptionPanel = (
    <SectionCard
      action={
        <PrescriptionPadModalTrigger
          appointments={padAppointments}
          canCreatePrescription={canCreatePrescription}
          defaultDoctor={defaultDoctor}
          defaultPatient={defaultPatient}
          initialAppointmentId={query.appointmentId}
          library={padLibrary}
          returnTo={padReturnTo}
          todayLabel={todayLabel}
        />
      }
      className="rx-pad-library-section"
      description={`Write and print a 2-column A4 prescription directly for ${patient.name} (${patient.patientCode}).`}
      title="Write Prescription"
    >
      <DoctorPrescriptionPad
        appointments={padAppointments}
        canCreatePrescription={canCreatePrescription}
        defaultDoctor={defaultDoctor}
        defaultPatient={defaultPatient}
        initialAppointmentId={query.appointmentId}
        library={padLibrary}
        returnTo={padReturnTo}
        todayLabel={todayLabel}
      />
    </SectionCard>
  );

  const profilePanel = (
    <div className="patient-tab-stack">
      <SectionCard
        description="Core demographics, blood group, documented allergies, and emergency contact details."
        title="Patient profile & allergies"
      >
        {canEditPatient ? (
          <form
            action={`/api/admin/healthcare/patients/${patient.id}`}
            className="admin-form-stack"
            encType="multipart/form-data"
            method="post"
          >
            <div className="patient-photo-upload-box">
              <PatientAvatar
                gender={patient.gender}
                linked={Boolean(patient.userId)}
                name={patient.name}
                patientCode={patient.patientCode}
                photoUrl={photoUrl}
                size="lg"
              />
              <div className="patient-photo-upload-copy">
                <strong>Patient photo</strong>
                <p>JPG, PNG, or WEBP up to 2 MB. Stored privately and visible only to authorized clinical staff.</p>
                <div className="patient-photo-upload-controls">
                  <input
                    accept="image/jpeg,image/png,image/webp"
                    aria-label="Upload patient photo"
                    name="patientPhoto"
                    type="file"
                  />
                  {photoUrl ? (
                    <label className="patient-photo-remove-toggle">
                      <input name="removePatientPhoto" type="checkbox" />
                      <span>Remove current photo</span>
                    </label>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="patient-profile-edit-grid">
              <label className="form-field">
                <span>Full name *</span>
                <input defaultValue={patient.name} maxLength={160} minLength={2} name="name" required type="text" />
              </label>
              <label className="form-field">
                <span>Phone *</span>
                <input defaultValue={patient.phone} maxLength={40} minLength={6} name="phone" required type="tel" />
              </label>
              <label className="form-field">
                <span>Email</span>
                <input defaultValue={patient.email ?? ""} maxLength={254} name="email" placeholder="patient@example.com" type="email" />
              </label>
              <label className="form-field">
                <span>Date of birth</span>
                <input defaultValue={dobInputValue} name="dateOfBirth" type="date" />
              </label>
              <label className="form-field">
                <span>Gender</span>
                <select defaultValue={patient.gender ?? ""} name="gender">
                  <option value="">Unspecified</option>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                  <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                </select>
              </label>
              <label className="form-field">
                <span>Blood group</span>
                <select defaultValue={patient.bloodGroup ?? ""} name="bloodGroup">
                  <option value="">Not set</option>
                  {ALLOWED_BLOOD_GROUPS.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                <span>Emergency contact name</span>
                <input defaultValue={patient.emergencyContactName ?? ""} maxLength={120} name="emergencyContactName" type="text" />
              </label>
              <label className="form-field">
                <span>Emergency contact phone</span>
                <input defaultValue={patient.emergencyContactPhone ?? ""} maxLength={40} name="emergencyContactPhone" type="tel" />
              </label>
              <label className="form-field">
                <span>Address</span>
                <input defaultValue={patient.address ?? ""} maxLength={400} name="address" placeholder="Street, city, area" type="text" />
              </label>
            </div>
            <label className="form-field">
              <span>Documented allergies</span>
              <textarea
                defaultValue={patient.allergies ?? ""}
                maxLength={500}
                name="allergies"
                placeholder="e.g. Penicillin, NSAIDs, Sulfa drugs (leave empty if none known)"
                rows={2}
              />
            </label>
            <div className="admin-form-actions">
              <button className="ui-button ui-button-primary" type="submit">
                Save patient profile
              </button>
            </div>
          </form>
        ) : (
          <div className="appointment-detail-copy clinical-profile-readonly">
            <div><span>Name</span><p>{patient.name}</p></div>
            <div><span>Phone</span><p>{patient.phone}</p></div>
            <div><span>Email</span><p>{display(patient.email)}</p></div>
            <div><span>Date of birth</span><p>{patient.dateOfBirth ? formatDisplayDate(patient.dateOfBirth) : "Not recorded"}</p></div>
            <div><span>Gender</span><p>{display(patient.gender)}</p></div>
            <div><span>Blood group</span><p>{display(patient.bloodGroup)}</p></div>
            <div><span>Allergies</span><p>{display(patient.allergies)}</p></div>
            <div><span>Emergency contact</span><p>{[patient.emergencyContactName, patient.emergencyContactPhone].filter(Boolean).join(" · ") || "Not recorded"}</p></div>
            <div><span>Address</span><p>{display(patient.address)}</p></div>
          </div>
        )}
      </SectionCard>

      <SectionCard
        description="Longitudinal medical history and clinician follow-up notes. Changes are permission-gated and audited."
        title="Clinical profile & follow-up notes"
      >
        {canEditClinical ? (
          <form
            action={`/api/admin/healthcare/patients/${patient.id}/clinical-profile`}
            className="admin-form-stack clinical-profile-form"
            method="post"
          >
            <div className="patient-risk-select-row">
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
            </div>

            <div className="admin-form-grid clinical-profile-grid">
              <label className="form-field">
                <span>Chronic conditions</span>
                <textarea
                  defaultValue={patient.clinicalProfile?.chronicConditions ?? ""}
                  maxLength={5000}
                  name="chronicConditions"
                  placeholder="e.g. Type 2 diabetes, asthma"
                  rows={2}
                />
              </label>
              <label className="form-field">
                <span>Current medications</span>
                <textarea
                  defaultValue={patient.clinicalProfile?.currentMedications ?? ""}
                  maxLength={5000}
                  name="currentMedications"
                  placeholder="e.g. Metformin 500 mg BD"
                  rows={2}
                />
              </label>
              <label className="form-field">
                <span>Past medical history</span>
                <textarea
                  defaultValue={patient.clinicalProfile?.pastMedicalHistory ?? ""}
                  maxLength={8000}
                  name="pastMedicalHistory"
                  placeholder="Significant prior illnesses or hospitalizations"
                  rows={2}
                />
              </label>
              <label className="form-field">
                <span>Surgical history</span>
                <textarea
                  defaultValue={patient.clinicalProfile?.surgicalHistory ?? ""}
                  maxLength={5000}
                  name="surgicalHistory"
                  placeholder="Previous operations & year"
                  rows={2}
                />
              </label>
              <label className="form-field">
                <span>Family history</span>
                <textarea
                  defaultValue={patient.clinicalProfile?.familyHistory ?? ""}
                  maxLength={5000}
                  name="familyHistory"
                  placeholder="Relevant hereditary conditions"
                  rows={2}
                />
              </label>
              <label className="form-field">
                <span>Social history</span>
                <textarea
                  defaultValue={patient.clinicalProfile?.socialHistory ?? ""}
                  maxLength={5000}
                  name="socialHistory"
                  placeholder="Smoking, sleep, diet, exercise"
                  rows={2}
                />
              </label>
            </div>
            <label className="form-field">
              <span>Clinical &amp; follow-up notes</span>
              <textarea
                defaultValue={patient.clinicalProfile?.clinicalNotes ?? ""}
                maxLength={8000}
                name="clinicalNotes"
                placeholder="Ongoing clinical assessment, follow-up reminders, or care plan notes..."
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
            <div><span>Chronic conditions</span><p>{display(patient.clinicalProfile?.chronicConditions)}</p></div>
            <div><span>Current medications</span><p>{display(patient.clinicalProfile?.currentMedications)}</p></div>
            <div><span>Diabetes status</span><p>{conditionLabel(patient.clinicalProfile?.diabetesStatus)}</p></div>
            <div><span>Hypertension status</span><p>{conditionLabel(patient.clinicalProfile?.hypertensionStatus)}</p></div>
            <div><span>Past medical history</span><p>{display(patient.clinicalProfile?.pastMedicalHistory)}</p></div>
            <div><span>Surgical history</span><p>{display(patient.clinicalProfile?.surgicalHistory)}</p></div>
            <div><span>Family history</span><p>{display(patient.clinicalProfile?.familyHistory)}</p></div>
            <div><span>Social history</span><p>{display(patient.clinicalProfile?.socialHistory)}</p></div>
            <div><span>Clinical &amp; follow-up notes</span><p>{display(patient.clinicalProfile?.clinicalNotes)}</p></div>
          </div>
        )}
      </SectionCard>
    </div>
  );

  const vitalsPanel = (
    <SectionCard
      description="Append-only observations. Existing measurements are preserved for auditability."
      title="Vitals & measurements"
    >
      {canEditClinical ? (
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
              <input inputMode="decimal" max="300" min="20" name="heightCm" placeholder="170" step="0.01" type="number" />
            </label>
            <label className="form-field">
              <span>Weight (kg)</span>
              <input inputMode="decimal" max="500" min="0.5" name="weightKg" placeholder="68.5" step="0.01" type="number" />
            </label>
            <label className="form-field">
              <span>Temperature (°C)</span>
              <input inputMode="decimal" max="50" min="25" name="temperatureC" placeholder="36.8" step="0.1" type="number" />
            </label>
            <label className="form-field">
              <span>Pulse (bpm)</span>
              <input max="300" min="10" name="pulseBpm" placeholder="76" type="number" />
            </label>
            <label className="form-field clinical-bp-field">
              <span>Blood pressure (mmHg)</span>
              <div className="filter-inline-form clinical-bp-inputs">
                <input max="300" min="20" name="systolicMmHg" placeholder="Systolic (120)" type="number" />
                <input max="250" min="20" name="diastolicMmHg" placeholder="Diastolic (80)" type="number" />
              </div>
            </label>
            <label className="form-field">
              <span>Respiratory rate</span>
              <input max="100" min="1" name="respiratoryRate" placeholder="16" type="number" />
            </label>
            <label className="form-field">
              <span>SpO₂ (%)</span>
              <input max="100" min="0" name="oxygenSaturation" placeholder="98" type="number" />
            </label>
            <label className="form-field">
              <span>Blood glucose (mg/dL)</span>
              <input max="2000" min="1" name="bloodGlucoseMgDl" placeholder="105" step="0.01" type="number" />
            </label>
          </div>
          <label className="form-field">
            <span>Measurement note</span>
            <textarea maxLength={3000} name="notes" placeholder="Resting state, fasting/post-meal, or clinical context..." rows={2} />
          </label>
          <div className="admin-form-actions clinical-vitals-actions">
            <button className="ui-button ui-button-primary" type="submit">
              Record vitals
            </button>
          </div>
        </form>
      ) : null}

      {latestVital ? (
        <div aria-label="Latest vitals snapshot" className="patient-latest-vitals-box">
          <div className="patient-latest-vitals-head">
            <span className="patient-latest-label">Latest recorded vitals</span>
            <span className="patient-latest-time">
              {latestVital.recordedAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}
            </span>
          </div>
          <div className="patient-vital-metric-grid">
            {latestVital.systolicMmHg && latestVital.diastolicMmHg ? (
              <div className="patient-vital-metric-card">
                <span>Blood pressure</span>
                <strong>{latestVital.systolicMmHg}/{latestVital.diastolicMmHg}</strong>
                <small>mmHg</small>
              </div>
            ) : null}
            {latestVital.pulseBpm ? (
              <div className="patient-vital-metric-card">
                <span>Pulse rate</span>
                <strong>{latestVital.pulseBpm}</strong>
                <small>bpm</small>
              </div>
            ) : null}
            {latestVital.bmi ? (
              <div className="patient-vital-metric-card">
                <span>BMI</span>
                <strong>{Number(latestVital.bmi).toFixed(2)}</strong>
                <small>kg/m²</small>
              </div>
            ) : null}
            {latestVital.temperatureC ? (
              <div className="patient-vital-metric-card">
                <span>Temperature</span>
                <strong>{Number(latestVital.temperatureC)}</strong>
                <small>°C</small>
              </div>
            ) : null}
            {latestVital.oxygenSaturation !== null ? (
              <div className="patient-vital-metric-card">
                <span>SpO₂</span>
                <strong>{latestVital.oxygenSaturation}%</strong>
                <small>Saturation</small>
              </div>
            ) : null}
            {latestVital.bloodGlucoseMgDl ? (
              <div className="patient-vital-metric-card">
                <span>Blood glucose</span>
                <strong>{Number(latestVital.bloodGlucoseMgDl)}</strong>
                <small>mg/dL</small>
              </div>
            ) : null}
          </div>
        </div>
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
                  {vital.notes ? <span>{vital.notes}</span> : null}
                </td>
                <td>{vital.appointment?.code ?? "General"}</td>
                <td>
                  <div className="patient-vital-chips">
                    {vital.heightCm ? <span className="patient-vital-chip">{Number(vital.heightCm)} cm</span> : null}
                    {vital.weightKg ? <span className="patient-vital-chip">{Number(vital.weightKg)} kg</span> : null}
                    {vital.bmi ? <span className="patient-vital-chip">{`BMI ${Number(vital.bmi).toFixed(2)}`}</span> : null}
                    {vital.temperatureC ? <span className="patient-vital-chip">{Number(vital.temperatureC)} °C</span> : null}
                    {vital.pulseBpm ? <span className="patient-vital-chip">Pulse {vital.pulseBpm}</span> : null}
                    {vital.systolicMmHg && vital.diastolicMmHg ? (
                      <span className="patient-vital-chip">BP {vital.systolicMmHg}/{vital.diastolicMmHg}</span>
                    ) : null}
                    {vital.oxygenSaturation !== null ? (
                      <span className="patient-vital-chip">SpO₂ {vital.oxygenSaturation}%</span>
                    ) : null}
                    {vital.bloodGlucoseMgDl ? (
                      <span className="patient-vital-chip">Glucose {Number(vital.bloodGlucoseMgDl)} mg/dL</span>
                    ) : null}
                  </div>
                </td>
                <td>{vital.recordedBy?.name ?? "System"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {patient.vitals.length === 0 ? (
          <div className="table-empty patient-empty-state">
            <Icon name="activity" size={18} />
            <span>No vitals recorded yet.</span>
          </div>
        ) : null}
      </div>
    </SectionCard>
  );

  const historyPanel = (
    <div className="patient-tab-stack">
      <SectionCard
        className="patient-detail-section-card"
        description="All appointment outcomes are preserved here; attended visits include encounter notes and linked prescription versions."
        title="Appointment & clinical timeline"
      >
        <div className="data-table-wrap clinical-timeline-table">
          <table className="data-table patient-timeline-table">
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
                    <Link className="patient-timeline-link" href={`/admin/healthcare/appointments/${appointment.id}`}>
                      <strong>{formatDisplayDate(appointment.appointmentDate)}</strong>
                      <span className="patient-timeline-code">{appointment.code}</span>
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
                    {appointment.clinicalEncounter?.followUpDate ? (
                      <span>Follow-up {formatDisplayDate(appointment.clinicalEncounter.followUpDate)}</span>
                    ) : null}
                  </td>
                  <td>
                    {appointment.prescriptions.length ? (
                      <div className="patient-rx-links">
                        {appointment.prescriptions.map((prescription) => (
                          <Link
                            className="patient-rx-pill"
                            href={`/admin/healthcare/prescriptions/${prescription.id}`}
                            key={prescription.id}
                          >
                            {prescription.code} v{prescription.version}
                          </Link>
                        ))}
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {patient.appointments.length === 0 ? (
            <div className="table-empty patient-empty-state">
              <Icon name="calendar" size={18} />
              <span>No appointment history.</span>
            </div>
          ) : null}
        </div>
      </SectionCard>

      <SectionCard
        action={
          <div className="patient-rx-section-actions">
            {patient.prescriptions.length > 1 ? (
              <ButtonLink
                href={`/admin/healthcare/prescriptions/compare?patientId=${encodeURIComponent(patient.id)}`}
                icon="activity"
                variant="secondary"
              >
                Compare history
              </ButtonLink>
            ) : null}
            {canCreatePrescription ? (
              <ButtonLink
                href={`/admin/healthcare/prescriptions/create?patientId=${encodeURIComponent(patient.id)}`}
                icon="file"
                variant="primary"
              >
                New prescription
              </ButtonLink>
            ) : null}
          </div>
        }
        className="patient-detail-section-card"
        description="All draft, signed, and revised prescriptions for this patient. Open any prescription directly in A4 Pad view."
        title="Prescriptions"
      >
        <div className="patient-rx-grid clinical-prescription-list">
          {patient.prescriptions.map((prescription) => {
            const statusClass =
              prescription.status === "SIGNED"
                ? "is-signed"
                : prescription.status === "VOIDED"
                  ? "is-voided"
                  : "is-draft";
            const rxDate =
              prescription.appointment?.appointmentDate ??
              prescription.signedAt ??
              prescription.createdAt;
            const medPreview = prescription.items.slice(0, 3);
            const remainingMeds = Math.max(0, prescription.items.length - medPreview.length);
            const medCountLabel = `${prescription.items.length} ${prescription.items.length === 1 ? "medicine" : "medicines"}`;

            return (
              <article
                className={`clinical-prescription-card ${statusClass}`}
                key={prescription.id}
              >
                <div className="patient-rx-card-head">
                  <div className="patient-rx-card-id-group">
                    <span className="patient-rx-code-pill">{prescription.code}</span>
                    <span className="patient-rx-version-pill">v{prescription.version} · Version {prescription.version}</span>
                  </div>
                  <StatusBadge tone={prescriptionStatusTone(prescription.status)}>
                    {prescriptionStatusLabel(prescription.status)}
                  </StatusBadge>
                </div>

                <div className="patient-rx-card-body">
                  <h4 className="patient-rx-card-diagnosis">
                    {prescription.diagnosis?.trim() || "Clinical prescription"}
                  </h4>
                  <div className="patient-rx-card-meta">
                    <span className="patient-rx-meta-item">
                      <Icon name="doctor" size={13} />
                      {prescription.doctor.name}
                    </span>
                    <span aria-hidden="true" className="patient-rx-meta-sep">·</span>
                    <span className="patient-rx-meta-item">
                      <Icon name="calendar" size={13} />
                      {formatDisplayDate(rxDate)}
                    </span>
                    {prescription.appointment?.code ? (
                      <>
                        <span aria-hidden="true" className="patient-rx-meta-sep">·</span>
                        <span className="patient-rx-visit-code">{prescription.appointment.code}</span>
                      </>
                    ) : null}
                  </div>

                  <div className="patient-rx-med-chips">
                    <span className="patient-rx-med-count">{medCountLabel}</span>
                    {medPreview.map((item) => (
                      <span className="patient-rx-med-chip" key={item.id}>
                        {item.medicineName}
                        {item.strength ? ` ${item.strength}` : ""}
                      </span>
                    ))}
                    {remainingMeds > 0 ? (
                      <span className="patient-rx-med-more">+{remainingMeds} more</span>
                    ) : null}
                  </div>

                  {prescription.followUpDate ? (
                    <div className="patient-rx-followup-pill">
                      <Icon name="activity" size={12} />
                      <span>Follow-up: {formatDisplayDate(prescription.followUpDate)}</span>
                    </div>
                  ) : null}
                </div>

                <div className="patient-rx-card-footer">
                  <ButtonLink
                    href={`/admin/healthcare/prescriptions/${prescription.id}`}
                    icon="file"
                    variant="secondary"
                  >
                    Open prescription
                  </ButtonLink>
                  {prescription.status === "SIGNED" ? (
                    <a
                      className="ui-button ui-button-quiet patient-rx-pdf-btn"
                      href={`/api/admin/healthcare/prescriptions/${prescription.id}/pdf`}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Download PDF
                    </a>
                  ) : (
                    <span className="patient-rx-draft-hint">Editable in A4 Pad view</span>
                  )}
                </div>
              </article>
            );
          })}
          {patient.prescriptions.length === 0 ? (
            <div className="patient-empty-state is-card patient-rx-empty">
              <Icon name="file" size={18} />
              <span>No prescriptions recorded yet for this patient.</span>
            </div>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );

  return (
    <div className="clinical-workflow-page clinical-patient-detail-page doctor-workspace-page doctor-patient-detail">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Patients", href: "/admin/healthcare/patients" },
          { label: patient.patientCode },
        ]}
        description={`${patient.patientCode} · ${patient.phone}${patient.email ? ` · ${patient.email}` : ""}`}
        eyebrow="Patient clinical chart"
        title={patient.name}
        actions={
          <div className="page-action-group">
            <WhatsAppQuickButton
              contextId={patient.id}
              contextType="PATIENT"
              returnTo={`/admin/healthcare/patients/${patient.id}`}
            />
            <PrescriptionPadModalTrigger
              appointments={padAppointments}
              canCreatePrescription={canCreatePrescription}
              defaultDoctor={defaultDoctor}
              defaultPatient={defaultPatient}
              initialAppointmentId={query.appointmentId}
              library={padLibrary}
              returnTo={padReturnTo}
              todayLabel={todayLabel}
            />
            <ButtonLink href="/admin/healthcare/prescriptions" icon="file" variant="secondary">
              Prescriptions
            </ButtonLink>
            {canCreatePrescription ? (
              <ButtonLink
                href={`/admin/healthcare/prescriptions/create?patientId=${encodeURIComponent(patient.id)}`}
                icon="file"
                variant="secondary"
              >
                New prescription
              </ButtonLink>
            ) : null}
          </div>
        }
      />
      <ClinicalFlash error={query.error} success={query.success} />

      <section aria-label="Patient chart summary" className="patient-chart-hero">
        <div className="patient-chart-hero-top">
          <div className="patient-chart-hero-main">
            <PatientAvatar
              gender={patient.gender}
              linked={Boolean(patient.userId)}
              name={patient.name}
              patientCode={patient.patientCode}
              photoUrl={photoUrl}
              size="lg"
            />
            <div className="patient-chart-identity">
              <div className="patient-chart-title-row">
                <h2>{patient.name}</h2>
                <span className="patient-code-pill">{patient.patientCode}</span>
                <StatusBadge tone={patient.status === "ACTIVE" ? "success" : "neutral"}>
                  {patient.status}
                </StatusBadge>
              </div>
              <p className="patient-chart-meta">
                <span>{patient.phone}</span>
                {patient.email ? <span>· {patient.email}</span> : null}
                {formatPatientAge(patient.dateOfBirth) ? (
                  <span>· {formatPatientAge(patient.dateOfBirth)}</span>
                ) : null}
                {formatGenderShort(patient.gender) ? (
                  <span>· {formatGenderShort(patient.gender)}</span>
                ) : null}
                {patient.dateOfBirth ? (
                  <span>· DOB {formatDisplayDate(patient.dateOfBirth)}</span>
                ) : null}
              </p>
            </div>
          </div>
          {latestVital ? (
            <div className="patient-hero-vital-glance">
              <span className="patient-hero-vital-label">Latest vitals</span>
              <div className="patient-hero-vital-values">
                {latestVital.systolicMmHg && latestVital.diastolicMmHg ? (
                  <span>BP {latestVital.systolicMmHg}/{latestVital.diastolicMmHg}</span>
                ) : null}
                {latestVital.pulseBpm ? <span>HR {latestVital.pulseBpm}</span> : null}
                {latestVital.oxygenSaturation !== null ? (
                  <span>SpO₂ {latestVital.oxygenSaturation}%</span>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
        <div className="patient-risk-pills">
          <span className={`patient-risk-pill${allergyAlert ? " is-alert" : ""}`}>
            <Icon name="shield" size={14} />
            Allergies: {patient.allergies?.trim() || "Not recorded"}
          </span>
          <span className={`patient-risk-pill${patient.bloodGroup ? " is-good" : ""}`}>
            <Icon name="heart" size={14} />
            Blood: {patient.bloodGroup ?? "Not set"}
          </span>
          <span
            className={`patient-risk-pill${
              patient.clinicalProfile?.diabetesStatus === "YES"
                ? " is-alert"
                : patient.clinicalProfile?.diabetesStatus === "CONTROLLED"
                  ? " is-good"
                  : ""
            }`}
          >
            Diabetes: {conditionLabel(patient.clinicalProfile?.diabetesStatus)}
          </span>
          <span
            className={`patient-risk-pill${
              patient.clinicalProfile?.hypertensionStatus === "YES"
                ? " is-alert"
                : patient.clinicalProfile?.hypertensionStatus === "CONTROLLED"
                  ? " is-good"
                  : ""
            }`}
          >
            Hypertension: {conditionLabel(patient.clinicalProfile?.hypertensionStatus)}
          </span>
        </div>
      </section>

      <ClinicalStatStrip
        ariaLabel="Patient clinical overview"
        items={[
          {
            label: "Clinical visits",
            value: String(eligibleVitalAppointments.length),
            helper: `${patient.appointments.length} total appointments`,
            icon: "calendar",
            tone: "health",
          },
          {
            label: "Vitals recorded",
            value: String(patient.vitals.length),
            helper: "Recorded vital sets",
            icon: "activity",
            tone: "info",
          },
          {
            label: "Prescriptions",
            value: String(patient.prescriptions.length),
            helper: "Medication orders",
            icon: "file",
            tone: "warning",
          },
          {
            label: "Clinical profile",
            value: patient.clinicalProfile ? "Recorded" : "Pending",
            helper: patient.bloodGroup ? `Blood group ${patient.bloodGroup}` : "Longitudinal profile",
            icon: "shield",
            tone: patient.clinicalProfile ? "success" : "neutral",
          },
        ]}
      />

      <PatientChartTabs
        counts={{
          vitals: patient.vitals.length,
          visits: patient.appointments.length,
          prescriptions: patient.prescriptions.length,
        }}
        historyPanel={historyPanel}
        initialTab={initialTab}
        prescriptionPanel={prescriptionPanel}
        profilePanel={profilePanel}
        vitalsPanel={vitalsPanel}
      />

      <div className="patient-bottom-cards-grid">
        <SectionCard title="Patient identity">
          <div className="patient-identity-head">
            <PatientAvatar
              gender={patient.gender}
              linked={Boolean(patient.userId)}
              name={patient.name}
              patientCode={patient.patientCode}
              photoUrl={photoUrl}
              size="md"
            />
            <div className="patient-identity-head-copy">
              <strong>{patient.name}</strong>
              <span>{patient.patientCode}</span>
            </div>
            <StatusBadge tone={patient.status === "ACTIVE" ? "success" : "neutral"}>
              {patient.status}
            </StatusBadge>
          </div>

          <div className={`patient-allergy-banner${allergyAlert ? " is-alert" : ""}`}>
            <Icon name="shield" size={16} />
            <div>
              <span>Allergies</span>
              <strong>{patient.allergies ?? "Not recorded"}</strong>
            </div>
          </div>

          <div className="status-list clinical-identity-list">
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
            {patient.address ? (
              <div>
                <span>Address</span>
                <strong>{patient.address}</strong>
              </div>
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
        ) : (
          <SectionCard title="Clinical follow-up snapshot">
            <div className="status-list">
              <div>
                <span>Clinical &amp; follow-up notes</span>
                <strong>{display(patient.clinicalProfile?.clinicalNotes)}</strong>
              </div>
              <div>
                <span>Emergency contact</span>
                <strong>
                  {[patient.emergencyContactName, patient.emergencyContactPhone].filter(Boolean).join(" · ") || "—"}
                </strong>
              </div>
            </div>
          </SectionCard>
        )}
      </div>
    </div>
  );
}
