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
  const isArchived = user.status === "ARCHIVED";

  const headerAction = adminRole ? (
    <ButtonLink href={`/super-admin/administration/admins/${user.id}`} variant="secondary">Edit admin access</ButtonLink>
  ) : !isArchived ? (
    <ButtonLink href={`/super-admin/administration/admins/create?promote=${encodeURIComponent(user.id)}`} variant="secondary">Promote to admin</ButtonLink>
  ) : undefined;

  return (
    <>
      <PageHeader
        actions={headerAction}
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

      <div className="user-control-overview-grid">
        <SectionCard title="Account identity" description="Core identity and connected profile types.">
          <dl className="user-control-detail-list">
            <div><dt>Name</dt><dd>{user.name}</dd></div>
            <div><dt>Email</dt><dd>{user.email ?? "—"}</dd></div>
            <div><dt>Phone</dt><dd>{user.phone ?? "—"}</dd></div>
            <div><dt>Created</dt><dd>{formatter.format(user.createdAt)}</dd></div>
            <div><dt>Last login</dt><dd>{user.lastLoginAt ? formatter.format(user.lastLoginAt) : "Never"}</dd></div>
            <div><dt>Profiles</dt><dd>{[user.patientProfile ? "Patient" : null, user.doctorProfile ? "Doctor" : null, user.instructorProfile ? "Instructor" : null].filter(Boolean).join(", ") || "Member"}</dd></div>
          </dl>
        </SectionCard>

        <SectionCard
          title="Account control"
          description={isArchived ? "Archived accounts cannot sign in. Unarchive keeps identity, roles, linked records, and audit history." : "Suspend access, revoke live sessions when needed, or archive the account while preserving history."}
        >
          <div className="user-control-actions">
            {isArchived ? (
              <>
                <form action={`/api/super-admin/users/${user.id}/restore`} method="post">
                  <button className="ui-button ui-button-primary" type="submit">Unarchive account</button>
                </form>
                <StatusBadge tone={statusTone(user.status)}>ARCHIVED</StatusBadge>
              </>
            ) : (
              <>
                <form action={`/api/super-admin/users/${user.id}/status`} method="post">
                  <input name="status" type="hidden" value={user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"} />
                  <button className={`ui-button ${user.status === "ACTIVE" ? "ui-button-secondary" : "ui-button-primary"}`} type="submit">{user.status === "ACTIVE" ? "Suspend account" : "Activate account"}</button>
                </form>
                {user.sessions.length > 0 ? (
                  <form action={`/api/super-admin/users/${user.id}/revoke-sessions`} method="post">
                    <button className="ui-button ui-button-secondary" type="submit">Revoke {user.sessions.length} active session{user.sessions.length === 1 ? "" : "s"}</button>
                  </form>
                ) : null}
                <form action={`/api/super-admin/users/${user.id}/archive`} method="post">
                  <button className="ui-button ui-button-quiet user-control-archive-button" type="submit">Archive account</button>
                </form>
              </>
            )}
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Roles & scope" description="Admin permissions remain role-based and auditable.">
        <div className="user-control-role-list user-control-role-grid">
          {user.roles.map(({ role, dataScope }) => (
            <article key={role.id}>
              <div>
                <strong>{role.name}</strong>
                <span>{role.isAdminRole ? "Administrative role" : "Member role"}</span>
              </div>
              <StatusBadge tone={role.isAdminRole ? "info" : "neutral"}>{dataScope}</StatusBadge>
            </article>
          ))}
          {user.roles.length === 0 ? <p className="panel-empty-state">No explicit role assignment.</p> : null}
        </div>
      </SectionCard>

      <SectionCard title="Active sessions" description="Recent active browser/device sessions for this account.">
        <div className="activity-list user-control-session-list">
          {user.sessions.map((session) => <article key={session.id}><div><strong>{session.deviceLabel ?? "Unknown device"}</strong><span>{session.ipAddress ?? "Unknown IP"} · last seen {formatter.format(session.lastSeenAt)}</span></div><StatusBadge tone="success">Active</StatusBadge></article>)}
          {user.sessions.length === 0 ? <p className="panel-empty-state">No active sessions.</p> : null}
        </div>
      </SectionCard>
    </>
  );
}
