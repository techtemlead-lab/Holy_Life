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
    <article className="py-10 sm:py-14 lg:py-16">
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
        {preview ? (
          <div className="mb-6 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100">
            Preview only — this article may not be publicly published yet.
          </div>
        ) : null}

        <header className="mb-8 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#0d9488]">
            {post.category ? (
              <Link className="hover:underline" href={`/blog?category=${encodeURIComponent(post.category.slug)}`}>
                {post.category.name}
              </Link>
            ) : (
              <span>Holy Life article</span>
            )}
          </div>

          <h1 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-[2.5rem]">
            {post.title}
          </h1>

          {post.excerpt ? (
            <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
              {post.excerpt}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-y border-border/70 py-3 text-xs font-medium text-muted-foreground">
            {post.author?.doctorProfile?.status === "ACTIVE" ? (
              <Link className="font-semibold text-foreground hover:text-[#0d9488] hover:underline" href={`/our-expertise/${post.author.doctorProfile.slug}`}>
                {post.authorName}
              </Link>
            ) : (
              <span className="font-semibold text-foreground">{post.authorName}</span>
            )}
            <span>{publishDate.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</span>
            <span>{readingMinutes} min read</span>
          </div>

          {post.tags.length ? (
            <div className="flex flex-wrap items-center gap-2" aria-label="Article tags">
              {post.tags.map(({ tag }) => (
                <span
                  className="inline-flex items-center rounded-full border border-border bg-secondary/60 px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground"
                  key={tag.slug}
                >
                  #{tag.name}
                </span>
              ))}
            </div>
          ) : null}
        </header>

        {post.coverImageUrl ? (
          <figure className="mb-8 overflow-hidden rounded-2xl border border-border/80 bg-secondary/30 shadow-sm">
            <img
              alt={post.coverImageAlt || post.title}
              className="aspect-[16/9] w-full object-cover"
              decoding="async"
              src={post.coverImageUrl}
            />
          </figure>
        ) : null}

        <BlogMarkdown body={post.body} />

        {!preview ? (
          <footer className="mt-10 border-t border-border/70 pt-6">
            <Link className="public-secondary-button rounded-xl px-4 text-sm" href="/blog">
              Back to all articles
            </Link>
          </footer>
        ) : null}
      </div>
    </article>
  );
}
