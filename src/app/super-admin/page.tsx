import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthAlert, AuthShell } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { ButtonLink, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { getCurrentSession, isAdminUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";
import { hiddenNavigationHrefs } from "@/lib/navigation/runtime";
import { operationsSnapshot } from "@/lib/operations/queries";

export default async function SuperAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; returnTo?: string }>;
}) {
  const params = await searchParams;
  const { locale } = await getUiPreferences();
  const session = await getCurrentSession();

  if (!session) {
    const returnTo =
      params.returnTo?.startsWith("/super-admin") && !params.returnTo.startsWith("//")
        ? params.returnTo
        : "/super-admin";

    return (
      <AuthShell
        eyebrow={uiText(locale, "auth.ownerOnly")}
        title={uiText(locale, "auth.superAdminSignIn")}
        description={uiText(locale, "auth.ownerSignInDescription")}
        footer={<p>{uiText(locale, "auth.adminSignIn")} <Link href="/admin-login">{uiText(locale, "auth.openAdmin")}</Link> · {uiText(locale, "auth.memberAccount")} <Link href="/login">{uiText(locale, "auth.memberSignIn")}</Link></p>}
      >
        {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
        <form action="/api/super-admin/login" className="auth-form" method="post">
          <input name="returnTo" type="hidden" value={returnTo} />
          <label className="auth-field">
            <span>{uiText(locale, "auth.superAdminEmail")}</span>
            <input
              autoComplete="username"
              maxLength={254}
              name="email"
              placeholder={uiText(locale, "auth.superAdminEmail")}
              required
              type="email"
            />
          </label>
          <PasswordInput
            autoComplete="current-password"
            label={uiText(locale, "auth.superAdminPassword")}
            name="password"
            placeholder={uiText(locale, "auth.ownerPasswordPlaceholder")}
          />
          <p className="auth-field-help">{uiText(locale, "auth.ownerCredentialHelp")}</p>
          <button className="public-primary-button auth-submit" type="submit">
            {uiText(locale, "auth.openSuperAdmin")}
          </button>
        </form>
      </AuthShell>
    );
  }

  if (!session.user.isSuperAdmin) {
    redirect(
      isAdminUser(session.user)
        ? "/admin?error=owner-access-required"
        : "/dashboard?error=owner-access-required",
    );
  }

  const [
    admins,
    activeAdminCount,
    suspendedAdminCount,
    adminRoleCount,
    permissionCount,
    securityEvents,
    publicHidden,
    dashboardHidden,
    adminHidden,
    operations,
  ] = await Promise.all([
    db.user.findMany({
      where: {
        isSuperAdmin: false,
        status: { not: "ARCHIVED" },
        roles: { some: { role: { isAdminRole: true } } },
      },
      include: {
        roles: {
          where: { role: { isAdminRole: true } },
          include: { role: true },
          orderBy: { assignedAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    db.user.count({
      where: {
        isSuperAdmin: false,
        status: "ACTIVE",
        roles: { some: { role: { isAdminRole: true } } },
      },
    }),
    db.user.count({
      where: {
        isSuperAdmin: false,
        status: "SUSPENDED",
        roles: { some: { role: { isAdminRole: true } } },
      },
    }),
    db.role.count({ where: { isAdminRole: true, status: "ACTIVE" } }),
    db.permission.count(),
    db.auditLog.count(),
    hiddenNavigationHrefs("PUBLIC_SITE"),
    hiddenNavigationHrefs("USER_DASHBOARD"),
    hiddenNavigationHrefs("ADMIN_PANEL"),
    operationsSnapshot(),
  ]);

  const hiddenNavigationCount =
    publicHidden.size + dashboardHidden.size + adminHidden.size;

  const departmentVisible = (prefixes: string[]) => {
    const hidden = [...publicHidden, ...dashboardHidden, ...adminHidden];
    return !prefixes.some((prefix) =>
      hidden.some((href) => href === prefix || href.startsWith(`${prefix}/`)),
    );
  };

  const healthcareVisible = departmentVisible([
    "/appointment",
    "/doctors",
    "/programs",
    "/dashboard/healthcare",
    "/admin/healthcare",
  ]);
  const commerceVisible = departmentVisible([
    "/shop",
    "/dashboard/shopping",
    "/admin/commerce",
  ]);
  const learningVisible = departmentVisible([
    "/courses",
    "/dashboard/learning",
    "/admin/learning",
  ]);

  return (
    <div className="admin-page information-dashboard owner-information-dashboard">
      <PageHeader
        breadcrumbs={[{ label: "Super Admin" }, { label: "System overview" }]}
        description="Owner-level status, access, visibility, and continuity controls."
        title="System overview"
        actions={
          <div className="page-header-actions">
            <ButtonLink href="/dashboard" icon="profile" variant="secondary">Member account</ButtonLink>
            <ButtonLink href="/super-admin/administration/admins/create" icon="users">Create admin</ButtonLink>
          </div>
        }
      />

      <section className="metric-grid information-dashboard-metrics" aria-label="System summary">
        <MetricCard label="Active admins" value={String(activeAdminCount)} helper={`${suspendedAdminCount} suspended`} icon="users" tone="neutral" />
        <MetricCard label="Admin roles" value={String(adminRoleCount)} helper={`${permissionCount} permission rules`} icon="permission" tone="health" />
        <MetricCard label="Hidden navigation" value={String(hiddenNavigationCount)} helper="Across controlled surfaces" icon="menu" tone={hiddenNavigationCount ? "warning" : "success"} />
        <MetricCard label="Audit events" value={String(securityEvents)} helper="Recorded trail" icon="activity" tone="learning" />
      </section>

      <div className="content-grid content-grid-main information-dashboard-grid owner-dashboard-grid">
        <div className="content-stack">
          <SectionCard
            className="information-attention-card"
            title="Needs attention"
            description="Owner-level items that may need review."
          >
            <div className="task-list information-task-list">
              <article className="task-item">
                <div>
                  <strong>{hiddenNavigationCount} hidden navigation entr{hiddenNavigationCount === 1 ? "y" : "ies"}</strong>
                  <span>Public website, member dashboard, and admin panel</span>
                </div>
                <div className="information-task-action">
                  <StatusBadge tone={hiddenNavigationCount ? "warning" : "success"}>
                    {hiddenNavigationCount ? "Review" : "Clear"}
                  </StatusBadge>
                  <Link className="table-action-link" href="/super-admin/control/navigation">Open</Link>
                </div>
              </article>

              <article className="task-item">
                <div>
                  <strong>{suspendedAdminCount} suspended admin account{suspendedAdminCount === 1 ? "" : "s"}</strong>
                  <span>Administration</span>
                </div>
                <div className="information-task-action">
                  <StatusBadge tone={suspendedAdminCount ? "warning" : "success"}>
                    {suspendedAdminCount ? "Review" : "Clear"}
                  </StatusBadge>
                  <Link className="table-action-link" href="/super-admin/administration/admins">Open</Link>
                </div>
              </article>

              <article className="task-item">
                <div>
                  <strong>Latest backup evidence</strong>
                  <span>{operations.latestBackup ? "Backup evidence is reported." : "No backup evidence is currently reported."}</span>
                </div>
                <div className="information-task-action">
                  <StatusBadge tone={operations.latestBackup ? "success" : "warning"}>
                    {operations.latestBackup ? "Reported" : "Review"}
                  </StatusBadge>
                  <Link className="table-action-link" href="/super-admin/backup">Open</Link>
                </div>
              </article>

              <article className="task-item">
                <div>
                  <strong>Restore verification</strong>
                  <span>{operations.latestRestoreTest ? "Restore-test evidence is reported." : "No restore-test evidence is currently reported."}</span>
                </div>
                <div className="information-task-action">
                  <StatusBadge tone={operations.latestRestoreTest ? "success" : "warning"}>
                    {operations.latestRestoreTest ? "Reported" : "Review"}
                  </StatusBadge>
                  <Link className="table-action-link" href="/super-admin/backup">Open</Link>
                </div>
              </article>
            </div>
          </SectionCard>

          <SectionCard
            className="owner-admin-access-card"
            title="Admin access"
            description={`${admins.length} recent operational account${admins.length === 1 ? "" : "s"}`}
            action={<ButtonLink href="/super-admin/administration/admins" variant="quiet">Manage admins</ButtonLink>}
          >
            <div className="data-table-wrap">
              <table className="data-table owner-admin-access-table">
                <thead>
                  <tr>
                    <th>Admin</th>
                    <th>Primary role</th>
                    <th>Scope</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {admins.map((admin) => {
                    const adminRoles = admin.roles;
                    const primaryRole =
                      adminRoles.find(({ role }) => role.isMasterAdmin) ?? adminRoles[0];
                    const scopes = [...new Set(adminRoles.map(({ dataScope }) => dataScope))];
                    const scopeLabel = scopes.includes("ALL")
                      ? "ALL"
                      : scopes.slice(0, 2).join(", ") || "—";

                    return (
                      <tr key={admin.id}>
                        <td>
                          <strong>{admin.name}</strong>
                          <span>{admin.email ?? admin.phone ?? "No contact"}</span>
                        </td>
                        <td>
                          <strong>{primaryRole?.role.name ?? "No admin role"}</strong>
                          <span>{adminRoles.length > 1 ? `+${adminRoles.length - 1} more role${adminRoles.length === 2 ? "" : "s"}` : "Assigned role"}</span>
                        </td>
                        <td>
                          <strong>{scopeLabel}</strong>
                          <span>{scopes.length > 2 && !scopes.includes("ALL") ? `+${scopes.length - 2} more scopes` : "Data scope"}</span>
                        </td>
                        <td>
                          <StatusBadge tone={admin.status === "ACTIVE" ? "success" : admin.status === "SUSPENDED" ? "danger" : "neutral"}>
                            {admin.status}
                          </StatusBadge>
                        </td>
                      </tr>
                    );
                  })}
                  {admins.length === 0 ? <tr><td colSpan={4}><span>No admin account has been created yet.</span></td></tr> : null}
                </tbody>
              </table>
            </div>
          </SectionCard>

          <SectionCard title="Platform surfaces" description="Current visibility state for each major interface.">
            <div className="surface-control-list owner-surface-list">
              <article>
                <div className="surface-control-icon"><span>PU</span></div>
                <div><strong>Public website</strong><p>{publicHidden.size ? `${publicHidden.size} navigation entries hidden` : "All configured public navigation is visible"}</p></div>
                <div className="information-task-action">
                  <StatusBadge tone={publicHidden.size ? "warning" : "success"}>{publicHidden.size ? "Review" : "Visible"}</StatusBadge>
                  <Link className="table-action-link" href="/super-admin/control/public-site">Open</Link>
                </div>
              </article>
              <article>
                <div className="surface-control-icon"><span>UD</span></div>
                <div><strong>User dashboard</strong><p>{dashboardHidden.size ? `${dashboardHidden.size} navigation entries hidden` : "All configured member navigation is visible"}</p></div>
                <div className="information-task-action">
                  <StatusBadge tone={dashboardHidden.size ? "warning" : "success"}>{dashboardHidden.size ? "Review" : "Visible"}</StatusBadge>
                  <Link className="table-action-link" href="/super-admin/control/dashboard">Open</Link>
                </div>
              </article>
              <article>
                <div className="surface-control-icon"><span>AP</span></div>
                <div><strong>Admin panel</strong><p>{adminHidden.size ? `${adminHidden.size} navigation entries hidden` : "All configured admin navigation is visible"}</p></div>
                <div className="information-task-action">
                  <StatusBadge tone={adminHidden.size ? "warning" : "success"}>{adminHidden.size ? "Review" : "Visible"}</StatusBadge>
                  <Link className="table-action-link" href="/super-admin/control/admin-panel">Open</Link>
                </div>
              </article>
            </div>
          </SectionCard>
        </div>

        <div className="content-stack">
          <SectionCard title="Department controls" description="Operational visibility for the three business areas.">
            <div className="department-control-grid owner-department-grid">
              <article className="department-control-card department-health">
                <span>Healthcare</span>
                <strong>{healthcareVisible ? "Enabled" : "Partially hidden"}</strong>
                <small><Link href="/super-admin/departments/healthcare">Open controls</Link></small>
              </article>
              <article className="department-control-card department-commerce">
                <span>E-commerce</span>
                <strong>{commerceVisible ? "Enabled" : "Partially hidden"}</strong>
                <small><Link href="/super-admin/departments/commerce">Open controls</Link></small>
              </article>
              <article className="department-control-card department-learning">
                <span>Course & learning</span>
                <strong>{learningVisible ? "Enabled" : "Partially hidden"}</strong>
                <small><Link href="/super-admin/departments/learning">Open controls</Link></small>
              </article>
            </div>
          </SectionCard>

          <SectionCard title="Security & continuity" description="Live owner safeguards and evidence.">
            <div className="status-list">
              <div><span>Permission catalog</span><StatusBadge tone="info">{permissionCount} rules</StatusBadge></div>
              <div><span>Failed-login protection</span><StatusBadge tone="success">Configured</StatusBadge></div>
              <div><span>Latest backup</span><StatusBadge tone={operations.latestBackup ? "success" : "warning"}>{operations.latestBackup ? "Reported" : "Not reported"}</StatusBadge></div>
              <div><span>Restore verification</span><StatusBadge tone={operations.latestRestoreTest ? "success" : "warning"}>{operations.latestRestoreTest ? "Reported" : "Not reported"}</StatusBadge></div>
            </div>
          </SectionCard>

          <SectionCard className="member-workspace-card" title="Member account" description="Use the owner identity as a normal Holy Life member when needed.">
            <div className="member-workspace-callout">
              <div>
                <strong>Personal workspace</strong>
                <p>Only your own appointments, health records, courses, orders, payments, saved items, and profile are shown.</p>
              </div>
              <ButtonLink href="/dashboard" icon="profile">Open member account</ButtonLink>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
