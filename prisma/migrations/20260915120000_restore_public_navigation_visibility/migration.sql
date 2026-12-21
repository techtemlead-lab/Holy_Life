-- Restore public website header/footer navigation visibility and core CMS page flags.
-- Safe additive data update only; preserves USER_DASHBOARD and ADMIN_PANEL visibility rules.
BEGIN;

UPDATE "SystemSetting"
SET "value" = COALESCE("value", '{}'::jsonb) || '{"version":1,"PUBLIC_SITE":[]}'::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'navigation.visibility.v1';

WITH desired_pages (
  "slug",
  "showInHeader",
  "showInFooter",
  "headerOrder",
  "footerOrder"
) AS (
  VALUES
    ('home', TRUE, FALSE, 10, 0),
    ('about', TRUE, TRUE, 20, 10),
    ('our-expertise', TRUE, TRUE, 30, 20),
    ('appointment', TRUE, TRUE, 40, 30),
    ('services', FALSE, TRUE, 0, 35),
    ('programs', FALSE, TRUE, 0, 40),
    ('packages', FALSE, TRUE, 0, 45),
    ('courses', TRUE, TRUE, 50, 50),
    ('shop', TRUE, TRUE, 60, 60),
    ('blog', TRUE, TRUE, 70, 70),
    ('contact', FALSE, TRUE, 0, 80),
    ('privacy', FALSE, TRUE, 0, 90),
    ('terms', FALSE, TRUE, 0, 100)
)
UPDATE "WebsitePage" AS p
SET
  "status" = 'PUBLISHED',
  "archivedAt" = NULL,
  "publishedAt" = COALESCE(p."publishedAt", CURRENT_TIMESTAMP),
  "showInHeader" = d."showInHeader",
  "showInFooter" = d."showInFooter",
  "headerOrder" = d."headerOrder",
  "footerOrder" = d."footerOrder",
  "updatedAt" = CURRENT_TIMESTAMP
FROM desired_pages AS d
WHERE p."slug" = d."slug";

UPDATE "WebsitePage"
SET
  "showInHeader" = FALSE,
  "showInFooter" = FALSE,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'doctors';

COMMIT;
