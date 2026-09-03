import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthAlert, AuthShell } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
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
    activeUsers,
    activeAdmins,
    suspendedAdmins,
    adminRoleCount,
    activeDoctors,
    activePatients,
    pendingAppointments,
    activeProducts,
    openOrders,
    openRefunds,
    publishedCourses,
    activeEnrollments,
    certificates,
    publishedPages,
    publishedArticles,
    openSupportTickets,
    pendingPayments,
    auditCount,
    recentAdmins,
    recentAudit,
    publicHidden,
    dashboardHidden,
    adminHidden,
    operations,
  ] = await Promise.all([
    db.user.count({ where: { status: "ACTIVE" } }),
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
    db.doctorProfile.count({ where: { status: "ACTIVE" } }),
    db.patientProfile.count({ where: { status: "ACTIVE" } }),
    db.appointment.count({ where: { status: "PENDING" } }),
    db.product.count({ where: { status: "ACTIVE" } }),
    db.commerceOrder.count({
      where: {
        status: { in: ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED"] },
      },
    }),
    db.refundRequest.count({
      where: { status: { in: ["REQUESTED", "APPROVED"] } },
    }),
    db.course.count({ where: { status: "PUBLISHED" } }),
    db.courseEnrollment.count({ where: { status: "ACTIVE" } }),
    db.courseCertificate.count(),
    db.websitePage.count({ where: { status: "PUBLISHED" } }),
    db.blogPost.count({ where: { status: "PUBLISHED" } }),
    db.supportTicket.count({
      where: {
        status: { in: ["OPEN", "IN_PROGRESS", "WAITING_ON_USER"] },
      },
    }),
    db.paymentTransaction.count({ where: { status: "PENDING" } }),
    db.auditLog.count(),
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
      take: 5,
    }),
    db.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        action: true,
        targetType: true,
        department: true,
        createdAt: true,
        actor: { select: { name: true } },
      },
    }),
    hiddenNavigationHrefs("PUBLIC_SITE"),
    hiddenNavigationHrefs("USER_DASHBOARD"),
    hiddenNavigationHrefs("ADMIN_PANEL"),
    operationsSnapshot(),
  ]);

  const hiddenNavigationCount =
    publicHidden.size + dashboardHidden.size + adminHidden.size;
  const continuityEvidence =
    Number(Boolean(operations.latestBackup)) +
    Number(Boolean(operations.latestRestoreTest));

  return (
    <div className="admin-page summary-dashboard owner-summary-dashboard">
      <PageHeader
        breadcrumbs={[{ label: "Super Admin" }, { label: "System overview" }]}
        description="Live owner summary across Holy Life accounts, operations, content, and controls."
        title="System overview"
        actions={
          <div className="page-header-actions">
            <ButtonLink href="/dashboard" icon="profile" variant="secondary">
              Member account
            </ButtonLink>
            <ButtonLink href="/super-admin/administration/admins/create" icon="users">
              Create admin
            </ButtonLink>
          </div>
        }
      />

      <div className="dashboard-summary-intro">
        <strong>Holy Life system summary</strong>
        <span>Current database totals across the owner-controlled platform.</span>
      </div>

      <div className="dashboard-summary-grid owner-system-summary-grid">
        <SectionCard
          className="dashboard-summary-card dashboard-summary-access"
          title="Accounts & access"
          action={
            <ButtonLink href="/super-admin/administration/admins" variant="quiet">
              Open
            </ButtonLink>
          }
        >
          <div className="dashboard-module-stats">
            <div>
              <span>Active users</span>
              <strong>{activeUsers}</strong>
            </div>
            <div>
              <span>Active admins</span>
              <strong>{activeAdmins}</strong>
            </div>
            <div>
              <span>Admin roles</span>
              <strong>{adminRoleCount}</strong>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          className="dashboard-summary-card dashboard-summary-health"
          title="Healthcare"
          action={
            <ButtonLink href="/super-admin/departments/healthcare" variant="quiet">
              Open
            </ButtonLink>
          }
        >
          <div className="dashboard-module-stats">
            <div>
              <span>Active doctors</span>
              <strong>{activeDoctors}</strong>
            </div>
            <div>
              <span>Active patients</span>
              <strong>{activePatients}</strong>
            </div>
            <div>
              <span>Pending appointments</span>
              <strong>{pendingAppointments}</strong>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          className="dashboard-summary-card dashboard-summary-commerce"
          title="E-commerce"
          action={
            <ButtonLink href="/super-admin/departments/commerce" variant="quiet">
              Open
            </ButtonLink>
          }
        >
          <div className="dashboard-module-stats">
            <div>
              <span>Active products</span>
              <strong>{activeProducts}</strong>
            </div>
            <div>
              <span>Open orders</span>
              <strong>{openOrders}</strong>
            </div>
            <div>
              <span>Open refunds</span>
              <strong>{openRefunds}</strong>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          className="dashboard-summary-card dashboard-summary-learning"
          title="Course & learning"
          action={
            <ButtonLink href="/super-admin/departments/learning" variant="quiet">
              Open
            </ButtonLink>
          }
        >
          <div className="dashboard-module-stats">
            <div>
              <span>Published courses</span>
              <strong>{publishedCourses}</strong>
            </div>
            <div>
              <span>Active enrollments</span>
              <strong>{activeEnrollments}</strong>
            </div>
            <div>
              <span>Certificates</span>
              <strong>{certificates}</strong>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          className="dashboard-summary-card dashboard-summary-website"
          title="Website & content"
          action={
            <ButtonLink href="/admin/website" variant="quiet">
              Open CMS
            </ButtonLink>
          }
        >
          <div className="dashboard-module-stats">
            <div>
              <span>Published pages</span>
              <strong>{publishedPages}</strong>
            </div>
            <div>
              <span>Published articles</span>
              <strong>{publishedArticles}</strong>
            </div>
            <div>
              <span>Hidden navigation</span>
              <strong>{hiddenNavigationCount}</strong>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          className="dashboard-summary-card dashboard-summary-operations"
          title="Operations & assurance"
          action={
            <ButtonLink href="/admin" variant="quiet">
              Open
            </ButtonLink>
          }
        >
          <div className="dashboard-module-stats">
            <div>
              <span>Open support</span>
              <strong>{openSupportTickets}</strong>
            </div>
            <div>
              <span>Payment reviews</span>
              <strong>{pendingPayments}</strong>
            </div>
            <div>
              <span>Continuity evidence</span>
              <strong>{continuityEvidence}/2</strong>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="dashboard-detail-grid">
        <SectionCard
          className="dashboard-recent-card"
          title="Recent admin accounts"
          action={
            <ButtonLink href="/super-admin/administration/admins" variant="quiet">
              Open admins
            </ButtonLink>
          }
        >
          <div className="data-table-wrap">
            <table className="data-table dashboard-compact-table">
              <thead>
                <tr>
                  <th>Admin</th>
                  <th>Primary role</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentAdmins.map((admin) => {
                  const adminRoles = admin.roles;
                  const primaryRole =
                    adminRoles.find(({ role }) => role.isMasterAdmin) ??
                    adminRoles[0];

                  return (
                    <tr key={admin.id}>
                      <td>
                        <strong>{admin.name}</strong>
                        <span>{admin.email ?? admin.phone ?? "No contact"}</span>
                      </td>
                      <td>
                        <strong>{primaryRole?.role.name ?? "No admin role"}</strong>
                        <span>
                          {adminRoles.length > 1
                            ? `+${adminRoles.length - 1} more`
                            : "Assigned role"}
                        </span>
                      </td>
                      <td>
                        <StatusBadge
                          tone={
                            admin.status === "ACTIVE"
                              ? "success"
                              : admin.status === "SUSPENDED"
                                ? "danger"
                                : "neutral"
                          }
                        >
                          {admin.status}
                        </StatusBadge>
                      </td>
                    </tr>
                  );
                })}
                {!recentAdmins.length ? (
                  <tr>
                    <td colSpan={3}>
                      <span>No operational admin account yet.</span>
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          className="dashboard-recent-card"
          title="Recent audit activity"
          description={`${auditCount} recorded event${auditCount === 1 ? "" : "s"}`}
          action={
            <ButtonLink href="/super-admin/audit" variant="quiet">
              Open audit
            </ButtonLink>
          }
        >
          <div className="dashboard-activity-list">
            {recentAudit.map((event) => (
              <article className="dashboard-activity-row" key={event.id}>
                <div>
                  <strong>{event.action.replaceAll("_", " ")}</strong>
                  <span>
                    {event.actor?.name ?? "System"} · {event.targetType}
                    {event.department ? ` · ${event.department}` : ""}
                  </span>
                </div>
                <time>
                  {event.createdAt.toLocaleString("en-BD", {
                    timeZone: "Asia/Dhaka",
                  })}
                </time>
              </article>
            ))}
          </div>
        </SectionCard>
      </div>

      {suspendedAdmins > 0 ? (
        <div className="dashboard-inline-notice">
          <strong>{suspendedAdmins} suspended admin account{suspendedAdmins === 1 ? "" : "s"}</strong>
          <ButtonLink href="/super-admin/administration/admins" variant="quiet">
            Review
          </ButtonLink>
        </div>
      ) : null}
    </div>
  );
}
