import { ButtonLink, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";

const admins = [
  { name: "Nusrat Jahan", role: "Master Admin", scope: "All operational modules", status: "Active" },
  { name: "Rakib Hasan", role: "E-commerce Manager", scope: "Products, inventory, orders", status: "Active" },
  { name: "Sumaiya Akter", role: "Course Manager", scope: "Courses, lessons, enrollments", status: "Active" },
  { name: "Farhana Islam", role: "Receptionist", scope: "Appointments, patient entry", status: "Suspended" },
];

export default function SuperAdminPage() {
  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Super Admin" }, { label: "System overview" }]}
        description="Owner-level control for admins, permissions, departments, public content, and system safety."
        eyebrow="Owner control center"
        title="System overview"
        actions={<ButtonLink href="/super-admin/administration/admins/create" icon="users">Create admin</ButtonLink>}
      />

      <section className="metric-grid metric-grid-four" aria-label="System summary">
        <MetricCard label="Active admins" value="12" helper="3 custom roles" icon="users" tone="neutral" />
        <MetricCard label="Permission rules" value="84" helper="Across 3 departments" icon="permission" tone="health" />
        <MetricCard label="Public sections" value="18" helper="16 published" icon="globe" tone="learning" />
        <MetricCard label="Security events" value="2" helper="Last 24 hours" icon="shield" tone="warning" />
      </section>

      <div className="content-grid content-grid-main">
        <div className="content-stack">
          <SectionCard
            title="Admin access overview"
            description="Current operational accounts and their assigned scope."
            action={<ButtonLink href="/super-admin/administration/admins/list" variant="quiet">Manage admins</ButtonLink>}
          >
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Admin</th>
                    <th>Role</th>
                    <th>Scope</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {admins.map((admin) => (
                    <tr key={admin.name}>
                      <td><strong>{admin.name}</strong><span>Admin account</span></td>
                      <td>{admin.role}</td>
                      <td>{admin.scope}</td>
                      <td><StatusBadge tone={admin.status === "Active" ? "success" : "danger"}>{admin.status}</StatusBadge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          <SectionCard title="Platform surfaces" description="Visibility and control state for each major interface.">
            <div className="surface-control-list">
              <article>
                <div className="surface-control-icon"><span>PU</span></div>
                <div><strong>Public website</strong><p>Home, appointment, courses, shop, and public content.</p></div>
                <StatusBadge tone="success">Published</StatusBadge>
              </article>
              <article>
                <div className="surface-control-icon"><span>UD</span></div>
                <div><strong>User dashboard</strong><p>Healthcare, learning, shopping, profile, and support.</p></div>
                <StatusBadge tone="success">Enabled</StatusBadge>
              </article>
              <article>
                <div className="surface-control-icon"><span>AP</span></div>
                <div><strong>Admin panel</strong><p>Permission-aware operational workspace.</p></div>
                <StatusBadge tone="success">Enabled</StatusBadge>
              </article>
            </div>
          </SectionCard>
        </div>

        <div className="content-stack">
          <SectionCard title="Department controls" description="The three primary Holy Life business areas.">
            <div className="department-control-grid">
              <article className="department-control-card department-health">
                <span>Healthcare</span><strong>Enabled</strong><small>24 permissions</small>
              </article>
              <article className="department-control-card department-commerce">
                <span>E-commerce</span><strong>Enabled</strong><small>31 permissions</small>
              </article>
              <article className="department-control-card department-learning">
                <span>Course & learning</span><strong>Enabled</strong><small>29 permissions</small>
              </article>
            </div>
          </SectionCard>

          <SectionCard title="Security & backup" description="Owner-only safeguards and operational status.">
            <div className="status-list">
              <div><span>Failed-login protection</span><StatusBadge tone="success">Configured</StatusBadge></div>
              <div><span>Audit logging foundation</span><StatusBadge tone="success">Enabled</StatusBadge></div>
              <div><span>Automated off-server backup</span><StatusBadge tone="warning">Pending Phase 13</StatusBadge></div>
              <div><span>Last restore test</span><StatusBadge tone="neutral">Not run</StatusBadge></div>
            </div>
          </SectionCard>

          <SectionCard title="Architecture note" description="Current deployment decision.">
            <div className="notice-box">
              <strong>Docker Compose is the correct current target</strong>
              <p>Kubernetes remains deferred until multi-node scaling or strict high availability becomes a real requirement.</p>
              <ButtonLink href="/super-admin/settings" variant="quiet">View platform settings</ButtonLink>
            </div>
          </SectionCard>
        </div>
      </div>
    </>
  );
}
