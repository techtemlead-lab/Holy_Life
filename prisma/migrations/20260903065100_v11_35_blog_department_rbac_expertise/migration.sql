-- V11.35: first-class Blog RBAC + Our Expertise canonical public route.
-- Additive/data-preserving migration. No Blog post, doctor, role assignment, or CMS content is deleted.

INSERT INTO "Permission" ("id", "key", "department", "module", "resource", "action", "description", "createdAt", "updatedAt")
VALUES
  ('v1135_blog_article_view', 'blog.content.article.view', 'BLOG', 'content', 'article', 'view', 'Open the Blog workspace; record access remains author-scoped unless broader editorial authority is granted.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('v1135_blog_article_create', 'blog.content.article.create', 'BLOG', 'content', 'article', 'create', 'Create a Blog article draft.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('v1135_blog_article_edit_own', 'blog.content.article.edit-own', 'BLOG', 'content', 'article', 'edit-own', 'Edit an article authored by the current user while it remains a draft.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('v1135_blog_article_edit_any', 'blog.content.article.edit-any', 'BLOG', 'content', 'article', 'edit-any', 'Edit any non-archived Blog article.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('v1135_blog_article_submit', 'blog.content.article.submit', 'BLOG', 'content', 'article', 'submit', 'Submit an authored draft for editorial review.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('v1135_blog_article_review', 'blog.content.article.review', 'BLOG', 'content', 'article', 'review', 'Review submitted Blog articles and return them to draft when changes are required.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('v1135_blog_article_publish', 'blog.content.article.publish', 'BLOG', 'content', 'article', 'publish', 'Publish reviewed Blog articles immediately.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('v1135_blog_article_schedule', 'blog.content.article.schedule', 'BLOG', 'content', 'article', 'schedule', 'Schedule Blog articles for future publication.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('v1135_blog_article_archive', 'blog.content.article.archive', 'BLOG', 'content', 'article', 'archive', 'Archive Blog articles without deleting their records.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('v1135_blog_category_manage', 'blog.taxonomy.category.manage', 'BLOG', 'taxonomy', 'category', 'manage', 'Create and maintain Blog categories.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('v1135_blog_tag_manage', 'blog.taxonomy.tag.manage', 'BLOG', 'taxonomy', 'tag', 'manage', 'Create and maintain Blog tags.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "department" = EXCLUDED."department",
  "module" = EXCLUDED."module",
  "resource" = EXCLUDED."resource",
  "action" = EXCLUDED."action",
  "description" = EXCLUDED."description",
  "updatedAt" = CURRENT_TIMESTAMP;

INSERT INTO "Role" (
  "id", "code", "name", "description", "status", "defaultDataScope",
  "isSystem", "isAdminRole", "isMasterAdmin", "displayOrder", "createdAt", "updatedAt"
)
VALUES (
  'v1135_blog_manager_role', 'BLOG_MANAGER', 'Blog Manager',
  'Full Blog editorial, publishing, taxonomy, and lifecycle control.',
  'ACTIVE', 'ALL', TRUE, TRUE, FALSE, 150, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
)
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name",
  "description" = EXCLUDED."description",
  "status" = 'ACTIVE',
  "defaultDataScope" = 'ALL',
  "isSystem" = TRUE,
  "isAdminRole" = TRUE,
  "isMasterAdmin" = FALSE,
  "archivedAt" = NULL,
  "updatedAt" = CURRENT_TIMESTAMP;

-- Full Blog authority: Master Admin, Website Content Manager, and dedicated Blog Manager.
INSERT INTO "RolePermission" ("roleId", "permissionId", "allowed", "grantedAt", "updatedAt")
SELECT r."id", p."id", TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" LIKE 'blog.%'
WHERE r."code" IN ('MASTER_ADMIN', 'WEBSITE_CONTENT_MANAGER', 'BLOG_MANAGER')
ON CONFLICT ("roleId", "permissionId") DO UPDATE SET
  "allowed" = TRUE,
  "updatedAt" = CURRENT_TIMESTAMP;

-- Doctor author scope: create and edit only own DRAFT content, then submit for review.
INSERT INTO "RolePermission" ("roleId", "permissionId", "allowed", "grantedAt", "updatedAt")
SELECT r."id", p."id", TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" IN (
  'blog.content.article.view',
  'blog.content.article.create',
  'blog.content.article.edit-own',
  'blog.content.article.submit'
)
WHERE r."code" = 'DOCTOR'
ON CONFLICT ("roleId", "permissionId") DO UPDATE SET
  "allowed" = TRUE,
  "updatedAt" = CURRENT_TIMESTAMP;

-- Doctor Manager can see the editorial queue and return submitted work for changes, but cannot publish.
INSERT INTO "RolePermission" ("roleId", "permissionId", "allowed", "grantedAt", "updatedAt")
SELECT r."id", p."id", TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" IN (
  'blog.content.article.view',
  'blog.content.article.review'
)
WHERE r."code" = 'DOCTOR_MANAGER'
ON CONFLICT ("roleId", "permissionId") DO UPDATE SET
  "allowed" = TRUE,
  "updatedAt" = CURRENT_TIMESTAMP;

-- Keep the platform department setting additive; preserve all existing department configuration.
INSERT INTO "SystemSetting" ("id", "key", "value", "isSecret", "createdAt", "updatedAt")
VALUES (
  'v1135_platform_departments',
  'platform.departments',
  '{"healthcare":{"enabled":true},"commerce":{"enabled":true},"learning":{"enabled":true},"blog":{"enabled":true}}'::jsonb,
  FALSE,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("key") DO UPDATE SET
  "value" = COALESCE("SystemSetting"."value", '{}'::jsonb) || '{"blog":{"enabled":true}}'::jsonb,
  "updatedAt" = CURRENT_TIMESTAMP;

-- Canonicalize the existing database-backed Doctors navigation page without losing its content/sections.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "WebsitePage" WHERE "slug" = 'doctors')
     AND NOT EXISTS (SELECT 1 FROM "WebsitePage" WHERE "slug" = 'our-expertise') THEN
    UPDATE "WebsitePage"
    SET
      "slug" = 'our-expertise',
      "title" = 'Our Expertise',
      "navigationLabel" = 'Our Expertise',
      "excerpt" = 'Meet Holy Life doctors and specialists across our areas of expertise.',
      "seoTitle" = COALESCE(NULLIF("seoTitle", ''), 'Our Expertise | Holy Life'),
      "seoDescription" = COALESCE(NULLIF("seoDescription", ''), 'Meet Holy Life doctors and specialists across our areas of expertise.'),
      "canonicalPath" = '/our-expertise',
      "showInHeader" = TRUE,
      "updatedAt" = CURRENT_TIMESTAMP
    WHERE "slug" = 'doctors';
  ELSIF EXISTS (SELECT 1 FROM "WebsitePage" WHERE "slug" = 'our-expertise') THEN
    UPDATE "WebsitePage"
    SET
      "title" = 'Our Expertise',
      "navigationLabel" = 'Our Expertise',
      "canonicalPath" = '/our-expertise',
      "showInHeader" = TRUE,
      "updatedAt" = CURRENT_TIMESTAMP
    WHERE "slug" = 'our-expertise';

    UPDATE "WebsitePage"
    SET "showInHeader" = FALSE, "showInFooter" = FALSE, "updatedAt" = CURRENT_TIMESTAMP
    WHERE "slug" = 'doctors';
  ELSE
    INSERT INTO "WebsitePage" (
      "id", "slug", "title", "navigationLabel", "excerpt", "status", "isSystem",
      "showInHeader", "showInFooter", "headerOrder", "footerOrder",
      "seoTitle", "seoDescription", "canonicalPath", "publishedAt", "version", "createdAt", "updatedAt"
    ) VALUES (
      'v1135_our_expertise_page', 'our-expertise', 'Our Expertise', 'Our Expertise',
      'Meet Holy Life doctors and specialists across our areas of expertise.', 'PUBLISHED', TRUE,
      TRUE, TRUE, 20, 20,
      'Our Expertise | Holy Life', 'Meet Holy Life doctors and specialists across our areas of expertise.',
      '/our-expertise', CURRENT_TIMESTAMP, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    );
  END IF;
END $$;

-- Blog is a first-class public department and should be exposed in header navigation when the CMS record exists.
UPDATE "WebsitePage"
SET "showInHeader" = TRUE, "headerOrder" = CASE WHEN "headerOrder" = 0 THEN 70 ELSE "headerOrder" END, "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'blog';

-- Migrate live structured content/navigation pointers. Historical revisions remain immutable; old routes still redirect permanently.
UPDATE "WebsiteSection"
SET "content" = replace("content"::text, '/doctors', '/our-expertise')::jsonb, "updatedAt" = CURRENT_TIMESTAMP
WHERE "content"::text LIKE '%/doctors%';

UPDATE "SiteSection"
SET "content" = replace("content"::text, '/doctors', '/our-expertise')::jsonb, "updatedAt" = CURRENT_TIMESTAMP
WHERE "content"::text LIKE '%/doctors%';

UPDATE "NavigationItem"
SET
  "href" = replace("href", '/doctors', '/our-expertise'),
  "title" = CASE WHEN lower("title") = 'doctors' THEN 'Our Expertise' ELSE "title" END,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "href" = '/doctors' OR "href" LIKE '/doctors/%';

UPDATE "SystemSetting"
SET "value" = replace("value"::text, '/doctors', '/our-expertise')::jsonb, "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'navigation.visibility.v1' AND "value"::text LIKE '%/doctors%';
