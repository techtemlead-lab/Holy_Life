import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { DEFAULT_WEBSITE_BRANDING } from "@/lib/cms/defaults";
import { requireWebsitePermission } from "@/lib/cms/admin";
import { getWebsiteBranding } from "@/lib/cms/queries";

export const dynamic = "force-dynamic";

export default async function WebsiteSettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const query = await searchParams;
  await requireWebsitePermission("website.cms.content.edit", "/admin/website/settings");
  const branding = await getWebsiteBranding().catch(() => DEFAULT_WEBSITE_BRANDING);
  const logoPreview = branding.logoUrl?.trim() || "/holy-life-logo-hd.png";

  return (
    <div className="content-stack">
      <PageHeader
        eyebrow="Website configuration"
        title="Brand, WhatsApp & clinic location settings"
        description="These values drive the public header, footer, Contact page map, WhatsApp support CTAs, and client delivery defaults."
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Website", href: "/admin/website" },
          { label: "Settings" },
        ]}
      />
      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}
      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}

      <form action="/api/admin/website/settings" className="content-stack" method="post">
        <SectionCard
          title="1. Brand identity"
          description="Public brand name, tagline, and primary logo shown across website headers and printed headers."
        >
          <div className="rbac-form">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-border bg-muted/30 p-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-white p-1.5 shadow-xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img alt={`${branding.name} logo preview`} className="h-full w-full object-contain" src={logoPreview} />
                </div>
                <div>
                  <strong className="block text-sm font-semibold text-foreground">{branding.name}</strong>
                  <span className="block text-xs text-muted-foreground">Active logo preview</span>
                </div>
              </div>
              <span className="inline-flex w-fit items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
                Live on public site
              </span>
            </div>

            <div className="rbac-form-grid">
              <label>
                <span>Brand name *</span>
                <input defaultValue={branding.name} maxLength={80} name="name" required />
              </label>
              <label>
                <span>Tagline *</span>
                <input defaultValue={branding.tagline} maxLength={120} name="tagline" required />
              </label>
              <label className="sm:col-span-2">
                <span>Logo URL</span>
                <input
                  defaultValue={logoPreview}
                  maxLength={300}
                  name="logoUrl"
                  placeholder="/holy-life-logo-hd.png or https://..."
                />
                <small className="block mt-1 text-xs text-muted-foreground">
                  Upload custom artwork under Website &rarr; Media and paste its relative path (e.g. <code>/api/media/...</code>) or HTTPS URL.
                </small>
              </label>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="2. Support & WhatsApp contact"
          description="Used on the Contact page, doctor profile pages, and the Patient Portal direct WhatsApp support button."
        >
          <div className="rbac-form">
            <div className="rbac-form-grid">
              <label>
                <span>Support email *</span>
                <input defaultValue={branding.supportEmail} maxLength={160} name="supportEmail" required type="email" />
              </label>
              <label>
                <span>Support phone *</span>
                <input defaultValue={branding.supportPhone} maxLength={80} name="supportPhone" required />
              </label>
              <label>
                <span>WhatsApp number</span>
                <input
                  defaultValue={branding.whatsappNumber ?? ""}
                  maxLength={40}
                  name="whatsappNumber"
                  placeholder="+8801712345678"
                />
                <small className="block mt-1 text-xs text-muted-foreground">
                  Optional. Leave blank to fall back to Support phone when valid. Accepts 01…, 880…, or +880….
                </small>
              </label>
              <label>
                <span>Support hours *</span>
                <input defaultValue={branding.hours} maxLength={120} name="hours" required />
              </label>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="3. Clinic location & map"
          description="Displayed on the public Contact page with an interactive map embed."
        >
          <div className="rbac-form">
            <div className="rbac-form-grid">
              <label>
                <span>Address *</span>
                <input defaultValue={branding.address} maxLength={240} name="address" required />
              </label>
              <label>
                <span>Google Maps / OpenStreetMap embed URL</span>
                <input
                  defaultValue={branding.mapEmbedUrl ?? ""}
                  maxLength={600}
                  name="mapEmbedUrl"
                  placeholder="https://www.google.com/maps/embed?pb=..."
                />
                <small className="block mt-1 text-xs text-muted-foreground">
                  Optional. Paste the <code>src</code> URL from Google Maps &ldquo;Share &rarr; Embed a map&rdquo;. Leave blank to auto-embed the address above.
                </small>
              </label>
            </div>
            <div className="rbac-form-actions">
              <button className="ui-button ui-button-primary" type="submit">Save brand settings</button>
            </div>
          </div>
        </SectionCard>
      </form>
    </div>
  );
}
