/* eslint-disable @next/next/no-img-element */
import { ManagementModeTabs, ManagementSearch, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireWebsitePermission } from "@/lib/cms/admin";
import { db } from "@/lib/db";

export default async function WebsiteMediaPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string; q?: string; view?: string }> }) {
  const query = await searchParams;
  await requireWebsitePermission("website.cms.content.view", "/admin/website/media");
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const media = mode === "data" ? await db.websiteMedia.findMany({ where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { altText: { contains: q, mode: "insensitive" } }, { mimeType: { contains: q, mode: "insensitive" } }, { url: { contains: q, mode: "insensitive" } }] } : undefined, orderBy: { createdAt: "desc" }, take: 200 }) : [];
  return <div className="admin-page management-mode-stack">
    <PageHeader eyebrow="Website media" title="Media URL library" breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Website", href: "/admin/website" }, { label: "Media" }]} />
    <ManagementModeTabs addLabel="Add media" baseHref="/admin/website/media" dataLabel="Media" mode={mode} />
    {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}{query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}
    {mode === "data" ? <SectionCard title="Media data"><ManagementSearch action="/admin/website/media" placeholder="Search media name, alt text or URL" query={q} resultLabel={`${media.length} shown`} /><div className="cms-media-grid">{media.map((item) => <article className="cms-media-card" key={item.id}><div className="cms-media-preview"><img src={item.url} alt={item.altText} /></div><div><strong>{item.name}</strong><span>{item.provider} · {item.mimeType ?? "type unknown"}</span><p>{item.altText}</p><StatusBadge tone={item.isArchived ? "neutral" : "success"}>{item.isArchived ? "ARCHIVED" : "ACTIVE"}</StatusBadge></div>{!item.isArchived ? <form action={`/api/admin/website/media/${item.id}/archive`} method="post"><button className="ui-button ui-button-secondary" type="submit">Archive</button></form> : null}</article>)}{!media.length ? <p>No media record matches this search.</p> : null}</div></SectionCard> : <SectionCard title="Add media URL"><form action="/api/admin/website/media" className="rbac-form" method="post"><div className="rbac-form-grid"><label><span>Name</span><input name="name" required /></label><label><span>HTTPS URL</span><input name="url" type="url" required /></label><label className="rbac-form-span"><span>Alt text</span><input name="altText" required maxLength={180} /></label><label><span>MIME type</span><input name="mimeType" placeholder="image/webp" /></label><label><span>Width</span><input name="width" type="number" min={1} /></label><label><span>Height</span><input name="height" type="number" min={1} /></label></div><div className="rbac-form-actions"><button className="ui-button ui-button-primary" type="submit">Add media</button></div></form></SectionCard>}
  </div>;
}
