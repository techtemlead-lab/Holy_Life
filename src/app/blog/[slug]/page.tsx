import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogArticle } from "@/components/blog/blog-article";
import { PublicShell } from "@/components/layout/public-shell";
import { getPublishedBlogPost, getRelatedBlogPosts } from "@/lib/blog/queries";

export const dynamic = "force-dynamic";

const origin = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedBlogPost(slug);

  if (!post) return {};

  const title = post.seoTitle ?? post.title;
  const description = post.seoDescription ?? post.excerpt ?? undefined;
  const canonical = post.canonicalPath ?? `/blog/${post.slug}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "article",
      title,
      description,
      url: `${origin}${canonical}`,
      publishedTime: (post.publishedAt ?? post.createdAt).toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      images: post.coverImageUrl ? [{ url: post.coverImageUrl, alt: post.coverImageAlt ?? post.title }] : undefined,
    },
  };
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPublishedBlogPost(slug);

  if (!post) notFound();

  const related = await getRelatedBlogPosts({
    postId: post.id,
    categoryId: post.categoryId,
    tagIds: post.tags.map((item) => item.tagId),
    take: 3,
  });

  const canonical = post.canonicalPath ?? `/blog/${post.slug}`;
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt ?? undefined,
    image: post.coverImageUrl ? [post.coverImageUrl] : undefined,
    datePublished: (post.publishedAt ?? post.createdAt).toISOString(),
    dateModified: post.updatedAt.toISOString(),
    mainEntityOfPage: `${origin}${canonical}`,
    author: {
      "@type": "Person",
      name: post.authorName,
      ...(post.author?.doctorProfile?.status === "ACTIVE"
        ? { url: `${origin}/our-expertise/${post.author.doctorProfile.slug}` }
        : {}),
    },
    publisher: { "@type": "Organization", name: "Holy Life" },
  }).replace(/</g, "\\u003c");

  return (
    <PublicShell>
      <script dangerouslySetInnerHTML={{ __html: jsonLd }} type="application/ld+json" />
      <BlogArticle post={post} />

      {related.length ? (
        <section className="border-t border-border/70 bg-secondary/35 py-12 sm:py-16">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#0d9488]">
                  Continue reading
                </span>
                <h2 className="text-2xl font-bold tracking-tight text-foreground">Related articles</h2>
              </div>
              <Link className="public-secondary-button h-9 rounded-xl px-4 text-xs" href="/blog">
                All articles
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {related.map((item) => (
                <article
                  className="flex flex-col gap-2 rounded-2xl border border-border/80 bg-card p-5 shadow-2xs transition hover:border-teal-600/40 hover:shadow-sm"
                  key={item.id}
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0d9488]">
                    {item.category?.name ?? "Health article"}
                  </span>
                  <h3 className="text-base font-bold leading-snug text-foreground">
                    <Link className="transition-colors hover:text-[#0d9488]" href={`/blog/${item.slug}`}>
                      {item.title}
                    </Link>
                  </h3>
                  {item.excerpt ? (
                    <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                      {item.excerpt}
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </PublicShell>
  );
}
