import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  MAX_FREE_COURSE_AUTO_PREVIEWS,
  resolveCoursePreviewLessonIds,
} from "../src/lib/learning/preview";

function read(path: string): string {
  return fs.readFileSync(path, "utf8");
}

test("resolveCoursePreviewLessonIds enforces strict preview access for paid and free courses (100-video scale)", () => {
  assert.equal(MAX_FREE_COURSE_AUTO_PREVIEWS, 2);

  // Paid course with 0 explicit previews exposes 0 lessons
  const paidNone = Array.from({ length: 100 }, (_, i) => ({
    id: `lesson-${i + 1}`,
    isPublished: true,
    isPreview: false,
    videoUrl: `https://youtu.be/vid${i + 1}`,
  }));
  assert.equal(
    resolveCoursePreviewLessonIds({ coursePrice: 1400, lessons: paidNone }).size,
    0,
  );

  // Paid course with admin selecting #12, #45, #88 (and #99 unpublished) exposes ONLY #12, #45, #88
  const paidSelected = paidNone.map((item, idx) => ({
    ...item,
    isPreview: idx === 11 || idx === 44 || idx === 87 || idx === 98,
    isPublished: idx !== 98,
  }));
  const paidResult = resolveCoursePreviewLessonIds({ coursePrice: 1400, lessons: paidSelected });
  assert.deepEqual([...paidResult], ["lesson-12", "lesson-45", "lesson-88"]);

  // Free course with 0 explicit previews automatically exposes first 2 published VIDEO lessons
  const freeMixed = [
    { id: "article-1", isPublished: true, isPreview: false, videoUrl: null },
    { id: "video-1", isPublished: true, isPreview: false, videoUrl: "https://youtu.be/aaa" },
    { id: "video-hidden", isPublished: false, isPreview: false, videoUrl: "https://youtu.be/bbb" },
    { id: "video-2", isPublished: true, isPreview: false, videoUrl: "https://youtu.be/ccc" },
    { id: "video-3", isPublished: true, isPreview: false, videoUrl: "https://youtu.be/ddd" },
  ];
  assert.deepEqual(
    [...resolveCoursePreviewLessonIds({ coursePrice: 0, lessons: freeMixed })],
    ["video-1", "video-2"],
  );

  // Free course with no videos falls back to first 2 published lessons
  const freeArticles = [
    { id: "a-1", isPublished: true, isPreview: false, videoUrl: null },
    { id: "a-2", isPublished: true, isPreview: false, videoUrl: null },
    { id: "a-3", isPublished: true, isPreview: false, videoUrl: null },
  ];
  assert.deepEqual(
    [...resolveCoursePreviewLessonIds({ coursePrice: 0, lessons: freeArticles })],
    ["a-1", "a-2"],
  );

  // Free course where admin explicitly selects lesson #3 respects admin's choice
  const freeExplicit = freeMixed.map((item) => ({
    ...item,
    isPreview: item.id === "video-3",
  }));
  assert.deepEqual(
    [...resolveCoursePreviewLessonIds({ coursePrice: 0, lessons: freeExplicit })],
    ["video-3"],
  );
});

test("video streaming route, admin toggle API, course detail page, and dashboard cards wire preview posters cleanly", () => {
  const videoApi = read("src/app/api/learning/videos/[lessonId]/route.ts");
  assert.match(videoApi, /resolveCoursePreviewLessonIds/);
  assert.match(videoApi, /lesson\.module\.course\.status === "PUBLISHED"/);

  const lessonUpdateApi = read("src/app/api/admin/learning/lessons/[lessonId]/route.ts");
  assert.match(lessonUpdateApi, /intent === "toggle-preview"/);
  assert.match(lessonUpdateApi, /assertSameOrigin/);
  assert.match(lessonUpdateApi, /learning\.courses\.lesson\.manage/);

  const courseDetail = read("src/app/courses/[slug]/page.tsx");
  assert.match(courseDetail, /CourseDetailInteractive/);
  assert.match(courseDetail, /resolveCoursePreviewLessonIds/);
  assert.match(courseDetail, /course\.thumbnailUrl/);

  const previewComponent = read("src/components/learning/course-detail-preview.tsx");
  assert.match(previewComponent, /CourseVideoPlayer/);
  assert.match(previewComponent, /Free preview playlist/);
  assert.match(previewComponent, /Watch preview/);

  const contentStudio = read("src/app/admin/learning/courses/content/page.tsx");
  assert.match(contentStudio, /toggle-preview/);
  assert.match(contentStudio, /Set as free preview/);
  assert.match(contentStudio, /Free preview active/);

  const studentList = read("src/components/learning/student-course-list.tsx");
  assert.match(studentList, /item\.course\.thumbnailUrl/);
  assert.match(studentList, /\/courses\/\$\{item\.course\.slug\}/);
});

test("course detail always shows Buy course / Enroll now and redirects guests through login to dedicated enroll page", () => {
  const courseDetail = read("src/app/courses/[slug]/page.tsx");
  assert.doesNotMatch(courseDetail, /learning\.signInBuy/);
  assert.doesNotMatch(courseDetail, /learning\.signInEnroll/);
  assert.match(courseDetail, /learning\.buyCourse/);
  assert.match(courseDetail, /learning\.enrollNow/);
  assert.match(courseDetail, /\/courses\/\$\{course\.slug\}\/enroll/);

  const enrollPage = read("src/app/courses/[slug]/enroll/page.tsx");
  assert.match(enrollPage, /requireAuthenticatedSession\(`\/courses\/\$\{slug\}\/enroll`\)/);
  assert.match(enrollPage, /GatewayPayModal/);
  assert.match(enrollPage, /Confirm & pay/);
  assert.match(enrollPage, /Confirm free enrollment/);
  assert.match(enrollPage, /Start learning/);

  const initiateRoute = read("src/app/api/payments/gateway/initiate/route.ts");
  assert.match(initiateRoute, /courses\\\/\[a-zA-Z0-9_-\]\+\\\/enroll/);
});
