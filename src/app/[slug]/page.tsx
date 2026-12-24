import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicPageRenderer } from "@/components/cms/public-page-renderer";
import { PublicShell } from "@/components/layout/public-shell";
import { Icon } from "@/components/ui/icon";
import { getPublishedWebsitePage } from "@/lib/cms/queries";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPublishedWebsitePage(slug);
  if (!page) return {};
  return { title: page.seoTitle ?? page.title, description: page.seoDescription ?? page.excerpt ?? undefined, alternates: { canonical: page.canonicalPath ?? `/${slug}` } };
}

export default async function DynamicWebsitePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [page, { locale }] = await Promise.all([
    getPublishedWebsitePage(slug),
    getUiPreferences(),
  ]);
  if (!page) notFound();

  const isBn = locale === "bn";
  const founderHighlight =
    slug === "about" ? (
      <section className="py-12 sm:py-16">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-6 overflow-hidden rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-card to-teal-50/40 p-6 shadow-sm sm:p-8 lg:grid-cols-[auto_minmax(0,1fr)_auto] dark:border-emerald-900 dark:from-emerald-950/35 dark:via-card dark:to-background">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-800 text-2xl font-bold text-white shadow-sm">
              KA
            </div>
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                <Icon name="shield" size={14} />
                {isBn ? "প্রতিষ্ঠাতা ও প্রধান নির্বাহী" : "Founder & CEO"}
              </span>
              <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {isBn ? "ডা. কাওসার আহমেদ" : "Dr. Kawsar Ahmed"}
              </h2>
              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {isBn
                  ? "প্রতিরোধমূলক স্বাস্থ্যসেবা, লাইফস্টাইল মেডিসিন, পুষ্টি ও সমন্বিত সুস্থতা কার্যক্রমের মাধ্যমে বাংলাদেশ জুড়ে মানুষের জীবনমান উন্নয়নে নেতৃত্ব দিচ্ছেন।"
                  : "Leading Holy Life’s mission to make preventive healthcare, lifestyle medicine, nutrition, and continuous doctor-led care accessible across Bangladesh."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold !text-white shadow-xs transition hover:bg-emerald-800"
                href="/about-dr-kawsar-ahmed"
              >
                {isBn ? "বিস্তারিত পড়ুন" : "About Dr. Kawsar"}
                <Icon name="arrow-right" size={15} />
              </Link>
              <Link
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground transition hover:bg-muted"
                href="/appointment?doctor=dr-kawsar-ahmed"
              >
                <Icon name="calendar" size={15} />
                {isBn ? "অ্যাপয়েন্টমেন্ট" : "Book visit"}
              </Link>
            </div>
          </div>
        </div>
      </section>
    ) : undefined;

  return (
    <PublicShell>
      <PublicPageRenderer insertBeforeFinalCta={founderHighlight} page={page} />
    </PublicShell>
  );
}
