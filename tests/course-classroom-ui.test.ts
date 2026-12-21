import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (filePath: string) => fs.readFileSync(filePath, "utf8");

test("CourseClassroomShell provides theater layout, sequential modules, tabs, Up Next card, and mobile drawer", () => {
  const shell = read("src/components/learning/course-classroom-shell.tsx");
  assert.match(shell, /"use client"/);
  assert.match(shell, /sticky top-0 z-30/);
  assert.match(shell, /labels\.hideCurriculum/);
  assert.match(shell, /labels\.showCurriculum/);
  assert.match(shell, /role="tablist"/);
  assert.match(shell, /labels\.overview/);
  assert.match(shell, /labels\.resources/);
  assert.match(shell, /labels\.assessments/);
  assert.match(shell, /labels\.upNext/);
  assert.match(shell, /labels\.continueNext/);
  assert.match(shell, /labels\.aboutCourse/);
  assert.match(shell, /mod\.sequenceNumber/);
  assert.match(shell, /role="dialog"/);
  assert.match(shell, /action="\/api\/learning\/progress"/);
  assert.match(shell, /name="enrollmentId"/);
  assert.match(shell, /name="lessonId"/);
  assert.match(shell, /name="completed"/);
  assert.match(shell, /name="returnTo"/);
  assert.match(shell, /bg-black/);
  assert.doesNotMatch(shell, /max-w-\[1140px\]/);
});

test("LearnPage wires CourseClassroomShell while preserving payment gate, YouTube privacy embed, and resources", () => {
  const page = read("src/app/courses/[slug]/learn/[lessonId]/page.tsx");
  assert.match(page, /CourseClassroomShell/);
  assert.match(page, /rounded-none border-0 shadow-none/);
  assert.match(page, /searchParams/);
  assert.match(page, /category:\s*\{\s*select:/);
  assert.match(page, /instructor:\s*\{/);
  assert.match(page, /sequenceNumber:\s*moduleIdx \+ 1/);
  assert.match(page, /getCourseEnrollmentPaymentAccess/);
  assert.match(page, /access\.allowed/);
  assert.match(page, /youtubeVideoId/);
  assert.match(page, /https:\/\/www\.youtube-nocookie\.com\/embed\//);
  assert.match(page, /Open original video on YouTube/);
  assert.match(page, /lesson\.resources\.map/);
  assert.match(page, /resource\.fileType/);
});

test("CourseVideoPlayer accepts an optional className override without weakening YouTube masking", () => {
  const player = read("src/components/learning/course-video-player.tsx");
  assert.match(player, /className\?:\s*string/);
  assert.match(player, /controls:\s*0/);
  assert.match(player, /rel:\s*0/);
  assert.match(player, /pointer-events-none/);
  assert.match(player, /scale-\[1\.08\]/);
});
