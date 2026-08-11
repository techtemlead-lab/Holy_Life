import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { applicationRuntimeSettings } from "@/lib/settings/runtime";

export const dynamic = "force-dynamic";

export default async function SuperAdminSettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  await requireSuperAdminSession("/super-admin/settings");
  const [query, settings] = await Promise.all([searchParams, applicationRuntimeSettings()]);
  return <>
    <PageHeader breadcrumbs={[{label:"Super Admin",href:"/super-admin"},{label:"Global settings"}]} description="Owner view of application switches and control-plane configuration." eyebrow="Owner settings" title="Global settings" />
    {query.error?<div className="form-alert error">{query.error}</div>:null}{query.success?<div className="form-alert success">{query.success}</div>:null}
    <div className="admin-two-column admin-two-column-wide">
      <SectionCard title="Application switches" description="These are the same server-enforced local feature switches available to authorized Master Admins.">
        <form action="/api/admin/settings" className="panel-form" method="post">
          <input name="returnTo" type="hidden" value="/super-admin/settings" />
          <label className="settings-toggle-row"><span><strong>Member registration</strong><small>Current: {settings.memberRegistrationEnabled?"enabled":"disabled"}</small></span><input defaultChecked={settings.memberRegistrationEnabled} name="memberRegistrationEnabled" type="checkbox" value="true" /></label>
          <label className="settings-toggle-row"><span><strong>Support tickets</strong><small>Current: {settings.supportTicketsEnabled?"enabled":"disabled"}</small></span><input defaultChecked={settings.supportTicketsEnabled} name="supportTicketsEnabled" type="checkbox" value="true" /></label>
          <label className="settings-toggle-row"><span><strong>Wellness self-enrollment</strong><small>Current: {settings.wellnessSelfEnrollmentEnabled?"enabled":"disabled"}</small></span><input defaultChecked={settings.wellnessSelfEnrollmentEnabled} name="wellnessSelfEnrollmentEnabled" type="checkbox" value="true" /></label>
          <label><span>Maximum open support tickets/member</span><input defaultValue={settings.maxOpenSupportTicketsPerMember} max={50} min={1} name="maxOpenSupportTicketsPerMember" type="number" /></label>
          <button className="ui-button ui-button-primary" type="submit">Save global settings</button>
        </form>
      </SectionCard>
      <div className="content-stack"><SectionCard title="Navigation control" description="Control public, dashboard and Admin menu visibility."><ButtonLink href="/super-admin/control/navigation" variant="secondary">Open navigation control</ButtonLink></SectionCard><SectionCard title="Authorization" description="Owner remains protected; Master Admin operational access is role-based."><StatusBadge tone="success">OWNER PROTECTED</StatusBadge></SectionCard></div>
    </div>
  </>;
}
