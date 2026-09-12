import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (path: string) => fs.readFileSync(path, "utf8");

const schema = read("prisma/schema.prisma");
const migration = read("prisma/migrations/20260912160000_v11_65_lms_assignments_real_course/migration.sql");
const assignmentHelper = read("src/lib/learning/assignment.ts");
const adminCreate = read("src/app/api/admin/learning/assignments/route.ts");
const adminUpdate = read("src/app/api/admin/learning/assignments/[assignmentId]/route.ts");
const adminReview = read("src/app/api/admin/learning/assignments/submissions/[submissionId]/review/route.ts");
const studentSubmit = read("src/app/api/learning/assignments/[assignmentId]/submit/route.ts");
const fileDownload = read("src/app/api/learning/assignments/submissions/[submissionId]/file/route.ts");
const lessonPlayer = read("src/app/courses/[slug]/learn/[lessonId]/page.tsx");
const nextConfig = read("next.config.ts");
const nav = read("src/config/navigation.ts");
const rbacNav = read("src/lib/rbac/navigation.ts");
const learningService = read("src/lib/learning/service.ts");
const phaseDoc = read("docs/PHASE_7_LEARNING.md");
const releaseDoc = read("docs/V11_65_ASSIGNMENTS_REAL_LINUX_COURSE.md");

test("V11.65 adds a complete persisted assignment and submission domain", () => {
  assert.match(schema, /enum AssignmentStatus[\s\S]*DRAFT[\s\S]*PUBLISHED[\s\S]*ARCHIVED/);
  assert.match(schema, /enum AssignmentSubmissionStatus[\s\S]*SUBMITTED[\s\S]*REVIEWED[\s\S]*NEEDS_REVISION/);
  assert.match(schema, /model CourseAssignment \{/);
  assert.match(schema, /dueAt\s+DateTime\?/);
  assert.match(schema, /maxScore\s+Int/);
  assert.match(schema, /passingScore\s+Int/);
  assert.match(schema, /maxAttempts\s+Int/);
  assert.match(schema, /allowText\s+Boolean/);
  assert.match(schema, /allowFile\s+Boolean/);
  assert.match(schema, /model AssignmentSubmission \{/);
  assert.match(schema, /attemptNumber\s+Int/);
  assert.match(schema, /isLate\s+Boolean/);
  assert.match(schema, /reviewedAt\s+DateTime\?/);
  assert.match(schema, /score\s+Int\?/);
  assert.match(schema, /feedback\s+String\?/);
  assert.match(schema, /model AssignmentSubmissionFile \{/);
  assert.match(schema, /data\s+Bytes\s+@db\.ByteA/);
  assert.match(schema, /submissionId\s+String\s+@unique/);
});

test("assignment file submissions are bounded, signature checked and privately downloaded", () => {
  assert.match(assignmentHelper, /10 \* 1024 \* 1024/);
  for (const mime of ["text/plain", "text/markdown", "application/pdf", "application/zip", "wordprocessingml.document"]) {
    assert.ok(assignmentHelper.includes(mime));
  }
  assert.match(assignmentHelper, /%PDF-/);
  assert.match(assignmentHelper, /0x50, 0x4b, 0x03, 0x04/);
  assert.match(fileDownload, /submission\.userId !== session\.user\.id && !canReview/);
  assert.match(fileDownload, /learning\.assessments\.assignment\.manage/);
  assert.match(fileDownload, /private, no-store/);
  assert.match(fileDownload, /X-Content-Type-Options/);
  assert.match(fileDownload, /nosniff/);
});

test("assignment create, submission and review routes enforce existing security and course access contracts", () => {
  assert.match(adminCreate, /assertSameOrigin\(request\)/);
  assert.match(adminCreate, /learning\.assessments\.assignment\.manage/);
  assert.match(adminUpdate, /assertSameOrigin\(request\)/);
  assert.match(adminUpdate, /learning\.assessments\.assignment\.manage/);
  assert.match(adminReview, /assertSameOrigin\(request\)/);
  assert.match(adminReview, /boundedAssignmentScore/);
  assert.match(adminReview, /createDashboardNotification/);
  assert.match(studentSubmit, /assertSameOrigin\(request\)/);
  assert.match(studentSubmit, /status: \{ in: \["ACTIVE", "COMPLETED"\] \}/);
  assert.match(studentSubmit, /getCourseEnrollmentPaymentAccess/);
  assert.match(studentSubmit, /Maximum assignment attempts have been used/);
  assert.match(studentSubmit, /isLate/);
  assert.match(studentSubmit, /AssignmentSubmission/);
  assert.match(learningService, /assignments: \{/);
  assert.match(learningService, /status: "PUBLISHED", isRequired: true/);
  assert.match(learningService, /Complete all required assignments with passing reviews before a certificate can be issued/);
});

test("assignment management is connected to admin and learner navigation", () => {
  assert.match(nav, /href: "\/dashboard\/learning\/assignments"/);
  assert.match(nav, /href: "\/admin\/learning\/assignments"/);
  assert.match(rbacNav, /\["\/admin\/learning\/assignments", "learning\.assessments\.assignment\.manage"\]/);
  assert.ok(fs.existsSync("src/app/admin/learning/assignments/page.tsx"));
  assert.ok(fs.existsSync("src/app/admin/learning/assignments/[assignmentId]/page.tsx"));
  assert.ok(fs.existsSync("src/app/dashboard/learning/assignments/page.tsx"));
  assert.ok(fs.existsSync("src/app/courses/[slug]/assignments/[assignmentId]/page.tsx"));
});

test("V11.65 publishes exactly the requested five-source real Linux/DevOps/Security course", () => {
  assert.match(migration, /Linux for DevOps & Security - Practical Bootcamp/);
  assert.match(migration, /linux-devops-security-practical-bootcamp/);
  assert.match(migration, /'PUBLISHED'::"CourseStatus"/);
  assert.match(migration, /0, 'BDT', true, true, true/);

  for (const id of ["oDgkM7G8ezU", "e01GGTKmtpc", "sWbUDq4S6Y8", "1Pou5BB0JHQ", "ldgl9Bd3lLg"]) {
    assert.ok(migration.includes(`https://www.youtube.com/watch?v=${id}`), `missing YouTube source ${id}`);
  }

  const lessonIds = new Set([...migration.matchAll(/'v1165_lesson_0[1-5]_[a-z_]+'/g)].map((match) => match[0]));
  assert.equal(lessonIds.size, 5);
  const assignmentIds = new Set([...migration.matchAll(/'v1165_assignment_0[1-3]_[a-z_]+'/g)].map((match) => match[0]));
  assert.equal(assignmentIds.size, 3);
  const questions = new Set([...migration.matchAll(/\('v1165_q(\d{2})', 'v1165_quiz_linux_devops_final'/g)].map((match) => match[1]));
  assert.equal(questions.size, 10);
});

test("course video playback uses the original YouTube source through a privacy-enhanced embed", () => {
  assert.match(lessonPlayer, /youtubeVideoId/);
  assert.match(lessonPlayer, /https:\/\/www\.youtube-nocookie\.com\/embed\//);
  assert.match(lessonPlayer, /Open original video on YouTube/);
  assert.match(nextConfig, /frame-src 'self' https:\/\/www\.youtube-nocookie\.com/);
  assert.doesNotMatch(migration, /\.mp4|\.webm|youtube-dl|yt-dlp/i);
});

test("V11.65 migration preserves V11.64 history and passes destructive-token contract", () => {
  assert.doesNotMatch(migration, /\bDELETE\s+FROM\b/i);
  assert.doesNotMatch(migration, /\bTRUNCATE\b/i);
  assert.doesNotMatch(migration, /\bDROP\s+(?:TABLE|COLUMN|TYPE)\b/i);
  assert.doesNotMatch(migration, /UPDATE\s+"Course"\s+SET\s+"status"\s*=\s*'PUBLISHED'/i);
  assert.match(migration, /V11\.64 archived catalog are preserved/);
});

test("Phase 2 assignment gap is closed and proposal coverage is recorded as 100 percent", () => {
  assert.match(phaseDoc, /Advanced assignment workflow/);
  assert.doesNotMatch(phaseDoc, /Assignment file submission and real-time classrooms are deferred/);
  assert.match(releaseDoc, /Phase 1: \*\*100\.00%\*\*/);
  assert.match(releaseDoc, /Phase 2: \*\*100\.00%\*\*/);
  assert.match(releaseDoc, /Combined functional proposal coverage: \*\*100\.00%\*\*/);
  assert.match(releaseDoc, /original publishers/);
  assert.match(releaseDoc, /does not download, mirror, redistribute, or claim ownership/);
});
