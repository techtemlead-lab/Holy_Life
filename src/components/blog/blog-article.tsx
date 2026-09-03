/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { BlogMarkdown } from "@/components/blog/blog-markdown";
import { blogReadingMinutes } from "@/lib/blog/content";

type BlogArticleTag = {
  id?: string;
  name: string;
  slug: string;
};

type BlogArticleCategory = {
  id?: string;
  name: string;
  slug: string;
} | null;

export function BlogArticle({
  post,
  preview = false,
}: {
  post: {
    slug: string;
    title: string;
    excerpt: string | null;
    body: string;
    coverImageUrl: string | null;
    coverImageAlt: string | null;
    authorName: string;
    author?: { doctorProfile: { slug: string; status: string } | null } | null;
    publishedAt: Date | null;
    updatedAt: Date;
    category: BlogArticleCategory;
    tags: Array<{ tag: BlogArticleTag }>;
  };
  preview?: boolean;
}) {
  const publishDate = post.publishedAt ?? post.updatedAt;
  const readingMinutes = blogReadingMinutes(post.body);

  return (
    <article className="blog-article">
      <div className="public-container blog-article-shell">
        {preview ? (
          <div className="blog-preview-banner">
            Preview only — this article may not be publicly published yet.
          </div>
        ) : null}

        <header className="blog-article-header">
          <div className="blog-article-kicker">
            {post.category ? (
              <Link href={`/blog?category=${encodeURIComponent(post.category.slug)}`}>
                {post.category.name}
              </Link>
            ) : (
              <span>Holy Life article</span>
            )}
          </div>

          <h1>{post.title}</h1>

          {post.excerpt ? <p className="blog-article-excerpt">{post.excerpt}</p> : null}

          <div className="blog-article-meta">
            {post.author?.doctorProfile?.status === "ACTIVE" ? (
              <Link href={`/our-expertise/${post.author.doctorProfile.slug}`}>{post.authorName}</Link>
            ) : (
              <span>{post.authorName}</span>
            )}
            <span>{publishDate.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</span>
            <span>{readingMinutes} min read</span>
          </div>

          {post.tags.length ? (
            <div className="blog-tag-row" aria-label="Article tags">
              {post.tags.map(({ tag }) => (
                <span className="blog-tag-pill" key={tag.slug}>
                  #{tag.name}
                </span>
              ))}
            </div>
          ) : null}
        </header>

        {post.coverImageUrl ? (
          <figure className="blog-article-cover">
            <img
              alt={post.coverImageAlt || post.title}
              decoding="async"
              src={post.coverImageUrl}
            />
          </figure>
        ) : null}

        <BlogMarkdown body={post.body} />

        {!preview ? (
          <footer className="blog-article-footer">
            <Link className="public-secondary-button" href="/blog">
              Back to all articles
            </Link>
          </footer>
        ) : null}
      </div>
    </article>
  );
}
