import type { Metadata } from "next";
import { PublicPageRenderer } from "@/components/cms/public-page-renderer";
import { PublicShell } from "@/components/layout/public-shell";
import { getPublishedWebsitePage } from "@/lib/cms/queries";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedWebsitePage("courses");
  return { title: page?.seoTitle ?? page?.title ?? "Holy Life", description: page?.seoDescription ?? page?.excerpt ?? undefined, alternates: { canonical: page?.canonicalPath ?? "/courses" } };
}

export default async function PublicSystemPage() {
  const page = await getPublishedWebsitePage("courses");
  return <PublicShell>{page ? <PublicPageRenderer page={page} /> : null}</PublicShell>;
}
