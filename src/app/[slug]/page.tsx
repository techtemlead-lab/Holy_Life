import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicPageRenderer } from "@/components/cms/public-page-renderer";
import { PublicShell } from "@/components/layout/public-shell";
import { AboutHolyLifeView } from "@/components/public/about-holy-life-view";
import { OurServicesView } from "@/components/public/our-services-view";
import { getPublishedWebsitePage } from "@/lib/cms/queries";
import { getWebsiteContent } from "@/lib/cms/site-content-service";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPublishedWebsitePage(slug);
  if (!page) return {};
  return {
    title: page.seoTitle ?? page.title,
    description: page.seoDescription ?? page.excerpt ?? undefined,
    alternates: { canonical: page.canonicalPath ?? `/${slug}` },
  };
}

export default async function DynamicWebsitePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [page, { locale }] = await Promise.all([
    getPublishedWebsitePage(slug),
    getUiPreferences(),
  ]);
  if (!page) notFound();

  if (slug === "about") {
    const [siteContent, founderDoctor] = await Promise.all([
      getWebsiteContent(),
      db.doctorProfile
        .findFirst({
          where: { OR: [{ slug: "dr-kawsar-ahmed" }, { code: "DOC-0001" }] },
          select: { imageUrl: true },
        })
        .catch(() => null),
    ]);

    return (
      <PublicShell>
        <AboutHolyLifeView
          about={siteContent.aboutHolyLife}
          founder={siteContent.meetOurFounder}
          founderDoctorImage={founderDoctor?.imageUrl}
          founderHref="/about-dr-kawsar-ahmed"
          locale={locale}
        />
      </PublicShell>
    );
  }

  if (slug === "services") {
    const siteContent = await getWebsiteContent();
    return (
      <PublicShell>
        <OurServicesView locale={locale} services={siteContent.ourServices} />
      </PublicShell>
    );
  }

  return (
    <PublicShell>
      <PublicPageRenderer page={page} />
    </PublicShell>
  );
}
