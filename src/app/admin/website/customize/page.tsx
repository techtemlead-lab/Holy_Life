import { WebsiteCustomizerWorkspace } from "@/components/cms/website-customizer-workspace";
import { ButtonLink, PageHeader } from "@/components/ui/panel-ui";
import { requireWebsitePermission } from "@/lib/cms/admin";
import { getWebsiteBranding } from "@/lib/cms/queries";
import { DEFAULT_SITE_CONTENT } from "@/lib/cms/site-content";
import { getWebsiteContent } from "@/lib/cms/site-content-service";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function WebsiteCustomizePage() {
  await requireWebsitePermission("website.cms.content.edit", "/admin/website/customize");

  const [content, branding, mediaAssets] = await Promise.all([
    getWebsiteContent(),
    getWebsiteBranding(),
    db.websiteMedia
      .findMany({
        where: { isArchived: false },
        orderBy: { createdAt: "desc" },
        take: 40,
        select: { id: true, name: true, url: true, altText: true },
      })
      .catch(() => []),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <div className="page-header-actions">
            <ButtonLink href="/admin/website" variant="secondary">
              Pages CMS
            </ButtonLink>
            <ButtonLink href="/admin/website/settings" variant="secondary">
              Logo &amp; Favicon
            </ButtonLink>
            <ButtonLink href="/admin/website/media" variant="secondary">
              Media Library
            </ButtonLink>
            <ButtonLink href="/" variant="secondary">
              View Live Site ↗
            </ButtonLink>
          </div>
        }
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Website", href: "/admin/website" },
          { label: "Customize texts & images" },
        ]}
        description="Edit every homepage text (English & Bangla), hero banner, photo, FAQ, footer copy, auth screen copy, and inner page heading live from the dashboard — zero code edits required."
        eyebrow="Full-site visual customizer"
        title="Customize every text & image"
      />

      <WebsiteCustomizerWorkspace
        branding={branding}
        defaults={DEFAULT_SITE_CONTENT}
        initialContent={content}
        mediaLibrary={mediaAssets}
      />
    </div>
  );
}
