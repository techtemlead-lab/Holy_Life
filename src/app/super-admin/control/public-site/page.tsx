import { NavigationVisibilityTable } from "@/components/navigation/navigation-visibility-table";
import { PublicNavbarEditor } from "@/components/navigation/public-navbar-editor";
import { ButtonLink, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import {
  getDefaultPublicHeaderItems,
  getWebsiteBranding,
  getWebsiteNavigation,
} from "@/lib/cms/queries";
import { getCustomPublicNavbar } from "@/lib/navigation/public-navbar-service";
import { hiddenNavigationHrefs } from "@/lib/navigation/runtime";

export const dynamic = "force-dynamic";

export default async function PublicSiteControlPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    success?: string;
    q?: string;
    visibility?: string;
  }>;
}) {
  await requireSuperAdminSession("/super-admin/control/public-site");

  const [query, navigation, hidden, customNavbar, defaultHeaderItems, branding] = await Promise.all([
    searchParams,
    getWebsiteNavigation(),
    hiddenNavigationHrefs("PUBLIC_SITE"),
    getCustomPublicNavbar(),
    getDefaultPublicHeaderItems(),
    getWebsiteBranding(),
  ]);

  const initialEditorItems = customNavbar?.items ?? defaultHeaderItems;

  const unique = new Map<string, string>();
  for (const item of [...navigation.header, ...navigation.footer]) {
    unique.set(item.href, item.label);
  }

  const rows = [...unique.entries()].map(([href, label]) => ({ href, label }));
  const q = query.q?.trim().slice(0, 120) ?? "";
  const visibility = query.visibility ?? "ALL";

  return (
    <>
      <PageHeader
        actions={
          <div className="page-header-actions">
            <ButtonLink href="/admin/website/customize">
              Customize texts &amp; images
            </ButtonLink>
            <ButtonLink href="/admin/website" variant="secondary">
              Open website CMS
            </ButtonLink>
          </div>
        }
        breadcrumbs={[
          { label: "Super Admin", href: "/super-admin" },
          { label: "Platform control" },
          { label: "Public website" },
        ]}
        description="Customize public header navbar links, labels (EN & BN), order, and visibility while page content and SEO remain managed by the CMS."
        eyebrow="Owner control"
        title="Public website control"
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <SectionCard
        className="platform-navigation-section"
        title="Header navbar menu editor"
        description="Add custom internal or external links, edit English and Bangla labels, reorder items, toggle visibility, and preview the live public header."
      >
        <PublicNavbarEditor
          brandLogoUrl={branding.logoUrl}
          brandName={branding.name}
          initialIsCustom={Boolean(customNavbar)}
          initialItems={initialEditorItems}
          initialUpdatedAt={customNavbar?.updatedAt ?? null}
        />
      </SectionCard>

      <SectionCard
        className="platform-navigation-section"
        title="Public navigation"
        description="Hide or show CMS navigation entries without deleting the underlying page."
      >
        <NavigationVisibilityTable
          hidden={hidden}
          rows={rows}
          surface="PUBLIC_SITE"
          query={q}
          visibility={visibility}
        />
      </SectionCard>
    </>
  );
}
