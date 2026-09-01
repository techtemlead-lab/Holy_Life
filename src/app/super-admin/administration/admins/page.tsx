import { ButtonLink, ManagementModeTabs, ManagementSearch, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

const formatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function statusTone(status: string): "success" | "warning" | "danger" | "neutral" {
  if (status === "ACTIVE") return "success";
  if (status === "INVITED") return "warning";
  if (status === "SUSPENDED") return "danger";
  return "neutral";
}

export default async function AdminManagementPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; q?: string; status?: string; roleId?: string; sessions?: string }>;
}) {
  const params = await searchParams;
  await requireSuperAdminSession();
  const now = new Date(); const q=(params.q??"").trim().slice(0,120).toLocaleLowerCase(); const status=params.status??""; const roleId=params.roleId??""; const sessions=["ACTIVE","NONE"].includes(params.sessions??"")?params.sessions??"":"";
  const [rawAdmins, invitations, roles] = await Promise.all([
    db.user.findMany({
      where: {
        isSuperAdmin: false,
        roles: { some: { role: { isAdminRole: true } } },
      },
      orderBy: { createdAt: "desc" },
      include: {
        roles: { include: { role: true }, orderBy: { assignedAt: "asc" } },
        sessions: { where: { revokedAt: null, expiresAt: { gt: now } }, select: { id: true } },
      },
    }),
    db.adminInvitation.findMany({
      where: { consumedAt: null, revokedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: "desc" },
      include: { roles: { include: { role: true } } },
    }),
    db.role.findMany({ where: { isAdminRole: true, status: "ACTIVE" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const admins=rawAdmins.filter(admin=>(!q||[admin.name,admin.email,admin.phone,...admin.roles.map(item=>item.role.name)].some(value=>String(value??"").toLocaleLowerCase().includes(q)))&&(!status||admin.status===status)&&(!roleId||admin.roles.some(item=>item.role.id===roleId))&&(!sessions||(sessions==="ACTIVE"?admin.sessions.length>0:admin.sessions.length===0)));

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Super Admin", href: "/super-admin" },
          { label: "Administration" },
          { label: "Admins" },
        ]}
        description="Create, invite, assign multiple roles, control data scope, suspend, archive, and revoke sessions. The primary owner is protected."
        eyebrow="Admin access control"
        title="Admin management"
      />
      <ManagementModeTabs addHref="/super-admin/administration/admins/create" addLabel="Add admin" baseHref="/super-admin/administration/admins" dataLabel="Admins" mode="data" />
      {params.error ? <div className="panel-inline-alert panel-inline-alert-error">{params.error}</div> : null}
      {params.success ? <div className="panel-inline-alert panel-inline-alert-success">{params.success}</div> : null}

      <div className="metric-grid metric-grid-four rbac-summary-grid">
        <article className="rbac-summary-card"><span>Admin accounts</span><strong>{admins.length}</strong></article>
        <article className="rbac-summary-card"><span>Active</span><strong>{admins.filter((item) => item.status === "ACTIVE").length}</strong></article>
        <article className="rbac-summary-card"><span>Pending invites</span><strong>{invitations.length}</strong></article>
        <article className="rbac-summary-card"><span>Active sessions</span><strong>{admins.reduce((sum, item) => sum + item.sessions.length, 0)}</strong></article>
      </div>

      <ManagementSearch action="/super-admin/administration/admins" filterCount={3} hasActiveFilters={Boolean(status||roleId||sessions)} placeholder="Search admin name, contact or role" query={params.q??""} resultLabel={`${admins.length} shown`}><select aria-label="Filter admins by status" className="management-filter-control" defaultValue={status} name="status"><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="INVITED">Invited</option><option value="SUSPENDED">Suspended</option><option value="ARCHIVED">Archived</option></select><select aria-label="Filter admins by role" className="management-filter-control" defaultValue={roleId} name="roleId"><option value="">All roles</option>{roles.map(role=><option key={role.id} value={role.id}>{role.name}</option>)}</select><select aria-label="Filter admins by active sessions" className="management-filter-control" defaultValue={sessions} name="sessions"><option value="">Any sessions</option><option value="ACTIVE">Has active session</option><option value="NONE">No active session</option></select></ManagementSearch>
      <SectionCard title="Admin accounts" description="Archive-only lifecycle preserves audit history. System owner accounts never appear in this list.">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Admin</th><th>Roles & scope</th><th>Sessions</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {admins.map((admin) => (
                <tr key={admin.id}>
                  <td><strong>{admin.name}</strong><span>{admin.email ?? admin.phone ?? "No contact"}<br />Created {formatter.format(admin.createdAt)}</span></td>
                  <td>
                    <div className="table-status-stack">
                      {admin.roles.map(({ role, dataScope }) => (
                        <StatusBadge key={role.id} tone={role.status === "ACTIVE" ? "info" : "neutral"}>{role.name} · {dataScope}</StatusBadge>
                      ))}
                    </div>
                  </td>
                  <td><strong>{admin.sessions.length}</strong><span>active</span></td>
                  <td><StatusBadge tone={statusTone(admin.status)}>{admin.status}</StatusBadge></td>
                  <td>
                    <div className="table-action-stack">
                      <ButtonLink href={`/super-admin/administration/admins/${admin.id}`} variant="secondary">Edit</ButtonLink>
                      <form action={`/api/super-admin/admins/${admin.id}/revoke-sessions`} method="post">
                        <button className="ui-button ui-button-secondary" disabled={admin.sessions.length === 0} type="submit">Force logout</button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
              {admins.length === 0 ? <tr><td colSpan={5}><span>No admin account has been created.</span></td></tr> : null}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Pending invitations" description="Invitation links expire automatically and can only be consumed once.">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Invitee</th><th>Roles</th><th>Created</th><th>Expires</th></tr></thead>
            <tbody>
              {invitations.map((invite) => (
                <tr key={invite.id}>
                  <td><strong>{invite.name}</strong><span>{invite.email}</span></td>
                  <td>{invite.roles.map(({ role, dataScope }) => `${role.name} (${dataScope})`).join(", ")}</td>
                  <td>{formatter.format(invite.createdAt)}</td>
                  <td>{formatter.format(invite.expiresAt)}</td>
                </tr>
              ))}
              {invitations.length === 0 ? <tr><td colSpan={4}><span>No active invitation.</span></td></tr> : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </>
  );
}
