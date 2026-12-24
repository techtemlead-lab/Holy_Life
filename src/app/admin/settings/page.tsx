import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { applicationRuntimeSettings } from "@/lib/settings/runtime";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  await requirePermission("system.settings.setting.manage", "/admin/settings");
  const [query, settings] = await Promise.all([searchParams, applicationRuntimeSettings()]);
  return (
    <div className="admin-page">
      <PageHeader breadcrumbs={[{label:"Admin",href:"/admin"},{label:"Settings"}]} description="Application-level switches for local features. Provider credentials and production infrastructure are intentionally managed elsewhere." eyebrow="Platform settings" title="Settings" />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}
      <div className="admin-two-column admin-two-column-wide">
        <SectionCard title="Member features" description="These switches affect application behavior immediately and are enforced server-side.">
          <form action="/api/admin/settings" className="panel-form" method="post">
            <label className="settings-toggle-row"><span><strong>Member registration</strong><small>Allow new public member accounts to be created.</small></span><input defaultChecked={settings.memberRegistrationEnabled} name="memberRegistrationEnabled" type="checkbox" value="true" /></label>
            <label className="settings-toggle-row"><span><strong>Local support tickets</strong><small>Allow members to create and reply to in-app support tickets.</small></span><input defaultChecked={settings.supportTicketsEnabled} name="supportTicketsEnabled" type="checkbox" value="true" /></label>
            <label className="settings-toggle-row"><span><strong>Wellness self-enrollment</strong><small>Allow member self-enrollment where a program also enables it.</small></span><input defaultChecked={settings.wellnessSelfEnrollmentEnabled} name="wellnessSelfEnrollmentEnabled" type="checkbox" value="true" /></label>
            <label className="form-field"><span>Maximum open support tickets per member</span><input defaultValue={settings.maxOpenSupportTicketsPerMember} max={50} min={1} name="maxOpenSupportTicketsPerMember" type="number" /></label>
            <div className="admin-form-actions">
              <button className="ui-button ui-button-primary" type="submit">Save application settings</button>
            </div>
          </form>
        </SectionCard>
        <div className="content-stack">
          <SectionCard title="Website & brand" description="Public branding, contact information and CMS content."><ButtonLink href="/admin/website/settings" variant="secondary">Website settings</ButtonLink></SectionCard>
          <SectionCard title="Security model" description="Role permissions and owner security are intentionally separated from these convenience switches."><StatusBadge tone="success">RBAC ENFORCED</StatusBadge></SectionCard>
        </div>
      </div>
    </div>
  );
}
