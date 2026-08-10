import { notFound } from "next/navigation";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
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

export default async function UserControlPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  await requireSuperAdminSession();
  const [{ userId }, query] = await Promise.all([params, searchParams]);
  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      roles: { include: { role: true }, orderBy: { assignedAt: "asc" } },
      sessions: { where: { revokedAt: null, expiresAt: { gt: new Date() } }, orderBy: { lastSeenAt: "desc" } },
      doctorProfile: { select: { id: true } },
      instructorProfile: { select: { id: true } },
      patientProfile: { select: { id: true } },
      _count: { select: { appointments: true, commerceOrders: true, courseEnrollments: true } },
    },
  });
  if (!user || user.isSuperAdmin) notFound();
  const adminRole = user.roles.find(({ role }) => role.isAdminRole);

  return (
    <>
      <PageHeader
        actions={adminRole ? <ButtonLink href={`/super-admin/administration/admins/${user.id}`} variant="secondary">Edit admin access</ButtonLink> : undefined}
        breadcrumbs={[{ label: "Super Admin", href: "/super-admin" }, { label: "Users", href: "/super-admin/administration/users" }, { label: user.name }]}
        description="Owner-only account lifecycle, session, identity, and linked-service overview."
        eyebrow="User control"
        title={user.name}
      />
      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}
      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}

      <div className="metric-grid metric-grid-four rbac-summary-grid">
        <article className="rbac-summary-card"><span>Status</span><strong className="user-control-metric-text">{user.status}</strong></article>
        <article className="rbac-summary-card"><span>Appointments</span><strong>{user._count.appointments}</strong></article>
        <article className="rbac-summary-card"><span>Orders</span><strong>{user._count.commerceOrders}</strong></article>
        <article className="rbac-summary-card"><span>Enrollments</span><strong>{user._count.courseEnrollments}</strong></article>
      </div>

      <div className="two-column-grid user-control-layout">
        <SectionCard title="Account identity" description="Core identity and connected profile types.">
          <div className="user-control-detail-list">
            <div><span>Name</span><strong>{user.name}</strong></div>
            <div><span>Email</span><strong>{user.email ?? "—"}</strong></div>
            <div><span>Phone</span><strong>{user.phone ?? "—"}</strong></div>
            <div><span>Created</span><strong>{formatter.format(user.createdAt)}</strong></div>
            <div><span>Last login</span><strong>{user.lastLoginAt ? formatter.format(user.lastLoginAt) : "Never"}</strong></div>
            <div><span>Profiles</span><strong>{[user.patientProfile ? "Patient" : null, user.doctorProfile ? "Doctor" : null, user.instructorProfile ? "Instructor" : null].filter(Boolean).join(", ") || "Member"}</strong></div>
          </div>
        </SectionCard>

        <SectionCard title="Roles & scope" description="Admin permissions remain role-based and auditable.">
          <div className="table-status-stack user-control-role-stack">
            {user.roles.map(({ role, dataScope }) => <StatusBadge key={role.id} tone={role.isAdminRole ? "info" : "neutral"}>{role.name} · {dataScope}</StatusBadge>)}
            {user.roles.length === 0 ? <span>No explicit role assignment.</span> : null}
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Account control" description="Suspension immediately revokes active sessions. Archive is permanent from this screen and preserves audit history.">
        <div className="user-control-actions">
          {user.status !== "ARCHIVED" ? (
            <form action={`/api/super-admin/users/${user.id}/status`} method="post">
              <input name="status" type="hidden" value={user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"} />
              <button className={`ui-button ${user.status === "ACTIVE" ? "ui-button-secondary" : "ui-button-primary"}`} type="submit">{user.status === "ACTIVE" ? "Suspend account" : "Activate account"}</button>
            </form>
          ) : null}
          <form action={`/api/super-admin/users/${user.id}/revoke-sessions`} method="post">
            <button className="ui-button ui-button-secondary" disabled={user.sessions.length === 0} type="submit">Revoke {user.sessions.length} active session{user.sessions.length === 1 ? "" : "s"}</button>
          </form>
          {user.status !== "ARCHIVED" ? (
            <form action={`/api/super-admin/users/${user.id}/archive`} method="post">
              <button className="ui-button ui-button-quiet user-control-archive-button" type="submit">Archive account</button>
            </form>
          ) : <StatusBadge tone={statusTone(user.status)}>ARCHIVED</StatusBadge>}
        </div>
      </SectionCard>

      <SectionCard title="Active sessions" description="Recent active browser/device sessions for this account.">
        <div className="activity-list">
          {user.sessions.map((session) => <article key={session.id}><div><strong>{session.deviceLabel ?? "Unknown device"}</strong><span>{session.ipAddress ?? "Unknown IP"} · last seen {formatter.format(session.lastSeenAt)}</span></div><StatusBadge tone="success">Active</StatusBadge></article>)}
          {user.sessions.length === 0 ? <p>No active sessions.</p> : null}
        </div>
      </SectionCard>
    </>
  );
}
