import { ButtonLink, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";

export default async function NavigationControlPage() {
  await requireSuperAdminSession("/super-admin/control/navigation");
  return <>
    <PageHeader breadcrumbs={[{label:"Super Admin",href:"/super-admin"},{label:"Platform control"},{label:"Navigation"}]} description="Central navigation control is split by surface so changes stay explicit and reviewable." eyebrow="Owner control" title="Navigation control" />
    <div className="three-column-grid platform-control-grid">
      <SectionCard title="Public website" description="Header and footer visibility for CMS-managed public pages."><ButtonLink href="/super-admin/control/public-site" variant="secondary">Configure public navigation</ButtonLink></SectionCard>
      <SectionCard title="User dashboard" description="Member workspace menu visibility; access control remains server-side."><ButtonLink href="/super-admin/control/dashboard" variant="secondary">Configure dashboard</ButtonLink></SectionCard>
      <SectionCard title="Admin panel" description="Operational menu visibility layered on top of RBAC permissions."><ButtonLink href="/super-admin/control/admin-panel" variant="secondary">Configure Admin panel</ButtonLink></SectionCard>
    </div>
  </>;
}
