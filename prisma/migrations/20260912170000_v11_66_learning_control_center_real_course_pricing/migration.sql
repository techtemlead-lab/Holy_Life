-- V11.66 makes the curated Linux course a real paid-course example while preserving admin edits.
-- Only the exact V11.65 curated course is targeted, and only while it still has the original free price.
UPDATE "Course"
SET
  "price" = 999.00,
  "compareAtPrice" = 1499.00,
  "currency" = 'BDT',
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'linux-devops-security-practical-bootcamp'
  AND "price" = 0.00;
