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
    <section className="public-section blog-index-section">
      <div className="public-container">
        <div className="blog-index-heading">
          <div>
            <span className="content-kicker">{pickLocalized(locale, siteContent.pageHeaders.blogKicker)}</span>
            <h2>{q || category ? (locale === "bn" ? "ফিল্টারকৃত নিবন্ধ" : "Filtered articles") : pickLocalized(locale, siteContent.pageHeaders.blogTitle)}</h2>
          </div>
          <span className="information-first-stat"><strong>{result.total}</strong> published</span>
        </div>

        <AutoFilterForm action="/blog" className="blog-public-filter">
          <label>
            <span className="sr-only">Search articles</span>
            <input defaultValue={q} maxLength={120} name="q" placeholder="Search articles" type="search" />
          </label>

          <label>
            <span className="sr-only">Filter by category</span>
            <select defaultValue={category} name="category">
              <option value="">All categories</option>
              {result.categories.map((item) => (
                <option key={item.id} value={item.slug}>{item.name}</option>
              ))}
            </select>
          </label>

          {q || category ? <Link className="public-secondary-button" href="/blog">Clear</Link> : null}
        </AutoFilterForm>

        {result.items.length ? (
          <div className="blog-card-grid">
            {result.items.map((post) => {
              const publishDate = post.publishedAt ?? post.createdAt;
              return (
                <article className={`blog-card ${post.isFeatured ? "is-featured" : ""}`} key={post.id}>
                  <Link className="blog-card-cover" href={`/blog/${post.slug}`}>
                    {post.coverImageUrl ? (
                      <img alt={post.coverImageAlt || post.title} decoding="async" loading="lazy" src={post.coverImageUrl} />
                    ) : (
                      <span className="blog-card-placeholder">Holy Life</span>
                    )}
                  </Link>

                  <div className="blog-card-body">
                    <div className="blog-card-meta">
                      <span>{post.category?.name ?? "Health article"}</span>
                      <span>{publishDate.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</span>
                    </div>

                    <h3><Link href={`/blog/${post.slug}`}>{post.title}</Link></h3>
                    {post.excerpt ? <p>{post.excerpt}</p> : null}

                    <div className="blog-card-footer">
                      {post.author?.doctorProfile?.status === "ACTIVE" ? (
                        <Link href={`/our-expertise/${post.author.doctorProfile.slug}`}>{post.authorName}</Link>
                      ) : (
                        <span>{post.authorName}</span>
                      )}
                      <span>{blogReadingMinutes(post.body)} min read</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="commerce-empty-public">
            <h2>No published articles found</h2>
            <p>Try another search or category.</p>
            <Link className="public-secondary-button" href="/blog">View all articles</Link>
          </div>
        )}

        {result.pageCount > 1 ? (
          <nav className="blog-public-pagination" aria-label="Blog pagination">
            <Link
              aria-disabled={result.page <= 1}
              className={`public-secondary-button ${result.page <= 1 ? "is-disabled" : ""}`}
              href={pageHref({ q, category, page: Math.max(1, result.page - 1) })}
            >
              Previous
            </Link>
            <span>Page {result.page} of {result.pageCount}</span>
            <Link
              aria-disabled={result.page >= result.pageCount}
              className={`public-secondary-button ${result.page >= result.pageCount ? "is-disabled" : ""}`}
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
          <section className="public-section public-section-muted">
            <div className="public-container information-first-hero">
              <h1>Health Articles</h1>
            </div>
          </section>
          {listing}
        </>
      )}
    </PublicShell>
  );
}
