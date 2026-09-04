import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (relative: string) => fs.readFileSync(path.join(root, relative), "utf8");

test("V11.45 course navigation exposes five separate workspaces", () => {
  const navigation = read("src/config/navigation.ts");
  for (const [label, href] of [
    ["Courses", "/admin/learning/courses"],
    ["Categories", "/admin/learning/courses/categories"],
    ["Instructors", "/admin/learning/courses/instructors"],
    ["Lessons", "/admin/learning/courses/lessons"],
    ["Content", "/admin/learning/courses/content"],
  ]) {
    assert.match(navigation, new RegExp(`label: \\"${label}\\"[\\s\\S]*?href: \\"${href.replaceAll("/", "\\/")}\\"`));
  }
  assert.doesNotMatch(navigation, /Lessons & content/);
});

test("V11.45 category and instructor management are separated", () => {
  const categories = read("src/app/admin/learning/courses/categories/page.tsx");
  const instructors = read("src/app/admin/learning/courses/instructors/page.tsx");
  assert.match(categories, /title="Course categories"/);
  assert.doesNotMatch(categories, /Instructor data|Add instructor|api\/admin\/learning\/instructors/);
  assert.match(instructors, /title="Instructors"/);
  assert.match(instructors, /api\/admin\/learning\/instructors/);
  assert.doesNotMatch(instructors, /Add category|api\/admin\/learning\/categories/);
});

test("V11.45 lessons and content have distinct responsibilities", () => {
  const lessons = read("src/app/admin/learning/courses/lessons/page.tsx");
  const content = read("src/app/admin/learning/courses/content/page.tsx");
  assert.match(lessons, /value="metadata"/);
  assert.match(lessons, /Add lesson/);
  assert.doesNotMatch(lessons, /name="content" rows=/);
  assert.match(content, /value="content"/);
  assert.match(content, /Module structure/);
  assert.match(content, /Lesson content/);
  assert.match(content, /name="content" rows=/);
});

test("V11.45 lesson API preserves metadata-content separation and validates module ownership", () => {
  const updateRoute = read("src/app/api/admin/learning/lessons/[lessonId]/route.ts");
  const createRoute = read("src/app/api/admin/learning/lessons/route.ts");
  assert.match(updateRoute, /intent === "content"/);
  assert.match(updateRoute, /intent === "metadata"/);
  assert.match(createRoute, /moduleRef/);
  assert.match(createRoute, /id: moduleId, courseId/);
  assert.match(createRoute, /selected module does not belong to that course/i);
});

test("V11.45 dedicated routes use scoped navigation permissions and redirects", () => {
  const rbac = read("src/lib/rbac/navigation.ts");
  const instructorCreate = read("src/app/api/admin/learning/instructors/route.ts");
  const instructorUpdate = read("src/app/api/admin/learning/instructors/[instructorId]/route.ts");
  assert.match(rbac, /\/admin\/learning\/courses\/lessons", "learning\.courses\.lesson\.manage/);
  assert.match(rbac, /\/admin\/learning\/courses\/instructors", "learning\.courses\.course\.edit/);
  assert.match(instructorCreate, /\/admin\/learning\/courses\/instructors/);
  assert.match(instructorUpdate, /\/admin\/learning\/courses\/instructors/);
});

test("V11.45 course detail delegates curriculum work without removing course settings", () => {
  const page = read("src/app/admin/learning/courses/[courseId]/page.tsx");
  assert.match(page, /Course details & commercial settings/);
  assert.match(page, /Manage lessons/);
  assert.match(page, /Manage content/);
  assert.doesNotMatch(page, /Add lesson to/);
  assert.doesNotMatch(page, /Save module/);
});
