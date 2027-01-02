import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("CourseCreateStudio renders modern studio form with live catalog preview, doctor-instructor sync, and launch controls", () => {
  const studio = read("src/components/learning/course-create-studio.tsx");
  assert.match(studio, /encType="multipart\/form-data"/);
  assert.match(studio, /name="thumbnailFile"/);
  assert.match(studio, /name="thumbnailUrl"/);
  assert.match(studio, /name="initialStatus"/);
  assert.match(studio, /name="nextStep"/);
  assert.match(studio, /Live Catalog Preview/);
  assert.match(studio, /doctor:\$\{doc\.id\}/);
  assert.match(studio, /Add Modules/);
  assert.doesNotMatch(studio, /নাম \(English\)/);

  const page = read("src/app/admin/learning/courses/create/page.tsx");
  assert.match(page, /CourseCreateStudio/);
  assert.match(page, /getLocale\(/);
  assert.doesNotMatch(page, /ManagementModeTabs/);
});

test("POST /api/admin/learning/courses uses relative learningRedirect, doctor-instructor sync, and supports initialStatus/nextStep", () => {
  const route = read("src/app/api/admin/learning/courses/route.ts");
  assert.match(route, /resolveCourseInstructorId/);
  assert.match(route, /learningRedirect/);
  assert.doesNotMatch(route, /appUrl\(/);
  assert.match(route, /initialStatus/);
  assert.match(route, /nextStep === "content"/);
  assert.match(route, /panel=add-module/);
});

test("Doctor dashboard surfaces My courses and Create course quick links directly", () => {
  const adminPage = read("src/app/admin/page.tsx");
  assert.match(adminPage, /label: "My courses"/);
  assert.match(adminPage, /href: "\/admin\/learning\/courses"/);
  assert.match(adminPage, /label: "Create course"/);
  assert.match(adminPage, /href: "\/admin\/learning\/courses\/create"/);
});

test("CourseWorkspaceBanner and CourseJumpBar connect all 6 course-related routes consistently", () => {
  const banner = read("src/components/learning/course-workspace-banner.tsx");
  assert.match(banner, /Currently editing/);
  assert.match(banner, /Course settings/);
  assert.match(banner, /Manage content/);
  assert.match(banner, /Manage lessons/);
  assert.match(banner, /Students/);
  assert.match(banner, /Categories/);
  assert.match(banner, /Instructors/);
  assert.match(banner, /CourseJumpBar/);

  const jumpBar = read("src/components/learning/course-jump-bar.tsx");
  assert.match(jumpBar, /router\.push/);
  assert.match(jumpBar, /\/admin\/learning\/courses\/\$\{courseId\}/);

  for (const pagePath of [
    "src/app/admin/learning/courses/[courseId]/page.tsx",
    "src/app/admin/learning/courses/content/page.tsx",
    "src/app/admin/learning/courses/lessons/page.tsx",
    "src/app/admin/learning/courses/categories/page.tsx",
    "src/app/admin/learning/courses/instructors/page.tsx",
    "src/app/admin/learning/enrollments/page.tsx",
  ]) {
    assert.match(read(pagePath), /CourseWorkspaceBanner/, `${pagePath} must render CourseWorkspaceBanner`);
  }

  const enrollments = read("src/app/admin/learning/enrollments/page.tsx");
  assert.match(enrollments, /status: \{ not: "ARCHIVED" \}/);
  assert.match(enrollments, /defaultValue=\{courseId\}/);
});
