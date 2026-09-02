import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("V11.33.1 keeps the Blog edit page render pure while preserving public-state and schedule validation", () => {
  const page = readFileSync(
    "src/app/admin/website/blog/[postId]/page.tsx",
    "utf8",
  );
  const queries = readFileSync("src/lib/blog/queries.ts", "utf8");
  const schedule = readFileSync(
    "src/app/api/admin/website/blog/[postId]/schedule/route.ts",
    "utf8",
  );

  assert.match(page, /getPublishedBlogPost\(post\.slug\)/);
  assert.match(page, /const isPublicNow = Boolean\(publicPost\)/);
  assert.doesNotMatch(page, /Date\.now\(\)/);
  assert.doesNotMatch(page, /new Date\(\)/);

  assert.match(queries, /liveBlogWhere\(new Date\(\)\)/);
  assert.match(schedule, /scheduledAt\.getTime\(\) <= Date\.now\(\) \+ 60_000/);
});
