import Link from "next/link";
import type { PatientStatus, Prisma } from "@/generated/prisma/client";
import { AppointmentFlash } from "@/components/appointments/appointment-ui";
import { PatientAvatar } from "@/components/clinical/patient-avatar";
import { PatientDirectorySearch } from "@/components/clinical/patient-directory-search";
import { ClinicalStatStrip } from "@/components/clinical/doctor-ui";
import { Icon } from "@/components/ui/icon";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { patientAccessWhere } from "@/lib/appointments/access";
import { formatDisplayDate } from "@/lib/appointments/time";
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

  const [patients, total, linked] = await Promise.all([
    db.patientProfile.findMany({
      where: patientWhere,
      include: {
        user: { select: { emailVerifiedAt: true, phoneVerifiedAt: true } },
        clinicalProfile: { select: { diabetesStatus: true, hypertensionStatus: true } },
        appointments: {
          where: clinicalVisitWhere,
          orderBy: [{ appointmentDate: "desc" }, { startTime: "desc" }],
          take: 1,
        },
        _count: { select: { appointments: true, prescriptions: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 300,
    }),
    db.patientProfile.count({ where: { AND: [accessWhere, { status: "ACTIVE" }] } }),
    db.patientProfile.count({ where: { AND: [accessWhere, { userId: { not: null }, status: "ACTIVE" }] } }),
  ]);

  const photoVersions = await loadPatientPhotoVersions(patients.map((patient) => patient.id));

  return (
    <div className="doctor-workspace-page">
      <PageHeader
        actions={
          <div className="page-header-actions">
            <ButtonLink href="/admin/healthcare/patients/history" icon="activity" variant="secondary">
              Visit history
            </ButtonLink>
            <ButtonLink href="/admin/healthcare/appointments/create" icon="calendar" variant="primary">
              New appointment
            </ButtonLink>
          </div>
        }
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Healthcare" }, { label: "Patients" }]}
        description="Patient identity records are created from public or reception appointments and preserve appointment and clinical history."
        eyebrow="Patient directory"
        title="Patient management"
      />
      <AppointmentFlash error={params.error} success={params.success} />

      <ClinicalStatStrip
        ariaLabel="Patient summary"
        items={[
          {
            label: "Patients",
            value: String(total),
            helper: "Active records",
            icon: "users",
            tone: "health",
            href: "/admin/healthcare/patients?status=ACTIVE",
          },
          {
            label: "Linked accounts",
            value: String(linked),
            helper: "Patient dashboard",
            icon: "lock",
            tone: "success",
            href: "/admin/healthcare/patients?account=LINKED",
          },
          {
            label: "Unlinked records",
            value: String(Math.max(0, total - linked)),
            helper: "Reception only",
            icon: "profile",
            tone: "neutral",
            href: "/admin/healthcare/patients?account=UNLINKED",
          },
          {
            label: "Listed",
            value: String(patients.length),
            helper: "Current search",
            icon: "search",
            tone: "info",
          },
        ]}
      />

      <section className="filter-panel patient-directory-filter-panel">
        <PatientDirectorySearch initialAccount={account} initialQuery={q} initialStatus={status ?? ""} />
      </section>

      <SectionCard
        className="patient-directory-card"
        description="Open a patient to review permission-scoped appointments, attended clinical visits, vitals, and prescriptions."
        title="Patient directory"
      >
        <div className="data-table-wrap doctor-desktop-table">
          <table className="data-table patient-directory-table">
            <thead>
              <tr>
                <th>Patient</th>
                <th>Contact</th>
                <th>Account</th>
                <th>Appointments</th>
                <th>Last clinical visit</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {patients.map((patient) => {
                const version = photoVersions.get(patient.id);
                const photoUrl = version ? patientPhotoUrl(patient.id, version) : null;
                const ageLabel = formatPatientAge(patient.dateOfBirth);
                const genderLabel = formatGenderShort(patient.gender);
                const allergyAlert = hasRecordedAllergies(patient.allergies);
                const hasDiabetes =
                  patient.clinicalProfile?.diabetesStatus === "YES" ||
                  patient.clinicalProfile?.diabetesStatus === "CONTROLLED";
                const hasHypertension =
                  patient.clinicalProfile?.hypertensionStatus === "YES" ||
                  patient.clinicalProfile?.hypertensionStatus === "CONTROLLED";

                const identityContent = (
                  <div className="patient-dir-identity">
                    <PatientAvatar
                      gender={patient.gender}
                      linked={Boolean(patient.userId)}
                      name={patient.name}
                      patientCode={patient.patientCode}
                      photoUrl={photoUrl}
                      size="md"
                    />
                    <div className="patient-dir-identity-copy">
                      <div className="patient-dir-name-row">
                        <strong className="patient-dir-name">{patient.name}</strong>
                        <span className="patient-code-pill patient-dir-code">{patient.patientCode}</span>
                      </div>
                      <div className="patient-dir-chips">
                        {ageLabel || genderLabel ? (
                          <span className="patient-meta-chip">
                            {[ageLabel, genderLabel].filter(Boolean).join(" · ")}
                          </span>
                        ) : null}
                        {patient.bloodGroup ? (
                          <span className="patient-blood-chip">{patient.bloodGroup}</span>
                        ) : null}
                        {allergyAlert ? (
                          <span className="patient-allergy-chip" title={`Allergies: ${patient.allergies}`}>
                            <Icon name="shield" size={11} />
                            Allergy
                          </span>
                        ) : null}
                        {hasDiabetes ? (
                          <span
                            className={`patient-condition-chip${patient.clinicalProfile?.diabetesStatus === "CONTROLLED" ? " is-controlled" : ""}`}
                          >
                            DM
                          </span>
                        ) : null}
                        {hasHypertension ? (
                          <span
                            className={`patient-condition-chip${patient.clinicalProfile?.hypertensionStatus === "CONTROLLED" ? " is-controlled" : ""}`}
                          >
                            HTN
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );

                return (
                  <tr key={patient.id}>
                    <td className="patient-dir-cell-patient">
                      {canViewClinical ? (
                        <Link
                          className="patient-dir-identity-link"
                          href={`/admin/healthcare/patients/${patient.id}`}
                        >
                          {identityContent}
                        </Link>
                      ) : (
                        identityContent
                      )}
                    </td>
                    <td>
                      <div className="patient-dir-contact">
                        <span className="patient-dir-phone">
                          <svg
                            aria-hidden="true"
                            fill="none"
                            height="13"
                            stroke="currentColor"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            viewBox="0 0 24 24"
                            width="13"
                          >
                            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                          </svg>
                          <strong>{patient.phone}</strong>
                        </span>
                        <span className="patient-dir-email">
                          {patient.email ?? "No email recorded"}
                        </span>
                      </div>
                    </td>
                    <td>
                      <StatusBadge tone={patient.userId ? "success" : "neutral"}>
                        {patient.userId ? "Linked" : "Reception"}
                      </StatusBadge>
                    </td>
                    <td>
                      <div className="patient-dir-counts">
                        <span className="patient-dir-count-pill">
                          {patient._count.appointments} appts
                        </span>
                        <span className="patient-dir-rx-pill">
                          {patient._count.prescriptions} Rx
                        </span>
                      </div>
                    </td>
                    <td>
                      {patient.appointments[0] ? (
                        <div className="patient-dir-visit">
                          <strong>{formatDisplayDate(patient.appointments[0].appointmentDate)}</strong>
                          <span>{patient.appointments[0].code}</span>
                        </div>
                      ) : (
                        <span className="patient-dir-visit-empty">No attended visit yet</span>
                      )}
                    </td>
                    <td>
                      <StatusBadge tone={patient.status === "ACTIVE" ? "success" : "neutral"}>
                        {patient.status}
                      </StatusBadge>
                    </td>
                    <td className="patient-dir-cell-action">
                      {canViewClinical ? (
                        <Link
                          aria-label={`Open ${patient.name}`}
                          className="ui-button ui-button-secondary"
                          href={`/admin/healthcare/patients/${patient.id}`}
                        >
                          Open
                        </Link>
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {patients.length === 0 ? <div className="table-empty">No patient matches the current search.</div> : null}
        </div>

        <div className="doctor-mobile-cards patient-mobile-cards">
          {patients.map((patient) => {
            const version = photoVersions.get(patient.id);
            const photoUrl = version ? patientPhotoUrl(patient.id, version) : null;
            const ageLabel = formatPatientAge(patient.dateOfBirth);
            const genderLabel = formatGenderShort(patient.gender);
            const allergyAlert = hasRecordedAllergies(patient.allergies);

            return (
              <article className="doctor-mobile-card patient-mobile-card" key={`mobile-${patient.id}`}>
                <div className="doctor-mobile-card-head patient-mobile-card-head">
                  <div className="patient-dir-identity">
                    <PatientAvatar
                      gender={patient.gender}
                      linked={Boolean(patient.userId)}
                      name={patient.name}
                      patientCode={patient.patientCode}
                      photoUrl={photoUrl}
                      size="md"
                    />
                    <div className="patient-dir-identity-copy">
                      <strong className="patient-dir-name">{patient.name}</strong>
                      <div className="patient-dir-chips">
                        <span className="patient-code-pill patient-dir-code">{patient.patientCode}</span>
                        {ageLabel || genderLabel ? (
                          <span className="patient-meta-chip">
                            {[ageLabel, genderLabel].filter(Boolean).join(" · ")}
                          </span>
                        ) : null}
                        {patient.bloodGroup ? (
                          <span className="patient-blood-chip">{patient.bloodGroup}</span>
                        ) : null}
                        {allergyAlert ? (
                          <span className="patient-allergy-chip">Allergy</span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <StatusBadge tone={patient.status === "ACTIVE" ? "success" : "neutral"}>
                    {patient.status}
                  </StatusBadge>
                </div>
                <dl className="doctor-mobile-card-meta">
                  <div>
                    <dt>Phone</dt>
                    <dd>{patient.phone}</dd>
                  </div>
                  <div>
                    <dt>Account</dt>
                    <dd>{patient.userId ? "Linked" : "Reception"}</dd>
                  </div>
                  <div>
                    <dt>Records</dt>
                    <dd>
                      {patient._count.appointments} appts · {patient._count.prescriptions} Rx
                    </dd>
                  </div>
                  <div>
                    <dt>Last clinical visit</dt>
                    <dd>
                      {patient.appointments[0]
                        ? formatDisplayDate(patient.appointments[0].appointmentDate)
                        : "No attended visit yet"}
                    </dd>
                  </div>
                </dl>
                {canViewClinical ? (
                  <Link
                    className="ui-button ui-button-secondary"
                    href={`/admin/healthcare/patients/${patient.id}`}
                  >
                    Open patient record
                  </Link>
                ) : null}
              </article>
            );
          })}
          {patients.length === 0 ? <div className="table-empty">No patient matches the current search.</div> : null}
        </div>
      </SectionCard>
    </div>
  );
}
