import { ButtonLink, EmptyState, MetricCard, PageHeader, ProgressBar, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { writeAuditLog } from "@/lib/auth/audit";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatDisplayDate } from "@/lib/appointments/time";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

type SearchQuery = { error?: string; success?: string };

type NumericValue = { toString(): string } | number | null | undefined;

function display(value: string | null | undefined): string {
  return value?.trim() || "Not recorded";
}

function numeric(value: NumericValue, digits = 0): string {
  if (value === null || value === undefined) return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return digits > 0 ? number.toFixed(digits) : String(number);
}

function latestValue<T>(items: T[], getter: (item: T) => unknown): T | null {
  return items.find((item) => {
    const value = getter(item);
    return value !== null && value !== undefined && value !== "";
  }) ?? null;
}

function dayStartUtc(value: Date): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
}

export default async function DashboardHealthRecordsPage({ searchParams }: { searchParams: Promise<SearchQuery> }) {
  const [session, query] = await Promise.all([
    requireAuthenticatedSession("/dashboard/healthcare/records"),
    searchParams,
  ]);

  const patient = await db.patientProfile.findUnique({
    where: { userId: session.user.id },
    include: {
      clinicalProfile: true,
      vitals: { orderBy: { recordedAt: "desc" }, take: 120 },
      appointments: {
        where: { clinicalEncounter: { isNot: null } },
        include: {
          doctor: true,
          clinicalEncounter: true,
          prescriptions: {
            where: { status: "SIGNED" },
            orderBy: { version: "desc" },
            take: 1,
            select: { id: true, code: true, followUpDate: true },
          },
        },
        orderBy: [{ appointmentDate: "desc" }, { startTime: "desc" }],
        take: 80,
      },
    },
  });

  const wellnessPlans = await db.wellnessEnrollment.findMany({
    where: { userId: session.user.id, status: { not: "CANCELLED" } },
    include: {
      program: { include: { coach: { select: { name: true } } } },
      currentMilestone: true,
    },
    orderBy: { updatedAt: "desc" },
    take: 20,
  });

  if (!patient) {
    return (
      <>
        <PageHeader
          breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Healthcare" }, { label: "Health tracking" }]}
          description="Record your measurements and follow your Holy Life health history."
          eyebrow="Health tracking"
          title="My health tracking"
          actions={<ButtonLink href="/dashboard/profile" variant="secondary">Complete health profile</ButtonLink>}
        />
        <SectionCard title="Clinical record">
          <EmptyState
            icon="activity"
            title="No linked patient record"
            description="Complete your health profile first. Your patient record and self-tracking history will then appear here."
          />
        </SectionCard>
      </>
    );
  }

  await writeAuditLog({
    actorId: session.user.id,
    action: "VIEW_SENSITIVE_DATA",
    department: "HEALTHCARE",
    targetType: "OwnClinicalRecord",
    targetId: patient.id,
  });

  const latestWeightRow = latestValue(patient.vitals, (item) => item.weightKg);
  const latestBmiRow = latestValue(patient.vitals, (item) => item.bmi);
  const latestBpRow = patient.vitals.find((item) => item.systolicMmHg !== null && item.diastolicMmHg !== null) ?? null;
  const latestGlucoseRow = latestValue(patient.vitals, (item) => item.bloodGlucoseMgDl);

  const followUps = patient.appointments
    .map((appointment) => {
      const prescription = appointment.prescriptions[0];
      const followUpDate = prescription?.followUpDate ?? appointment.clinicalEncounter?.followUpDate ?? null;
      return followUpDate
        ? {
            appointmentId: appointment.id,
            appointmentCode: appointment.code,
            doctorName: appointment.doctor.name,
            followUpDate,
            prescriptionId: prescription?.id ?? null,
            prescriptionCode: prescription?.code ?? null,
          }
        : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.followUpDate.getTime() - b.followUpDate.getTime());

  const today = dayStartUtc(new Date());
  const visibleFollowUps = followUps.filter((item) => item.followUpDate.getTime() >= today.getTime() - 30 * 86_400_000).slice(0, 10);

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Healthcare" }, { label: "Health tracking" }]}
        description="Add your own measurements, review progress, see follow-up reminders and track assigned wellness plans."
        eyebrow="Sensitive health data"
        title="My health tracking"
        actions={<ButtonLink href="/api/dashboard/healthcare/records/history.csv" icon="file" variant="secondary">Download history</ButtonLink>}
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <div className="metric-grid metric-grid-four">
        <MetricCard label="Latest weight" value={latestWeightRow?.weightKg ? `${numeric(latestWeightRow.weightKg, 1)} kg` : "—"} helper="Weight tracking" icon="activity" tone="health" />
        <MetricCard label="Latest BMI" value={latestBmiRow?.bmi ? numeric(latestBmiRow.bmi, 2) : "—"} helper="Calculated from height + weight" icon="heart" tone="health" />
        <MetricCard label="Latest blood pressure" value={latestBpRow ? `${latestBpRow.systolicMmHg}/${latestBpRow.diastolicMmHg}` : "—"} helper="mmHg" icon="activity" tone="health" />
        <MetricCard label="Latest blood glucose" value={latestGlucoseRow?.bloodGlucoseMgDl ? `${numeric(latestGlucoseRow.bloodGlucoseMgDl, 1)} mg/dL` : "—"} helper="Blood sugar tracking" icon="activity" tone="health" />
      </div>

      <div className="content-grid content-grid-main">
        <div className="content-stack">
          <SectionCard
            title="Update my health"
            description="Add a new measurement. Your entries are stored as member self-reported history and do not overwrite clinical records."
          >
            <form action="/api/dashboard/healthcare/records/vitals" className="panel-form" method="post">
              <div className="form-grid two">
                <label>
                  <span>Height (cm)</span>
                  <input inputMode="decimal" max="300" min="20" name="heightCm" placeholder="e.g. 170" step="0.1" type="number" />
                </label>
                <label>
                  <span>Weight (kg)</span>
                  <input inputMode="decimal" max="500" min="0.5" name="weightKg" placeholder="e.g. 72.5" step="0.1" type="number" />
                </label>
              </div>
              <div className="form-grid three">
                <label>
                  <span>Systolic BP</span>
                  <input inputMode="numeric" max="300" min="40" name="systolicMmHg" placeholder="e.g. 120" step="1" type="number" />
                </label>
                <label>
                  <span>Diastolic BP</span>
                  <input inputMode="numeric" max="250" min="20" name="diastolicMmHg" placeholder="e.g. 80" step="1" type="number" />
                </label>
                <label>
                  <span>Blood glucose (mg/dL)</span>
                  <input inputMode="decimal" max="2000" min="1" name="bloodGlucoseMgDl" placeholder="e.g. 105" step="0.1" type="number" />
                </label>
              </div>
              <label>
                <span>Note (optional)</span>
                <textarea maxLength={1000} name="notes" placeholder="Optional context, for example fasting / after meal." rows={3} />
              </label>
              <div className="notice-box">
                <strong>How BMI works</strong>
                <p>BMI is calculated on the server when height and weight are available. If you enter only weight, your latest recorded height is used when available.</p>
              </div>
              <button className="ui-button ui-button-primary" type="submit">Save health update</button>
            </form>
          </SectionCard>

          <SectionCard
            title="Progress history"
            description="Your latest self-reported and clinical measurements. Download the full history as CSV from the page header."
          >
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Date</th><th>Source</th><th>Weight / BMI</th><th>Blood pressure</th><th>Blood glucose</th></tr>
                </thead>
                <tbody>
                  {patient.vitals.slice(0, 50).map((vital) => (
                    <tr key={vital.id}>
                      <td><strong>{vital.recordedAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</strong></td>
                      <td><StatusBadge tone={vital.source === "MEMBER_SELF" ? "info" : "neutral"}>{vital.source === "MEMBER_SELF" ? "Self reported" : "Clinical team"}</StatusBadge></td>
                      <td><span>{vital.weightKg ? `${numeric(vital.weightKg, 1)} kg` : "—"}</span><span>{vital.bmi ? `BMI ${numeric(vital.bmi, 2)}` : ""}</span></td>
                      <td>{vital.systolicMmHg && vital.diastolicMmHg ? `${vital.systolicMmHg}/${vital.diastolicMmHg} mmHg` : "—"}</td>
                      <td>{vital.bloodGlucoseMgDl ? `${numeric(vital.bloodGlucoseMgDl, 1)} mg/dL` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {patient.vitals.length === 0 ? <div className="table-empty">No health measurements recorded yet.</div> : null}
            </div>
          </SectionCard>

          <SectionCard title="Consultation history">
            <div className="data-table-wrap">
              <table className="data-table">
                <thead><tr><th>Date</th><th>Doctor</th><th>Diagnosis</th><th>Advice / follow-up</th></tr></thead>
                <tbody>
                  {patient.appointments.map((appointment) => (
                    <tr key={appointment.id}>
                      <td><strong>{formatDisplayDate(appointment.appointmentDate)}</strong><span>{appointment.code}</span></td>
                      <td>{appointment.doctor.name}</td>
                      <td>{appointment.clinicalEncounter?.diagnosis ?? "—"}</td>
                      <td><span>{appointment.clinicalEncounter?.advice ?? "—"}</span><span>{appointment.clinicalEncounter?.followUpDate ? `Follow-up ${formatDisplayDate(appointment.clinicalEncounter.followUpDate)}` : ""}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {patient.appointments.length === 0 ? <div className="table-empty">No clinical consultation summary yet.</div> : null}
            </div>
          </SectionCard>
        </div>

        <div className="content-stack">
          <SectionCard title="Follow-up reminders" description="Upcoming and recently overdue follow-up dates from your clinical encounters and signed prescriptions.">
            <div className="content-stack">
              {visibleFollowUps.map((item) => {
                const due = dayStartUtc(item.followUpDate);
                const dayDiff = Math.round((due.getTime() - today.getTime()) / 86_400_000);
                const label = dayDiff < 0 ? `${Math.abs(dayDiff)} day${Math.abs(dayDiff) === 1 ? "" : "s"} overdue` : dayDiff === 0 ? "Due today" : `In ${dayDiff} day${dayDiff === 1 ? "" : "s"}`;
                return (
                  <div className="notice-box" key={`${item.appointmentId}-${item.followUpDate.toISOString()}`}>
                    <div className="wellness-program-card-heading">
                      <div><strong>{formatDisplayDate(item.followUpDate)}</strong><p>{item.doctorName} · {item.appointmentCode}</p></div>
                      <StatusBadge tone={dayDiff < 0 ? "warning" : dayDiff === 0 ? "danger" : "info"}>{label}</StatusBadge>
                    </div>
                    {item.prescriptionId ? <ButtonLink href={`/dashboard/healthcare/prescriptions/${item.prescriptionId}`} variant="quiet">Open {item.prescriptionCode ?? "prescription"}</ButtonLink> : null}
                  </div>
                );
              })}
              {visibleFollowUps.length === 0 ? <p className="muted-copy">No follow-up reminder is currently recorded.</p> : null}
            </div>
          </SectionCard>

          <SectionCard title="Assigned plans" description="Track your wellness goals, coach, milestone, progress and next check-in.">
            <div className="content-stack">
              {wellnessPlans.map((enrollment) => (
                <article className="wellness-program-card" key={enrollment.id}>
                  <div className="wellness-program-card-heading">
                    <div><span className="page-eyebrow">{enrollment.program.coach?.name ?? "Holy Life team"}</span><h3>{enrollment.program.name}</h3></div>
                    <StatusBadge tone={enrollment.status === "ACTIVE" ? "success" : "info"}>{enrollment.status}</StatusBadge>
                  </div>
                  <ProgressBar label="Progress" value={enrollment.progressPercent} />
                  {enrollment.goal ? <div className="notice-box"><strong>Assigned goal</strong><p>{enrollment.goal}</p></div> : null}
                  {enrollment.currentMilestone ? <div className="notice-box"><strong>Current milestone</strong><p>{enrollment.currentMilestone.title}</p></div> : null}
                  <div className="status-list">
                    <div><span>Next check-in</span><strong>{enrollment.nextCheckInAt ? formatDisplayDate(enrollment.nextCheckInAt) : "Not scheduled"}</strong></div>
                    <div><span>Target date</span><strong>{enrollment.targetDate ? formatDisplayDate(enrollment.targetDate) : "Not set"}</strong></div>
                  </div>
                </article>
              ))}
              {wellnessPlans.length === 0 ? <p className="muted-copy">No assigned wellness plan yet.</p> : null}
              <ButtonLink href="/dashboard/healthcare/programs" variant="secondary">Open wellness programs</ButtonLink>
            </div>
          </SectionCard>

          <SectionCard title="Patient profile">
            <div className="status-list">
              <div><span>Patient code</span><strong>{patient.patientCode}</strong></div>
              <div><span>Blood group</span><strong>{patient.bloodGroup ?? "—"}</strong></div>
              <div><span>Date of birth</span><strong>{patient.dateOfBirth ? formatDisplayDate(patient.dateOfBirth) : "—"}</strong></div>
              <div><span>Diabetes</span><strong>{patient.clinicalProfile?.diabetesStatus ?? "UNKNOWN"}</strong></div>
              <div><span>Hypertension</span><strong>{patient.clinicalProfile?.hypertensionStatus ?? "UNKNOWN"}</strong></div>
            </div>
          </SectionCard>

          <SectionCard title="Medical history">
            <div className="appointment-detail-copy">
              <div><span>Allergies</span><p>{display(patient.allergies)}</p></div>
              <div><span>Chronic conditions</span><p>{display(patient.clinicalProfile?.chronicConditions)}</p></div>
              <div><span>Current medications</span><p>{display(patient.clinicalProfile?.currentMedications)}</p></div>
              <div><span>Past medical history</span><p>{display(patient.clinicalProfile?.pastMedicalHistory)}</p></div>
            </div>
          </SectionCard>
        </div>
      </div>
    </>
  );
}
