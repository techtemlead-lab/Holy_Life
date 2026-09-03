import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogArticle } from "@/components/blog/blog-article";
import { PublicShell } from "@/components/layout/public-shell";
import { getPublishedBlogPost, getRelatedBlogPosts } from "@/lib/blog/queries";

export const dynamic = "force-dynamic";

const origin = (process.env.APP_URL ?? "https://holylife.techteamlead.com").replace(/\/+$/, "");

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
        <section className="public-section public-section-muted blog-related-section">
          <div className="public-container">
            <div className="blog-index-heading">
              <div><span className="content-kicker">Continue reading</span><h2>Related articles</h2></div>
              <Link className="public-secondary-button" href="/blog">All articles</Link>
            </div>

            <div className="blog-related-grid">
              {related.map((item) => (
                <article key={item.id}>
                  <span>{item.category?.name ?? "Health article"}</span>
                  <h3><Link href={`/blog/${item.slug}`}>{item.title}</Link></h3>
                  {item.excerpt ? <p>{item.excerpt}</p> : null}
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </PublicShell>
  );
}
