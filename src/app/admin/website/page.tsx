import { ButtonLink, MetricCard, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { WebsitePageStatusBadge } from "@/components/cms/page-status";
import { requireWebsitePermission } from "@/lib/cms/admin";
import { db } from "@/lib/db";

export default async function WebsiteCmsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const params = await searchParams;
  await requireWebsitePermission("website.cms.content.view");
  const pages = await db.websitePage.findMany({
    orderBy: [{ status: "asc" }, { isSystem: "desc" }, { title: "asc" }],
    include: { _count: { select: { sections: true, revisions: true } }, updatedBy: { select: { name: true } } },
  });
  const published = pages.filter((page) => page.status === "PUBLISHED").length;
  const draft = pages.filter((page) => page.status === "DRAFT").length;
  const visible = pages.filter((page) => page.showInHeader || page.showInFooter).length;
  return (
    <>
      <PageHeader
        eyebrow="Public website CMS"
        title="Website content management"
        description="Create pages, edit structured sections, manage public navigation, preview drafts, publish safely, and restore previous revisions."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Website" }]}
        actions={<div className="page-header-actions"><ButtonLink href="/admin/website/customize">Customize texts &amp; images</ButtonLink><ButtonLink href="/admin/website/customize?tab=aboutHolyLife" variant="secondary">About Holy Life</ButtonLink><ButtonLink href="/admin/website/customize?tab=meetOurFounder" variant="secondary">Meet Our Founder</ButtonLink><ButtonLink href="/admin/website/customize?tab=ourServices" variant="secondary">Our Services</ButtonLink><ButtonLink href="/admin/blog" variant="secondary">Open Blog department</ButtonLink><ButtonLink href="/admin/website/media" variant="secondary">Media library</ButtonLink><ButtonLink href="/admin/website/settings" variant="secondary">Brand settings</ButtonLink><ButtonLink href="/admin/website/pages/create" variant="secondary">Create page</ButtonLink></div>}
      />
      {params.error ? <div className="panel-inline-alert panel-inline-alert-error">{params.error}</div> : null}
      {params.success ? <div className="panel-inline-alert panel-inline-alert-success">{params.success}</div> : null}
      <div className="metric-grid cms-metric-grid">
        <MetricCard icon="globe" label="Total pages" value={String(pages.length)} helper="CMS records" />
        <MetricCard icon="permission" label="Published" value={String(published)} helper="Publicly visible" tone="success" />
        <MetricCard icon="file" label="Draft" value={String(draft)} helper="Awaiting publish" tone="warning" />
        <MetricCard icon="menu" label="In navigation" value={String(visible)} helper="Header or footer" />
      </div>
      <SectionCard title="Website pages" description="System pages can be edited and published but remain protected from archive. Custom pages support draft, publish, archive, and revision restore.">
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Page</TableHead><TableHead>Status</TableHead><TableHead>Content</TableHead><TableHead>Navigation</TableHead><TableHead>Updated</TableHead><TableHead>Action</TableHead></TableRow></TableHeader>
            <TableBody>
              {pages.map((page) => (
                <TableRow key={page.id}>
                  <TableCell><strong>{page.title}</strong><span>/{page.slug === "home" ? "" : page.slug}{page.isSystem ? " · system" : " · custom"}</span></TableCell>
                  <TableCell><WebsitePageStatusBadge status={page.status} /></TableCell>
                  <TableCell><strong>{page._count.sections} sections</strong><span>{page._count.revisions} revisions · v{page.version}</span></TableCell>
                  <TableCell><strong>{page.showInHeader ? "Header" : "—"}</strong><span>{page.showInFooter ? "Footer" : "Not in footer"}</span></TableCell>
                  <TableCell><strong>{page.updatedAt.toLocaleDateString("en-GB")}</strong><span>{page.updatedBy?.name ?? "System"}</span></TableCell>
                  <TableCell><ButtonLink href={`/admin/website/pages/${page.id}`} variant="secondary">Edit page</ButtonLink></TableCell>
                </TableRow>
              ))}
              {pages.length === 0 ? <TableRow className="hover:bg-transparent"><TableCell colSpan={6}>No CMS pages are available yet. Create or publish the required public pages before launch.</TableCell></TableRow> : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </>
  );
}
