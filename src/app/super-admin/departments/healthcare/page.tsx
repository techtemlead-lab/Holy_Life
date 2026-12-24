import { ButtonLink, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { getRecordingEnabledDoctorIds } from "@/lib/consultation/recordings-service";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SuperAdminHealthcareDepartmentPage({
  searchParams,
}: {
  searchParams?: Promise<{ success?: string; error?: string }>;
}) {
  await requireSuperAdminSession("/super-admin/departments/healthcare");

  const [query, activeDoctors, activePatients, pendingAppointments, activePrograms, departments, doctors, recordingEnabledIds] = await Promise.all([
    searchParams ? searchParams : Promise.resolve({} as { success?: string; error?: string }),
    db.doctorProfile.count({ where: { status: "ACTIVE" } }),
    db.patientProfile.count({ where: { status: "ACTIVE" } }),
    db.appointment.count({ where: { status: "PENDING" } }),
    db.wellnessProgram.count({ where: { status: "ACTIVE" } }),
    db.medicalDepartment.findMany({
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, nameBn: true, isActive: true, _count: { select: { doctors: true, appointments: true } } },
      take: 24,
    }),
    db.doctorProfile.findMany({
      where: { status: { not: "ARCHIVED" } },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
        status: true,
        department: { select: { name: true } },
      },
      take: 50,
    }),
    getRecordingEnabledDoctorIds(),
  ]);

  return (
    <div className="admin-page department-control-page department-control-healthcare">
      <PageHeader
        breadcrumbs={[{ label: "Super Admin", href: "/super-admin" }, { label: "Department control", href: "/super-admin/control/departments" }, { label: "Healthcare" }]}
        eyebrow="Owner department overview"
        title="Healthcare control"
        description="Owner-level visibility into doctors, patients, appointments, wellness programs, and medical departments. Operational work continues in the same permission-aware Admin workspace."
        actions={<ButtonLink href="/admin/healthcare/appointments" icon="calendar">Open healthcare operations</ButtonLink>}
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <div className="metric-grid metric-grid-four department-control-metrics">
        <MetricCard icon="doctor" label="Active doctors" value={String(activeDoctors)} helper="Available profiles" tone="health" />
        <MetricCard icon="users" label="Active patients" value={String(activePatients)} helper="Patient records" tone="health" />
        <MetricCard icon="calendar" label="Pending appointments" value={String(pendingAppointments)} helper="Needs operational review" tone={pendingAppointments ? "warning" : "success"} />
        <MetricCard icon="heart" label="Active wellness programs" value={String(activePrograms)} helper="Local programs" tone="health" />
      </div>

      <div className="two-column-grid department-healthcare-grid">
        <SectionCard className="department-operational-card" title="Operational access" description="Open the healthcare workspace you need.">
          <div className="platform-control-grid department-action-grid">
            <ButtonLink href="/admin/healthcare/doctors" variant="secondary">Doctors</ButtonLink>
            <ButtonLink href="/admin/healthcare/appointments" variant="secondary">Appointments</ButtonLink>
            <ButtonLink href="/admin/healthcare/patients" variant="secondary">Patients</ButtonLink>
            <ButtonLink href="/admin/healthcare/prescriptions" variant="secondary">Prescriptions</ButtonLink>
            <ButtonLink href="/admin/healthcare/programs" variant="secondary">Wellness programs</ButtonLink>
            <ButtonLink href="/admin/healthcare/schedules" variant="secondary">Schedules</ButtonLink>
          </div>
        </SectionCard>
        <SectionCard className="department-boundary-card" title="Control boundary" description="Owner access remains inside the clinical security boundary.">
          <div className="settings-list">
            <div><span><strong>Primary owner</strong><small>Protected Super Admin control remains owner-only.</small></span><StatusBadge tone="success">Protected</StatusBadge></div>
            <div><span><strong>Admin access</strong><small>Role permission plus OWN / ASSIGNED / DEPARTMENT / BRANCH / ALL data scopes.</small></span><StatusBadge tone="info">Scoped</StatusBadge></div>
            <div><span><strong>Clinical mutations</strong><small>Permission checks and audit events remain server enforced.</small></span><StatusBadge tone="success">Enforced</StatusBadge></div>
          </div>
        </SectionCard>
      </div>

      <SectionCard
        className="department-data-card"
        title="Video call recording access"
        description="Super Admin control: when enabled for a doctor, both the doctor and the patient can record. Doctor recordings are shared with both; patient recordings remain private to that patient only."
      >
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Doctor</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Recording access</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {doctors.map((doctor) => {
                const enabled = recordingEnabledIds.has(doctor.id);
                return (
                  <TableRow key={doctor.id}>
                    <TableCell>
                      <strong>{doctor.name}</strong>
                      <span className="ml-2 font-mono text-xs text-muted-foreground">{doctor.code}</span>
                    </TableCell>
                    <TableCell>{doctor.department.name}</TableCell>
                    <TableCell>
                      <StatusBadge tone={enabled ? "success" : "neutral"}>
                        {enabled ? "ENABLED" : "DISABLED"}
                      </StatusBadge>
                    </TableCell>
                    <TableCell>
                      <form action="/api/super-admin/healthcare/recording-access" method="post">
                        <input name="doctorId" type="hidden" value={doctor.id} />
                        <input name="enabled" type="hidden" value={enabled ? "false" : "true"} />
                        <input name="returnTo" type="hidden" value="/super-admin/departments/healthcare" />
                        <button
                          className={`ui-button ${enabled ? "ui-button-quiet" : "ui-button-primary"}`}
                          type="submit"
                        >
                          {enabled ? "Disable recording" : "Enable recording"}
                        </button>
                      </form>
                    </TableCell>
                  </TableRow>
                );
              })}
              {!doctors.length ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4}>No doctor profiles found yet.</TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>

      <SectionCard className="department-data-card" title="Medical departments" description={`${departments.length} configured departments`} action={<ButtonLink href="/admin/healthcare/departments" variant="quiet">Manage departments</ButtonLink>}>
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Department</TableHead><TableHead>Doctors</TableHead><TableHead>Appointments</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {departments.map((department) => (
                <TableRow key={department.id}>
                  <TableCell><strong>{department.name}</strong>{department.nameBn ? <span>{department.nameBn}</span> : null}</TableCell>
                  <TableCell className="tabular-nums">{department._count.doctors}</TableCell>
                  <TableCell className="tabular-nums">{department._count.appointments}</TableCell>
                  <TableCell><StatusBadge tone={department.isActive ? "success" : "neutral"}>{department.isActive ? "ACTIVE" : "INACTIVE"}</StatusBadge></TableCell>
                </TableRow>
              ))}
              {!departments.length ? <TableRow className="hover:bg-transparent"><TableCell colSpan={4}>No medical departments have been created yet.</TableCell></TableRow> : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
