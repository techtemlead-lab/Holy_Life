import { ButtonLink, ManagementModeTabs, ManagementSearch, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Admin</TableHead>
                <TableHead>Roles & scope</TableHead>
                <TableHead>Sessions</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {admins.map((admin) => (
                <TableRow key={admin.id}>
                  <TableCell>
                    <strong className="block font-semibold text-foreground">{admin.name}</strong>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {admin.email ?? admin.phone ?? "No contact"}
                      <br />
                      Created {formatter.format(admin.createdAt)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="table-status-stack">
                      {admin.roles.map(({ role, dataScope }) => (
                        <StatusBadge key={role.id} tone={role.status === "ACTIVE" ? "info" : "neutral"}>
                          {role.name} · {dataScope}
                        </StatusBadge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    <strong>{admin.sessions.length}</strong>
                    <span>active</span>
                  </TableCell>
                  <TableCell><StatusBadge tone={statusTone(admin.status)}>{admin.status}</StatusBadge></TableCell>
                  <TableCell className="text-right">
                    <div className="table-action-stack justify-end">
                      <ButtonLink href={`/super-admin/administration/admins/${admin.id}`} variant="secondary">Edit</ButtonLink>
                      <form action={`/api/super-admin/admins/${admin.id}/revoke-sessions`} method="post">
                        <button className="ui-button ui-button-secondary" disabled={admin.sessions.length === 0} type="submit">Force logout</button>
                      </form>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {admins.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell className="py-8 text-center text-xs text-muted-foreground" colSpan={5}>
                    No admin account has been created.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>

      <SectionCard title="Pending invitations" description="Invitation links expire automatically and can only be consumed once.">
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Invitee</TableHead>
                <TableHead>Roles</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Expires</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invitations.map((invite) => (
                <TableRow key={invite.id}>
                  <TableCell><strong>{invite.name}</strong><span>{invite.email}</span></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{invite.roles.map(({ role, dataScope }) => `${role.name} (${dataScope})`).join(", ")}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatter.format(invite.createdAt)}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatter.format(invite.expiresAt)}</TableCell>
                </TableRow>
              ))}
              {invitations.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell className="py-8 text-center text-xs text-muted-foreground" colSpan={4}>
                    No active invitation.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </>
  );
}
