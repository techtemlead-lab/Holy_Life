import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { slugifyWithFallback } from "../src/lib/learning/validation";

function read(path: string): string {
  return fs.readFileSync(path, "utf8");
}

test("slugifyWithFallback creates valid ASCII slugs for English and fallback slugs for Bangla-only titles", () => {
  assert.equal(slugifyWithFallback("Safe Home Movement", "course"), "safe-home-movement");
  assert.equal(slugifyWithFallback("Clinical Diabetes 101!", "course"), "clinical-diabetes-101");

  const bnCourseSlug = slugifyWithFallback("ডায়াবেটিস নিয়ন্ত্রণ ও লাইফস্টাইল", "course");
  assert.match(bnCourseSlug, /^course-[a-z0-9]+$/);

  const bnLessonSlug = slugifyWithFallback("পর্ব ১: পুষ্টি পরিচিতি", "lesson");
  assert.match(bnLessonSlug, /^lesson-[a-z0-9]+$/);
});

test("learning API update routes guard locale-specific fields with form.has so edits never wipe the other language", () => {
  const courseUpdate = read("src/app/api/admin/learning/courses/[courseId]/route.ts");
  for (const field of [
    "title",
    "titleBn",
    "slug",
    "shortDescription",
    "shortDescriptionBn",
    "description",
    "descriptionBn",
    "learningOutcomes",
    "learningOutcomesBn",
    "requirements",
    "requirementsBn",
  ]) {
    assert.match(courseUpdate, new RegExp(`form\\.has\\("${field}"\\)`));
  }

  const moduleUpdate = read("src/app/api/admin/learning/modules/[moduleId]/route.ts");
  for (const field of ["title", "titleBn", "description", "descriptionBn"]) {
    assert.match(moduleUpdate, new RegExp(`form\\.has\\("${field}"\\)`));
  }

  const lessonUpdate = read("src/app/api/admin/learning/lessons/[lessonId]/route.ts");
  for (const field of ["title", "titleBn", "summary", "summaryBn", "content", "contentBn"]) {
    assert.match(lessonUpdate, new RegExp(`form\\.has\\("${field}"\\)`));
  }

  const categoryUpdate = read("src/app/api/admin/learning/categories/[categoryId]/route.ts");
  for (const field of ["name", "nameBn", "description", "descriptionBn"]) {
    assert.match(categoryUpdate, new RegExp(`form\\.has\\("${field}"\\)`));
  }

  const instructorUpdate = read("src/app/api/admin/learning/instructors/[instructorId]/route.ts");
  for (const field of ["name", "nameBn", "title", "titleBn", "bio", "bioBn", "expertise", "expertiseBn"]) {
    assert.match(instructorUpdate, new RegExp(`form\\.has\\("${field}"\\)`));
  }
});

test("learning create routes accept Bangla-only submissions with fallback slugs", () => {
  assert.match(read("src/app/api/admin/learning/courses/route.ts"), /slugifyWithFallback/);
  assert.match(read("src/app/api/admin/learning/lessons/route.ts"), /slugifyWithFallback/);
  assert.match(read("src/app/api/admin/learning/categories/route.ts"), /slugifyWithFallback/);
  assert.match(read("src/app/api/admin/learning/instructors/route.ts"), /slugifyWithFallback/);
  assert.match(read("src/app/api/admin/learning/modules/route.ts"), /titleEn \?\? titleBn/);
});

test("course admin UI pages strictly separate English and Bangla with zero mixed labels or slash suffixes", () => {
  const pages = [
    "src/components/learning/admin-course-list.tsx",
    "src/app/admin/learning/page.tsx",
    "src/app/admin/learning/courses/[courseId]/page.tsx",
    "src/app/admin/learning/courses/create/page.tsx",
    "src/app/admin/learning/courses/content/page.tsx",
    "src/app/admin/learning/courses/lessons/page.tsx",
    "src/app/admin/learning/courses/categories/page.tsx",
    "src/app/admin/learning/courses/instructors/page.tsx",
  ];

  for (const path of pages) {
    const src = read(path);
    assert.match(src, /getLocale\(/, `${path} must read active locale via getLocale()`);
    assert.doesNotMatch(src, /নাম \(English\)/, `${path} must not mix Bangla label with English`);
    assert.doesNotMatch(src, /` \/ \$\{[^}]*Bn\}`/, `${path} must not concatenate ' / Bangla' suffixes`);
    assert.doesNotMatch(src, /titleBn \? ` \/ /, `${path} must not concatenate ' / titleBn'`);
  }
});

test("content studio uses a 2-part split layout and preserves active selection on module/lesson creation", () => {
  const contentPage = read("src/app/admin/learning/courses/content/page.tsx");
  assert.match(contentPage, /lg:grid-cols-12/);
  assert.match(contentPage, /lg:col-span-4/);
  assert.match(contentPage, /lg:col-span-8/);
  assert.match(contentPage, /Add module/);
  assert.match(contentPage, /panel: "add-module"/);
  assert.match(contentPage, /panel: "add-video"/);
  assert.match(contentPage, /panel: "edit-module"/);
  assert.match(contentPage, /LessonVideoSourceField/);

  const modulesCreate = read("src/app/api/admin/learning/modules/route.ts");
  assert.match(modulesCreate, /nextUrl\.searchParams\.set\("moduleId", created\.id\)/);
  assert.match(modulesCreate, /nextUrl\.searchParams\.set\("panel", "add-video"\)/);

  const lessonsCreate = read("src/app/api/admin/learning/lessons/route.ts");
  assert.match(lessonsCreate, /nextUrl\.searchParams\.set\("lessonId", lesson\.id\)/);
  assert.match(lessonsCreate, /nextUrl\.searchParams\.set\("panel", "lesson"\)/);
});
