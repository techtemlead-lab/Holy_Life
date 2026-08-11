import { ButtonLink, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SuperAdminHealthcareDepartmentPage() {
  await requireSuperAdminSession("/super-admin/departments/healthcare");

  const [activeDoctors, activePatients, pendingAppointments, activePrograms, departments] = await Promise.all([
    db.doctorProfile.count({ where: { status: "ACTIVE" } }),
    db.patientProfile.count({ where: { status: "ACTIVE" } }),
    db.appointment.count({ where: { status: "PENDING" } }),
    db.wellnessProgram.count({ where: { status: "ACTIVE" } }),
    db.medicalDepartment.findMany({
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, nameBn: true, isActive: true, _count: { select: { doctors: true, appointments: true } } },
      take: 24,
    }),
  ]);

  return (
    <div className="admin-page">
      <PageHeader
        breadcrumbs={[{ label: "Super Admin", href: "/super-admin" }, { label: "Department control", href: "/super-admin/control/departments" }, { label: "Healthcare" }]}
        eyebrow="Owner department overview"
        title="Healthcare control"
        description="Owner-level visibility into doctors, patients, appointments, wellness programs, and medical departments. Operational work continues in the same permission-aware Admin workspace."
        actions={<ButtonLink href="/admin/healthcare/appointments" icon="calendar">Open healthcare operations</ButtonLink>}
      />

      <div className="metric-grid metric-grid-four">
        <MetricCard icon="doctor" label="Active doctors" value={String(activeDoctors)} helper="Available profiles" tone="health" />
        <MetricCard icon="users" label="Active patients" value={String(activePatients)} helper="Patient records" tone="health" />
        <MetricCard icon="calendar" label="Pending appointments" value={String(pendingAppointments)} helper="Needs operational review" tone={pendingAppointments ? "warning" : "success"} />
        <MetricCard icon="heart" label="Active wellness programs" value={String(activePrograms)} helper="Local programs" tone="health" />
      </div>

      <div className="two-column-grid">
        <SectionCard title="Operational access" description="Super Admin includes the complete Master Admin operational surface.">
          <div className="platform-control-grid">
            <ButtonLink href="/admin/healthcare/doctors" variant="secondary">Doctors</ButtonLink>
            <ButtonLink href="/admin/healthcare/appointments" variant="secondary">Appointments</ButtonLink>
            <ButtonLink href="/admin/healthcare/patients" variant="secondary">Patients</ButtonLink>
            <ButtonLink href="/admin/healthcare/prescriptions" variant="secondary">Prescriptions</ButtonLink>
            <ButtonLink href="/admin/healthcare/programs" variant="secondary">Wellness programs</ButtonLink>
            <ButtonLink href="/admin/healthcare/schedules" variant="secondary">Schedules</ButtonLink>
          </div>
        </SectionCard>
        <SectionCard title="Control boundary" description="Owner controls do not bypass healthcare record rules in ordinary Admin accounts.">
          <div className="settings-list">
            <div><span><strong>Primary owner</strong><small>Protected Super Admin control remains owner-only.</small></span><StatusBadge tone="success">Protected</StatusBadge></div>
            <div><span><strong>Admin access</strong><small>Role permission plus OWN / ASSIGNED / DEPARTMENT / BRANCH / ALL data scopes.</small></span><StatusBadge tone="info">Scoped</StatusBadge></div>
            <div><span><strong>Clinical mutations</strong><small>Permission checks and audit events remain server enforced.</small></span><StatusBadge tone="success">Enforced</StatusBadge></div>
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Medical departments" description="Current healthcare department activity at a glance." action={<ButtonLink href="/admin/healthcare/departments" variant="quiet">Manage departments</ButtonLink>}>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Department</th><th>Doctors</th><th>Appointments</th><th>Status</th></tr></thead>
            <tbody>
              {departments.map((department) => (
                <tr key={department.id}>
                  <td><strong>{department.name}</strong>{department.nameBn ? <span>{department.nameBn}</span> : null}</td>
                  <td>{department._count.doctors}</td>
                  <td>{department._count.appointments}</td>
                  <td><StatusBadge tone={department.isActive ? "success" : "neutral"}>{department.isActive ? "ACTIVE" : "INACTIVE"}</StatusBadge></td>
                </tr>
              ))}
              {!departments.length ? <tr><td colSpan={4}>No medical departments have been created yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
