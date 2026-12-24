/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { PublicPageRenderer } from "@/components/cms/public-page-renderer";
import { PublicShell } from "@/components/layout/public-shell";
import { blogReadingMinutes } from "@/lib/blog/content";
import { listPublishedBlogPosts } from "@/lib/blog/queries";
import { getPublishedWebsitePage } from "@/lib/cms/queries";
import { pickLocalized } from "@/lib/cms/site-content";
import { getWebsiteContent } from "@/lib/cms/site-content-service";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedWebsitePage("blog");

  return {
    title: page?.seoTitle ?? page?.title ?? "Health Articles | Holy Life",
    description: page?.seoDescription ?? page?.excerpt ?? "Doctor-informed health articles and practical wellness guidance from Holy Life.",
    alternates: { canonical: page?.canonicalPath ?? "/blog" },
  };
}

function pageHref(input: {
  q: string;
  category: string;
  page: number;
}) {
  const params = new URLSearchParams();
  if (input.q) params.set("q", input.q);
  if (input.category) params.set("category", input.category);
  if (input.page > 1) params.set("page", String(input.page));
  const query = params.toString();
  return query ? `/blog?${query}` : "/blog";
}

export default async function BlogIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; page?: string }>;
}) {
  const query = await searchParams;
  const q = (query.q ?? "").trim().slice(0, 120);
  const category = (query.category ?? "").trim().slice(0, 100);
  const requestedPage = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);

  const [cmsPage, result, siteContent, { locale }] = await Promise.all([
    getPublishedWebsitePage("blog"),
    listPublishedBlogPosts({ q, category, page: requestedPage, pageSize: 9 }),
    getWebsiteContent(),
    getUiPreferences(),
  ]);

  const listing = (
    <section className="py-12 sm:py-16">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#0d9488]">
              {pickLocalized(locale, siteContent.pageHeaders.blogKicker)}
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {q || category ? (locale === "bn" ? "ফিল্টারকৃত নিবন্ধ" : "Filtered articles") : pickLocalized(locale, siteContent.pageHeaders.blogTitle)}
            </h2>
          </div>
          <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-medium text-muted-foreground shadow-2xs">
            <strong className="font-bold text-foreground">{result.total}</strong> published
          </span>
        </div>

        <AutoFilterForm
          action="/blog"
          className="mb-8 flex flex-wrap items-center gap-3 rounded-2xl border border-border/80 bg-card p-3.5 shadow-2xs"
        >
          <label className="min-w-[220px] flex-1">
            <span className="sr-only">Search articles</span>
            <input
              className="h-10 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20"
              defaultValue={q}
              maxLength={120}
              name="q"
              placeholder="Search articles"
              type="search"
            />
          </label>

          <label className="w-full sm:w-56">
            <span className="sr-only">Filter by category</span>
            <select
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
              defaultValue={category}
              name="category"
            >
              <option value="">All categories</option>
              {result.categories.map((item) => (
                <option key={item.id} value={item.slug}>{item.name}</option>
              ))}
            </select>
          </label>

          {q || category ? (
            <Link className="public-secondary-button h-10 rounded-xl px-4 text-xs" href="/blog">
              Clear
            </Link>
          ) : null}
        </AutoFilterForm>

        {result.items.length ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {result.items.map((post) => {
              const publishDate = post.publishedAt ?? post.createdAt;
              return (
                <article
                  className={`group flex h-full flex-col overflow-hidden rounded-2xl border bg-card shadow-2xs transition hover:-translate-y-0.5 hover:border-teal-600/40 hover:shadow-md ${
                    post.isFeatured ? "border-emerald-500/40 ring-1 ring-emerald-500/15" : "border-border/80"
                  }`}
                  key={post.id}
                >
                  <Link className="block aspect-[16/10] w-full overflow-hidden bg-secondary/40" href={`/blog/${post.slug}`}>
                    {post.coverImageUrl ? (
                      <img
                        alt={post.coverImageAlt || post.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        decoding="async"
                        loading="lazy"
                        src={post.coverImageUrl}
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-sm font-bold text-muted-foreground">
                        Holy Life
                      </span>
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col gap-3 p-5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="truncate uppercase tracking-wider text-[#0d9488]">
                        {post.category?.name ?? "Health article"}
                      </span>
                      <span className="shrink-0 text-muted-foreground">
                        {publishDate.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold leading-snug tracking-tight text-foreground">
                      <Link className="transition-colors hover:text-[#0d9488]" href={`/blog/${post.slug}`}>
                        {post.title}
                      </Link>
                    </h3>
                    {post.excerpt ? (
                      <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                        {post.excerpt}
                      </p>
                    ) : null}

                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                      {post.author?.doctorProfile?.status === "ACTIVE" ? (
                        <Link className="font-semibold text-foreground hover:text-[#0d9488] hover:underline" href={`/our-expertise/${post.author.doctorProfile.slug}`}>
                          {post.authorName}
                        </Link>
                      ) : (
                        <span className="font-semibold text-foreground">{post.authorName}</span>
                      )}
                      <span>{blogReadingMinutes(post.body)} min read</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border bg-secondary/30 p-12 text-center">
            <h2 className="text-lg font-bold text-foreground">No published articles found</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">Try another search or category.</p>
            <Link className="public-secondary-button mt-5 rounded-xl px-4 text-sm" href="/blog">
              View all articles
            </Link>
          </div>
        )}

        {result.pageCount > 1 ? (
          <nav className="mt-10 flex items-center justify-center gap-4" aria-label="Blog pagination">
            <Link
              aria-disabled={result.page <= 1}
              className={`public-secondary-button h-9 rounded-xl px-4 text-xs ${result.page <= 1 ? "pointer-events-none opacity-50" : ""}`}
              href={pageHref({ q, category, page: Math.max(1, result.page - 1) })}
            >
              Previous
            </Link>
            <span className="text-xs font-medium text-muted-foreground">
              Page {result.page} of {result.pageCount}
            </span>
            <Link
              aria-disabled={result.page >= result.pageCount}
              className={`public-secondary-button h-9 rounded-xl px-4 text-xs ${result.page >= result.pageCount ? "pointer-events-none opacity-50" : ""}`}
              href={pageHref({ q, category, page: Math.min(result.pageCount, result.page + 1) })}
            >
              Next
            </Link>
          </nav>
        ) : null}
      </div>
    </section>
  );

  return (
    <PublicShell>
      {cmsPage ? (
        <PublicPageRenderer
          excludeSectionKeys={["articles"]}
          insertBeforeFinalCta={listing}
          page={cmsPage}
        />
      ) : (
        <>
          <section className="border-b border-border/70 bg-secondary/35 py-10 sm:py-12">
            <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Health Articles</h1>
            </div>
          </section>
          {listing}
        </>
      )}
    </PublicShell>
  );
}
