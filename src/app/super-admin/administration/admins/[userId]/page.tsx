import { notFound } from "next/navigation";
import { AdminAccessBuilder, type AdminAccessRole } from "@/components/rbac/admin-access-builder";
import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import type { DataScopeValue } from "@/lib/rbac/catalog";

const formatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function actionTone(action: string): "success" | "warning" | "danger" | "info" {
  if (action === "ARCHIVE") return "danger";
  if (action === "STATUS_CHANGE") return "warning";
  if (action === "CREATE") return "success";
  return "info";
}

export default async function EditAdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [{ userId }, query] = await Promise.all([params, searchParams]);
  await requireSuperAdminSession();
  const [admin, roles, activities] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      include: { roles: { include: { role: true } }, sessions: { where: { revokedAt: null, expiresAt: { gt: new Date() } } } },
    }),
    db.role.findMany({
      where: { isAdminRole: true, status: "ACTIVE" },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      include: {
        permissions: {
          where: { allowed: true },
          include: { permission: { select: { department: true } } },
        },
      },
    }),
    db.auditLog.findMany({ where: { targetId: userId }, orderBy: { createdAt: "desc" }, take: 20, include: { actor: { select: { name: true } } } }),
  ]);
  if (!admin || admin.isSuperAdmin) notFound();

  const isArchived = admin.status === "ARCHIVED";
  const accessRoles: AdminAccessRole[] = roles.map((role) => ({
    id: role.id,
    name: role.name,
    code: role.code,
    description: role.description,
    defaultDataScope: role.defaultDataScope as DataScopeValue,
    isMasterAdmin: role.isMasterAdmin,
    permissionCount: role.permissions.length,
    departments: [...new Set(role.permissions.map((item) => item.permission.department))],
  }));
  const initialAssignments = Object.fromEntries(
    admin.roles.map((item) => [item.roleId, item.dataScope as DataScopeValue]),
  );

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Super Admin", href: "/super-admin" }, { label: "Admins", href: "/super-admin/administration/admins" }, { label: admin.name }]}
        description="Manage identity, lifecycle status, role assignments, and role-specific data scope."
        eyebrow="Admin control"
        title={admin.name}
      />
      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}
      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}
      <SectionCard title="Admin configuration" description={isArchived ? "Archived account. Restore it before editing permissions." : `${admin.sessions.length} active session(s). Current status: ${admin.status}.`}>
        <form action={`/api/super-admin/admins/${admin.id}`} className="rbac-form" method="post">
          <div className="rbac-form-grid">
            <label><span>Full name</span><input defaultValue={admin.name} disabled={isArchived} name="name" required /></label>
            <label><span>Email</span><input defaultValue={admin.email ?? ""} disabled={isArchived} name="email" required type="email" /></label>
            <label><span>Status</span><select defaultValue={admin.status} disabled={isArchived} name="status"><option value="ACTIVE">ACTIVE</option><option value="SUSPENDED">SUSPENDED</option>{isArchived ? <option value="ARCHIVED">ARCHIVED</option> : null}</select></label>
          </div>
          <fieldset className="permission-fieldset permission-fieldset-access-builder">
            <legend>Roles, department filters & individual data scope</legend>
            <AdminAccessBuilder disabled={isArchived} initialAssignments={initialAssignments} roles={accessRoles} />
          </fieldset>
          <div className="rbac-form-actions">
            <button className="ui-button ui-button-primary" disabled={isArchived} type="submit">{isArchived ? "Unarchive account to edit" : "Save and refresh permissions"}</button>
          </div>
        </form>
        {isArchived ? (
          <div className="danger-zone-row is-restore-zone">
            <div><strong>Unarchive admin account</strong><p>Reactivates sign-in while preserving roles and the complete audit trail.</p></div>
            <form action={`/api/super-admin/admins/${admin.id}/restore`} method="post"><button className="ui-button ui-button-primary" type="submit">Unarchive account</button></form>
          </div>
        ) : (
          <div className="danger-zone-row">
            <div><strong>Archive admin account</strong><p>Revokes all sessions and preserves the audit trail. Archived accounts cannot sign in.</p></div>
            <form action={`/api/super-admin/admins/${admin.id}/archive`} method="post"><button className="ui-button ui-button-secondary" type="submit">Archive account</button></form>
          </div>
        )}
      </SectionCard>
      <SectionCard title="Recent admin action history" description="Latest account-targeted audit events.">
        <div className="admin-audit-list">
          {activities.map((event) => (
            <article key={event.id}>
              <div className="admin-audit-primary">
                <StatusBadge tone={actionTone(event.action)}>{event.action.replaceAll("_", " ")}</StatusBadge>
                <strong>{event.actor?.name ?? "System"}</strong>
              </div>
              <time dateTime={event.createdAt.toISOString()}>{formatter.format(event.createdAt)}</time>
              <span className="admin-audit-target">{event.targetType}</span>
            </article>
          ))}
          {activities.length === 0 ? <p className="panel-empty-state">No account activity recorded.</p> : null}
        </div>
      </SectionCard>
    </>
  );
}
