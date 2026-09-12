-- V11.64 Course Catalog Reset
-- Data-preserving removal: existing courses are archived instead of hard-deleted.
-- Public catalog queries only PUBLISHED courses and the default Admin course list excludes ARCHIVED courses.
-- Enrollment, certificate, review, quiz, progress, payment and audit history remain intact.

UPDATE "Course"
SET
  "status" = 'ARCHIVED'::"CourseStatus",
  "archivedAt" = COALESCE("archivedAt", CURRENT_TIMESTAMP),
  "isFeatured" = false,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "status" <> 'ARCHIVED'::"CourseStatus";
