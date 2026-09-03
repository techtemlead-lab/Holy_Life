import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PERMISSION_KEYS, ROLE_PRESETS } from "../src/lib/rbac/catalog";

const read = (path: string) => readFileSync(path, "utf8");

test("V11.35 makes Our Expertise canonical while preserving permanent Doctors compatibility routes", () => {
  const listing = read("src/app/our-expertise/page.tsx");
  const detail = read("src/app/our-expertise/[slug]/page.tsx");
  const legacyListing = read("src/app/doctors/page.tsx");
  const legacyDetail = read("src/app/doctors/[slug]/page.tsx");
  const sitemap = read("src/app/sitemap.ts");
  const robots = read("src/app/robots.ts");

  assert.match(listing, /alternates:\s*\{ canonical: "\/our-expertise" \}/);
  assert.match(listing, /listActiveDoctors\(\)/);
  assert.match(detail, /const canonical = `\/our-expertise\/\$\{slug\}`/);
  assert.match(detail, /returnTo=\{`\/our-expertise\/\$\{doctor\.slug\}`\}/);
  assert.match(legacyListing, /permanentRedirect\("\/our-expertise"\)/);
  assert.match(legacyDetail, /permanentRedirect\(`\/our-expertise\/\$\{encodeURIComponent\(slug\)\}`\)/);
  assert.match(sitemap, /path: "\/our-expertise"/);
  assert.match(sitemap, /`\$\{origin\}\/our-expertise\/\$\{doctor\.slug\}`/);
  assert.match(robots, /"\/our-expertise"/);
  assert.doesNotMatch(sitemap, /path: "\/doctors"/);
});

test("V11.35 promotes Blog to a first-class department and canonical Admin workspace", () => {
  const schema = read("prisma/schema.prisma");
  const navigation = read("src/config/navigation.ts");
  const departmentControl = read("src/app/super-admin/control/departments/page.tsx");
  const blogDepartment = read("src/app/super-admin/departments/blog/page.tsx");
  const adminAlias = read("src/app/admin/blog/page.tsx");
  const apiAlias = read("src/app/api/admin/blog/route.ts");

  assert.match(schema, /enum DepartmentCode[\s\S]*BLOG/);
  assert.match(navigation, /label: "Blog management"[\s\S]*href: "\/admin\/blog"/);
  assert.match(navigation, /label: "Blog"[\s\S]*href: "\/super-admin\/departments\/blog"/);
  assert.match(departmentControl, /code: "BLOG"[\s\S]*prefixes: \["\/blog", "\/admin\/blog"\]/);
  assert.match(blogDepartment, /title="Blog control"/);
  assert.match(blogDepartment, /Open Blog operations/);
  assert.match(adminAlias, /@\/app\/admin\/website\/blog\/page/);
  assert.match(apiAlias, /@\/app\/api\/admin\/website\/blog\/route/);
});

test("V11.35 defines dedicated Blog RBAC including Blog Manager and Doctor author scope", () => {
  const catalog = read("src/lib/rbac/catalog.ts");
  const navRbac = read("src/lib/rbac/navigation.ts");

  for (const permission of [
    "blog.content.article.view",
    "blog.content.article.create",
    "blog.content.article.edit-own",
    "blog.content.article.edit-any",
    "blog.content.article.submit",
    "blog.content.article.review",
    "blog.content.article.publish",
    "blog.content.article.schedule",
    "blog.content.article.archive",
    "blog.taxonomy.category.manage",
    "blog.taxonomy.tag.manage",
  ]) {
    assert.equal(PERMISSION_KEYS.has(permission), true, `Missing Blog permission: ${permission}`);
  }

  const blogManager = ROLE_PRESETS.find((role) => role.code === "BLOG_MANAGER");
  assert.ok(blogManager, "BLOG_MANAGER role preset must exist.");
  assert.deepEqual(blogManager.patterns, ["blog.*"]);
  assert.match(catalog, /code: "DOCTOR"[\s\S]*"blog\.content\.article\.edit-own"[\s\S]*"blog\.content\.article\.submit"/);
  assert.match(catalog, /code: "DOCTOR_MANAGER"[\s\S]*"blog\.content\.article\.review"/);
  assert.match(navRbac, /\["\/admin\/blog\/categories", "blog\.taxonomy\.category\.manage"\]/);
  assert.match(navRbac, /\["\/admin\/blog\/tags", "blog\.taxonomy\.tag\.manage"\]/);
  assert.match(navRbac, /\["\/admin\/blog\/create", "blog\.content\.article\.create"\]/);
  assert.match(navRbac, /\["\/admin\/blog", "blog\.content\.article\.view"\]/);
});

test("V11.35 enforces Doctor ownership and draft-only editing on the server", () => {
  const access = read("src/lib/blog/admin-access.ts");
  const update = read("src/app/api/admin/website/blog/[postId]/route.ts");
  const submit = read("src/app/api/admin/website/blog/[postId]/submit/route.ts");
  const draft = read("src/app/api/admin/website/blog/[postId]/draft/route.ts");

  assert.match(access, /return canViewAllBlogPosts\(user\) \? \{\} : \{ authorId: user\.id \}/);
  assert.match(access, /post\.status === "DRAFT"[\s\S]*post\.authorId === user\.id[\s\S]*blog\.content\.article\.edit-own/);
  assert.match(access, /post\.status !== "DRAFT"[\s\S]*blog\.content\.article\.submit/);
  assert.match(update, /canEditBlogPost\(session\.user, existing\)/);
  assert.match(submit, /canSubmitBlogPost\(session\.user, post\)/);
  assert.match(submit, /status: "REVIEW"/);
  assert.match(draft, /blog\.content\.article\.review/);
  assert.match(draft, /status: "DRAFT"/);
});

test("V11.35 separates publishing lifecycle permissions from Doctor authorship", () => {
  const publish = read("src/app/api/admin/website/blog/[postId]/publish/route.ts");
  const schedule = read("src/app/api/admin/website/blog/[postId]/schedule/route.ts");
  const archive = read("src/app/api/admin/website/blog/[postId]/archive/route.ts");
  const detail = read("src/app/admin/website/blog/[postId]/page.tsx");
  const preview = read("src/app/website-preview/blog/[postId]/page.tsx");

  assert.match(publish, /blog\.content\.article\.publish/);
  assert.match(schedule, /blog\.content\.article\.schedule/);
  assert.match(archive, /blog\.content\.article\.archive/);
  assert.match(publish, /post\.status === "ARCHIVED"/);
  assert.match(schedule, /post\.status === "PUBLISHED"/);
  assert.match(detail, /canSubmitBlogPost/);
  assert.match(detail, /post\.status !== "PUBLISHED" && post\.status !== "ARCHIVED"/);
  assert.match(preview, /blogPostAccessWhere\(session\.user\)/);
  assert.match(preview, /blog\.content\.article\.view/);
});

test("V11.35 connects public Blog authors to active Our Expertise profiles", () => {
  const queries = read("src/lib/blog/queries.ts");
  const listing = read("src/app/blog/page.tsx");
  const article = read("src/components/blog/blog-article.tsx");
  const detail = read("src/app/blog/[slug]/page.tsx");

  assert.match(queries, /author:\s*\{ select: \{ doctorProfile:/);
  assert.match(listing, /\/our-expertise\/\$\{post\.author\.doctorProfile\.slug\}/);
  assert.match(article, /\/our-expertise\/\$\{post\.author\.doctorProfile\.slug\}/);
  assert.match(detail, /\/our-expertise\/\$\{post\.author\.doctorProfile\.slug\}/);
  assert.match(listing, /post\.author\?\.doctorProfile\?\.status === "ACTIVE"/);
});

test("V11.35 keeps Blog and Website summaries separate", () => {
  const admin = read("src/app/admin/page.tsx");
  const owner = read("src/app/super-admin/page.tsx");
  const website = read("src/app/admin/website/page.tsx");

  assert.match(admin, /title="Blog"/);
  assert.match(admin, /href="\/admin\/blog"/);
  assert.match(admin, /In review/);
  assert.match(owner, /title="Blog"/);
  assert.match(owner, /href="\/super-admin\/departments\/blog"/);
  assert.match(website, /href="\/admin\/blog"[\s\S]*Open Blog department/);
});

test("V11.35 migrations are additive, preserve Blog data, and migrate live Doctors links", () => {
  const enums = read("prisma/migrations/20260903065000_v11_35_blog_department_enums/migration.sql");
  const integration = read("prisma/migrations/20260903065100_v11_35_blog_department_rbac_expertise/migration.sql");

  assert.match(enums, /ADD VALUE IF NOT EXISTS 'BLOG'/);
  assert.match(enums, /ADD VALUE IF NOT EXISTS 'REVIEW' AFTER 'DRAFT'/);
  assert.match(integration, /'BLOG_MANAGER'/);
  assert.match(integration, /WHERE r\."code" = 'DOCTOR'/);
  assert.match(integration, /WHERE r\."code" = 'DOCTOR_MANAGER'/);
  assert.match(integration, /"slug" = 'our-expertise'/);
  assert.match(integration, /replace\("content"::text, '\/doctors', '\/our-expertise'\)::jsonb/);
  assert.match(integration, /navigation\.visibility\.v1/);
  assert.doesNotMatch(`${enums}\n${integration}`, /DROP\s+(TABLE|COLUMN|TYPE)|TRUNCATE|DELETE\s+FROM/i);
});
