import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (path: string) => fs.readFileSync(path, "utf8");

test("V11.64 archives every existing course without destructive deletion", () => {
  const migration = read("prisma/migrations/20260912154500_v11_64_course_catalog_reset/migration.sql");

  assert.match(migration, /UPDATE "Course"/);
  assert.match(migration, /"status"\s*=\s*'ARCHIVED'::"CourseStatus"/);
  assert.match(migration, /"archivedAt"\s*=\s*COALESCE/);
  assert.match(migration, /"isFeatured"\s*=\s*false/);
  assert.match(migration, /WHERE "status" <> 'ARCHIVED'::"CourseStatus"/);

  assert.doesNotMatch(migration, /\bDELETE\s+FROM\b/i);
  assert.doesNotMatch(migration, /\bTRUNCATE\b/i);
  assert.doesNotMatch(migration, /\bDROP\s+(TABLE|COLUMN|TYPE)\b/i);
  assert.doesNotMatch(migration, /CourseCategory/);
  assert.doesNotMatch(migration, /InstructorProfile/);
  assert.doesNotMatch(migration, /CourseEnrollment/);
});

test("V11.64 keeps archived courses out of the public and default admin course sections", () => {
  const queries = read("src/lib/learning/queries.ts");
  const adminList = read("src/components/learning/admin-course-list.tsx");

  assert.match(queries, /status:\s*"PUBLISHED"/);
  assert.match(adminList, /status:\s*\{\s*not:\s*"ARCHIVED"\s*\}/);
});

test("V11.64 seed archives off-topic demo courses non-destructively while publishing bilingual health courses", () => {
  const seed = read("prisma/seed.ts");

  assert.match(seed, /status:\s*"PUBLISHED",\s*language:\s*"Bangla"/s);
  assert.match(seed, /linux-devops-security-practical-bootcamp/);
  assert.match(seed, /status:\s*"ARCHIVED",\s*isFeatured:\s*false,\s*archivedAt:\s*new Date\(\)/);
});

test("V11.64 forensic audit records the one strict proposal gap", () => {
  const audit = read("docs/V11_64_PROPOSAL_FORENSIC_AUDIT.md");

  assert.match(audit, /Phase 1: \*\*100\.00%\*\*/);
  assert.match(audit, /Phase 2: \*\*98\.72%\*\*/);
  assert.match(audit, /Combined: \*\*99\.36%\*\*/);
  assert.match(audit, /assignment submission\/review workflow is absent/i);
  assert.match(audit, /data-preserving archive/i);
});
