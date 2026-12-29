import { AdminAccessBuilder, type AdminAccessRole } from "@/components/rbac/admin-access-builder";
import { PasswordVisibilityField } from "@/components/rbac/password-visibility-field";
import { ButtonLink, ManagementModeTabs, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { appOrigin } from "@/lib/auth/config";
import { db } from "@/lib/db";
import type { DataScopeValue } from "@/lib/rbac/catalog";

export default async function CreateAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; invitation?: string; promote?: string }>;
}) {
  const params = await searchParams;
  await requireSuperAdminSession();
  const [roles, promotionCandidates] = await Promise.all([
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
    db.user.findMany({
      where: {
        isSuperAdmin: false,
        status: { in: ["ACTIVE", "SUSPENDED"] },
        email: { not: null },
      },
      orderBy: [{ name: "asc" }, { email: "asc" }],
      take: 200,
      include: {
        roles: {
          include: { role: { select: { isAdminRole: true } } },
        },
      },
    }),
  ]);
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
  const promotableUsers = promotionCandidates.filter(
    (user) => !user.roles.some((assignment) => assignment.role.isAdminRole),
  );
  const promoteUser = params.promote
    ? promotableUsers.find((user) => user.id === params.promote) ?? null
    : null;
  const invitationUrl = params.invitation
    ? `${appOrigin()}/admin-invitation?token=${encodeURIComponent(params.invitation)}`
    : null;

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Super Admin", href: "/super-admin" },
          { label: "Admins", href: "/super-admin/administration/admins" },
          { label: "Create" },
        ]}
        description="Create a role-based admin or promote an existing user without duplicating their account."
        eyebrow="Admin onboarding"
        title={promoteUser ? "Promote user to admin" : "Create or invite admin"}
      />
      <ManagementModeTabs addHref="/super-admin/administration/admins/create" addLabel="Add admin" baseHref="/super-admin/administration/admins" dataLabel="Admins" mode="add" />
      {params.error ? <div className="panel-inline-alert panel-inline-alert-error">{params.error}</div> : null}
      {params.success ? <div className="panel-inline-alert panel-inline-alert-success">{params.success}</div> : null}
      {params.promote && !promoteUser ? (
        <div className="panel-inline-alert panel-inline-alert-error">That user is not available for promotion. Archived or existing admin accounts must be managed from their account page.</div>
      ) : null}
      {invitationUrl ? (
        <div className="panel-inline-alert panel-inline-alert-success invitation-result">
          <strong>One-time invitation URL</strong>
          <code>{invitationUrl}</code>
          <span>Copy it now. Only its SHA-256 hash is stored in the database.</span>
        </div>
      ) : null}

      <SectionCard
        className="admin-promotion-picker-card"
        title="Promote existing user"
        description="Keep the existing user identity and linked records, then add one or more administrative roles."
      >
        <form className="admin-promotion-picker" method="get">
          <label>
            <span>User account</span>
            <select defaultValue={promoteUser?.id ?? ""} name="promote" required>
              <option value="">Select an eligible user</option>
              {promotableUsers.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} · {user.email} · {user.status}
                </option>
              ))}
            </select>
          </label>
          <button className="ui-button ui-button-secondary" type="submit">Load user</button>
          {promoteUser ? <ButtonLink href="/super-admin/administration/admins/create" variant="quiet">Create new admin instead</ButtonLink> : null}
        </form>
      </SectionCard>

      <SectionCard
        title={promoteUser ? "Role-based promotion" : "Account & access"}
        description={promoteUser ? "Assign administrative roles and data scope to this existing account. Existing member/profile links remain intact." : "Create a new account, assign one or more roles, and set data scope per role."}
      >
        <form action="/api/super-admin/admins" className="rbac-form" method="post">
          {promoteUser ? (
            <>
              <input name="mode" type="hidden" value="PROMOTE" />
              <input name="promoteUserId" type="hidden" value={promoteUser.id} />
              <div className="admin-promotion-account">
                <div><span>Name</span><strong>{promoteUser.name}</strong></div>
                <div><span>Email</span><strong>{promoteUser.email}</strong></div>
                <div><span>Current status</span><StatusBadge tone={promoteUser.status === "ACTIVE" ? "success" : "danger"}>{promoteUser.status}</StatusBadge></div>
              </div>
            </>
          ) : (
            <div className="rbac-form-grid">
              <label><span>Full name</span><input autoComplete="name" name="name" required /></label>
              <label><span>Username (optional)</span><input autoComplete="username" maxLength={40} name="username" placeholder="e.g. dr_kawsar" /></label>
              <label><span>Email</span><input autoComplete="email" name="email" placeholder="staff@holylife.com" type="email" /></label>
              <label><span>Creation mode</span><select defaultValue="DIRECT" name="mode"><option value="DIRECT">Direct password</option><option value="INVITATION">Email invitation</option></select></label>
              <PasswordVisibilityField />
            </div>
          )}

          <fieldset className="permission-fieldset permission-fieldset-access-builder">
            <legend>Role access & data scope</legend>
            <AdminAccessBuilder roles={accessRoles} />
          </fieldset>

          <div className="rbac-form-actions">
            <button className="ui-button ui-button-primary" type="submit">{promoteUser ? "Promote user to admin" : "Create account or invitation"}</button>
          </div>
        </form>
      </SectionCard>
    </>
  );
}
