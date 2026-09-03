import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("V11.33 adds database-backed Blog CMS models and an additive migration", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260903012000_blog_articles_cms/migration.sql");

  assert.match(schema, /enum BlogPostStatus[\s\S]*SCHEDULED/);
  assert.match(schema, /model BlogPost\s*\{/);
  assert.match(schema, /model BlogCategory\s*\{/);
  assert.match(schema, /model BlogTag\s*\{/);
  assert.match(schema, /model BlogPostTag\s*\{/);
  assert.match(migration, /CREATE TABLE "BlogPost"/);
  assert.match(migration, /CREATE TABLE "BlogCategory"/);
  assert.match(migration, /CREATE TABLE "BlogTag"/);
  assert.doesNotMatch(migration, /DROP TABLE|TRUNCATE|DELETE FROM/);
});

test("V11.33 Blog lifecycle remains database-backed under dedicated Blog RBAC", () => {
  const list = read("src/app/admin/website/blog/page.tsx");
  const create = read("src/app/api/admin/website/blog/route.ts");
  const publish = read("src/app/api/admin/website/blog/[postId]/publish/route.ts");
  const schedule = read("src/app/api/admin/website/blog/[postId]/schedule/route.ts");
  const archive = read("src/app/api/admin/website/blog/[postId]/archive/route.ts");

  assert.match(list, /blog\.content\.article\.view/);
  assert.match(create, /blog\.content\.article\.create/);
  assert.match(publish, /blog\.content\.article\.publish/);
  assert.match(schedule, /blog\.content\.article\.schedule/);
  assert.match(archive, /blog\.content\.article\.archive/);
  assert.match(schedule, /status:\s*"SCHEDULED"/);
  assert.match(schedule, /publishedAt:\s*scheduledAt/);
  assert.match(archive, /action:\s*"ARCHIVE"/);
});

test("V11.33 public Blog excludes placeholder article cards and renders real posts", () => {
  const page = read("src/app/blog/page.tsx");
  const detail = read("src/app/blog/[slug]/page.tsx");
  const renderer = read("src/components/cms/public-page-renderer.tsx");

  assert.match(page, /listPublishedBlogPosts/);
  assert.match(page, /excludeSectionKeys=\{\["articles"\]\}/);
  assert.match(detail, /getPublishedBlogPost/);
  assert.match(detail, /BlogPosting/);
  assert.match(renderer, /excludeSectionKeys\?: string\[\]/);
  assert.match(renderer, /!excludedSectionKeys\.has\(section\.key\)/);
});

test("V11.33 Blog editor is Markdown-based and does not enable raw HTML rendering", () => {
  const editor = read("src/components/blog/blog-editor.tsx");
  const renderer = read("src/components/blog/blog-markdown.tsx");

  assert.match(editor, /Safe Markdown only/);
  assert.match(editor, /name="body"/);
  assert.doesNotMatch(renderer, /dangerouslySetInnerHTML/);
  assert.match(renderer, /safeHref/);
});

test("V11.33 Website CMS bridges to the Blog department and sitemap includes live posts", () => {
  const website = read("src/app/admin/website/page.tsx");
  const sitemap = read("src/app/sitemap.ts");

  assert.match(website, /href="\/admin\/blog"/);
  assert.match(website, />Open Blog department</);
  assert.match(sitemap, /listBlogSitemapPosts/);
  assert.match(sitemap, /\/blog\/\$\{post\.slug\}/);
});
