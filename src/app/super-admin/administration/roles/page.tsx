import { Badge } from "@/components/ui/badge";
import { ButtonLink, ManagementModeTabs, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export default async function RolesPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const params = await searchParams;
  await requireSuperAdminSession();
  const roles = await db.role.findMany({
    where: { isAdminRole: true },
    orderBy: [{ status: "asc" }, { displayOrder: "asc" }, { name: "asc" }],
    include: {
      _count: { select: { users: true, permissions: true } },
    },
  });
  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Super Admin", href: "/super-admin" }, { label: "Administration" }, { label: "Roles & permissions" }]}
        description="Preset and custom roles support multiple assignments, nested permissions, default data scopes, cloning, renaming, and archive-only removal."
        eyebrow="Role authorization"
        title="Roles & permission matrix"
      />
      <ManagementModeTabs addHref="/super-admin/administration/roles/create" addLabel="Add role" baseHref="/super-admin/administration/roles" dataLabel="Roles" mode="data" />
      {params.error ? <div className="panel-inline-alert panel-inline-alert-error">{params.error}</div> : null}
      {params.success ? <div className="panel-inline-alert panel-inline-alert-success">{params.success}</div> : null}
      <SectionCard title="Admin roles" description="System roles can be renamed and their permissions customized, but protected roles cannot be archived.">
        <div className="role-card-grid">
          {roles.map((role) => (
            <article className="role-card" key={role.id}>
              <header className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <strong className="block truncate text-sm font-semibold text-foreground">{role.name}</strong>
                  <code className="mt-0.5 inline-block rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">{role.code}</code>
                </div>
                <StatusBadge tone={role.status === "ACTIVE" ? "success" : "neutral"}>{role.status}</StatusBadge>
              </header>
              <p className="text-xs leading-relaxed text-muted-foreground">{role.description ?? "No description"}</p>
              <div className="role-card-meta flex flex-wrap items-center gap-1.5">
                <Badge variant="secondary">{role._count.permissions} permissions</Badge>
                <Badge variant="secondary">{role._count.users} users</Badge>
                <Badge variant="outline">{role.defaultDataScope} scope</Badge>
              </div>
              <div className="role-card-actions flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
                <ButtonLink href={`/super-admin/administration/roles/${role.id}`} variant="secondary">Edit matrix</ButtonLink>
                <form action={`/api/super-admin/roles/${role.id}/clone`} method="post"><button className="ui-button ui-button-secondary" type="submit">Clone</button></form>
              </div>
            </article>
          ))}
        </div>
      </SectionCard>
    </>
  );
}
