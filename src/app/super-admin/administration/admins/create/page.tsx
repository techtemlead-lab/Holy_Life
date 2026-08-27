import { AdminAccessBuilder, type AdminAccessRole } from "@/components/rbac/admin-access-builder";
import { ManagementModeTabs, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { appOrigin } from "@/lib/auth/config";
import { db } from "@/lib/db";
import type { DataScopeValue } from "@/lib/rbac/catalog";

export default async function CreateAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; invitation?: string }>;
}) {
  const params = await searchParams;
  await requireSuperAdminSession();
  const roles = await db.role.findMany({
    where: { isAdminRole: true, status: "ACTIVE" },
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    include: {
      permissions: {
        where: { allowed: true },
        include: { permission: { select: { department: true } } },
      },
    },
  });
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
        description="Create a staff account, then assign one or more roles with an independent data scope. Filter roles by department instead of exposing a flat permission wall."
        eyebrow="Admin onboarding"
        title="Create or invite admin"
      />
      <ManagementModeTabs addHref="/super-admin/administration/admins/create" addLabel="Add admin" baseHref="/super-admin/administration/admins" dataLabel="Admins" mode="add" />
      {params.error ? <div className="panel-inline-alert panel-inline-alert-error">{params.error}</div> : null}
      {params.success ? <div className="panel-inline-alert panel-inline-alert-success">{params.success}</div> : null}
      {invitationUrl ? (
        <div className="panel-inline-alert panel-inline-alert-success invitation-result">
          <strong>One-time invitation URL</strong>
          <code>{invitationUrl}</code>
          <span>Copy it now. Only its SHA-256 hash is stored in the database.</span>
        </div>
      ) : null}
      <SectionCard
        title="Account & access"
        description="Use roles for permission bundles and set scope per role. For unusual access, create a custom role instead of granting ad-hoc hidden permissions."
      >
        <form action="/api/super-admin/admins" className="rbac-form" method="post">
          <div className="rbac-form-grid">
            <label><span>Full name</span><input autoComplete="name" name="name" required /></label>
            <label><span>Email</span><input autoComplete="email" name="email" required type="email" /></label>
            <label><span>Creation mode</span><select defaultValue="DIRECT" name="mode"><option value="DIRECT">Direct password</option><option value="INVITATION">Email invitation</option></select></label>
            <label className="rbac-form-span"><span>Initial password</span><input autoComplete="new-password" minLength={6} name="password" placeholder="Required only for direct mode" type="password" /></label>
          </div>

          <fieldset className="permission-fieldset permission-fieldset-access-builder">
            <legend>Role access & data scope</legend>
            <AdminAccessBuilder roles={accessRoles} />
          </fieldset>

          <div className="rbac-form-actions">
            <button className="ui-button ui-button-primary" type="submit">Create account or invitation</button>
          </div>
        </form>
      </SectionCard>
    </>
  );
}
