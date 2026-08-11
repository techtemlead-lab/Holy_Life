import { NavigationVisibilityTable } from "@/components/navigation/navigation-visibility-table";
import { ButtonLink, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { getWebsiteNavigation } from "@/lib/cms/queries";
import { hiddenNavigationHrefs } from "@/lib/navigation/runtime";

export const dynamic = "force-dynamic";

export default async function PublicSiteControlPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  await requireSuperAdminSession("/super-admin/control/public-site");
  const [query, navigation, hidden] = await Promise.all([searchParams, getWebsiteNavigation(), hiddenNavigationHrefs("PUBLIC_SITE")]);
  const unique = new Map<string, string>();
  for (const item of [...navigation.header, ...navigation.footer]) unique.set(item.href, item.label);
  const rows = [...unique.entries()].map(([href, label]) => ({ href, label }));
  return <>
    <PageHeader actions={<ButtonLink href="/admin/website" variant="secondary">Open website CMS</ButtonLink>} breadcrumbs={[{label:"Super Admin",href:"/super-admin"},{label:"Platform control"},{label:"Public website"}]} description="Control public navigation visibility while page content, sections and SEO remain managed by the CMS." eyebrow="Owner control" title="Public website control" />
    {query.error?<div className="form-alert error">{query.error}</div>:null}{query.success?<div className="form-alert success">{query.success}</div>:null}
    <SectionCard title="Public navigation" description="Hide or show CMS navigation entries without deleting the underlying page."><NavigationVisibilityTable hidden={hidden} rows={rows} surface="PUBLIC_SITE" /></SectionCard>
  </>;
}
