-- V11.65 Advanced LMS Assignment System + curated real Linux/DevOps/Security course.
-- Additive schema only. Existing learning history and the V11.64 archived catalog are preserved.

CREATE TYPE "AssignmentStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "AssignmentSubmissionStatus" AS ENUM ('SUBMITTED', 'REVIEWED', 'NEEDS_REVISION');

CREATE TABLE "CourseAssignment" (
  "id" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "moduleId" TEXT,
  "lessonId" TEXT,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "status" "AssignmentStatus" NOT NULL DEFAULT 'DRAFT',
  "dueAt" TIMESTAMP(3),
  "maxScore" INTEGER NOT NULL DEFAULT 100,
  "passingScore" INTEGER NOT NULL DEFAULT 60,
  "maxAttempts" INTEGER NOT NULL DEFAULT 3,
  "allowText" BOOLEAN NOT NULL DEFAULT true,
  "allowFile" BOOLEAN NOT NULL DEFAULT true,
  "isRequired" BOOLEAN NOT NULL DEFAULT true,
  "position" INTEGER NOT NULL DEFAULT 0,
  "createdById" TEXT,
  "updatedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CourseAssignment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AssignmentSubmission" (
  "id" TEXT NOT NULL,
  "assignmentId" TEXT NOT NULL,
  "enrollmentId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "attemptNumber" INTEGER NOT NULL,
  "status" "AssignmentSubmissionStatus" NOT NULL DEFAULT 'SUBMITTED',
  "textContent" TEXT,
  "isLate" BOOLEAN NOT NULL DEFAULT false,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" TIMESTAMP(3),
  "score" INTEGER,
  "feedback" TEXT,
  "reviewedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AssignmentSubmission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AssignmentSubmissionFile" (
  "id" TEXT NOT NULL,
  "submissionId" TEXT NOT NULL,
  "data" BYTEA NOT NULL,
  "mimeType" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "fileSize" INTEGER NOT NULL,
  "sha256" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AssignmentSubmissionFile_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CourseAssignment_courseId_status_position_idx" ON "CourseAssignment"("courseId", "status", "position");
CREATE INDEX "CourseAssignment_moduleId_position_idx" ON "CourseAssignment"("moduleId", "position");
CREATE INDEX "CourseAssignment_lessonId_position_idx" ON "CourseAssignment"("lessonId", "position");
CREATE INDEX "CourseAssignment_dueAt_status_idx" ON "CourseAssignment"("dueAt", "status");
CREATE UNIQUE INDEX "AssignmentSubmission_assignmentId_enrollmentId_attemptNumber_key" ON "AssignmentSubmission"("assignmentId", "enrollmentId", "attemptNumber");
CREATE INDEX "AssignmentSubmission_assignmentId_status_submittedAt_idx" ON "AssignmentSubmission"("assignmentId", "status", "submittedAt");
CREATE INDEX "AssignmentSubmission_enrollmentId_submittedAt_idx" ON "AssignmentSubmission"("enrollmentId", "submittedAt");
CREATE INDEX "AssignmentSubmission_userId_submittedAt_idx" ON "AssignmentSubmission"("userId", "submittedAt");
CREATE UNIQUE INDEX "AssignmentSubmissionFile_submissionId_key" ON "AssignmentSubmissionFile"("submissionId");
CREATE INDEX "AssignmentSubmissionFile_sha256_idx" ON "AssignmentSubmissionFile"("sha256");

ALTER TABLE "CourseAssignment" ADD CONSTRAINT "CourseAssignment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CourseAssignment" ADD CONSTRAINT "CourseAssignment_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "CourseModule"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CourseAssignment" ADD CONSTRAINT "CourseAssignment_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "CourseLesson"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CourseAssignment" ADD CONSTRAINT "CourseAssignment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CourseAssignment" ADD CONSTRAINT "CourseAssignment_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AssignmentSubmission" ADD CONSTRAINT "AssignmentSubmission_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "CourseAssignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AssignmentSubmission" ADD CONSTRAINT "AssignmentSubmission_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "CourseEnrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AssignmentSubmission" ADD CONSTRAINT "AssignmentSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AssignmentSubmission" ADD CONSTRAINT "AssignmentSubmission_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AssignmentSubmissionFile" ADD CONSTRAINT "AssignmentSubmissionFile_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "AssignmentSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Technology learning taxonomy for the requested real course.
INSERT INTO "CourseCategory" ("id", "name", "nameBn", "slug", "description", "descriptionBn", "displayOrder", "isActive", "createdAt", "updatedAt")
VALUES (
  'v1165_cat_linux_devops',
  'Linux, DevOps & Security',
  'Linux, DevOps ও Security',
  'linux-devops-security',
  'Practical Linux, DevOps operations and security foundations.',
  'Linux, DevOps operations এবং security foundation নিয়ে ব্যবহারিক শেখার বিভাগ।',
  5,
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "InstructorProfile" ("id", "name", "nameBn", "slug", "title", "titleBn", "bio", "bioBn", "expertise", "expertiseBn", "isActive", "createdAt", "updatedAt")
VALUES (
  'v1165_instructor_tech_academy',
  'Holy Life Tech Academy',
  'Holy Life Tech Academy',
  'holy-life-tech-academy',
  'Curated technology learning team',
  'Curated technology learning team',
  'Holy Life curates the learning path and assignments. External YouTube videos remain owned and hosted by their original publishers.',
  'Holy Life learning path ও assignment curate করে। External YouTube video-গুলোর ownership ও hosting original publisher-এর কাছেই থাকে।',
  ARRAY['Linux','DevOps','Cloud Operations','Security Foundations']::TEXT[],
  ARRAY['Linux','DevOps','Cloud Operations','Security Foundations']::TEXT[],
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "Course" (
  "id", "categoryId", "instructorId", "title", "titleBn", "slug", "shortDescription", "shortDescriptionBn",
  "description", "descriptionBn", "learningOutcomes", "learningOutcomesBn", "requirements", "requirementsBn",
  "level", "status", "language", "thumbnailUrl", "trailerUrl", "price", "currency", "isFeatured",
  "allowSelfEnrollment", "certificateEnabled", "estimatedMinutes", "displayOrder", "publishedAt", "createdAt", "updatedAt"
)
SELECT
  'v1165_course_linux_devops_security', c.id, i.id,
  'Linux for DevOps & Security - Practical Bootcamp',
  'Linux for DevOps & Security - প্র্যাকটিক্যাল বুটক্যাম্প',
  'linux-devops-security-practical-bootcamp',
  'A free, practical Linux learning path for DevOps and security foundations using five real YouTube training sessions plus quizzes and hands-on assignments.',
  'পাঁচটি real YouTube training session, quiz এবং hands-on assignment দিয়ে Linux, DevOps ও security foundation শেখার free practical course।',
  'This curated course uses the five YouTube videos supplied for the Holy Life learning platform. Videos are linked from their original YouTube locations; Holy Life does not re-upload or claim ownership of third-party video content. Learners move from Linux foundations to DevOps operations and finish with a security-awareness warm-up, practical assignments, a quiz and certificate-ready course progress.',
  'এই curated course-এ দেওয়া পাঁচটি YouTube video তাদের original YouTube location থেকেই ব্যবহার করা হয়েছে। Holy Life third-party video re-upload করে না বা ownership claim করে না। Linux foundation থেকে DevOps operations এবং শেষে security-awareness warm-up, assignment ও quiz দিয়ে practical learning path তৈরি করা হয়েছে।',
  ARRAY[
    'Use Linux confidently from the command line',
    'Understand filesystems, users, groups and permissions',
    'Apply Linux networking and troubleshooting commands in DevOps work',
    'Use grep, find, sed and awk in operational workflows',
    'Understand storage and LVM concepts used on servers',
    'Produce practical Linux evidence and a secure operations runbook',
    'Recognize the authorization and ethics boundary of security testing'
  ]::TEXT[],
  ARRAY[
    'Linux command line আত্মবিশ্বাসের সাথে ব্যবহার করা',
    'Filesystem, user, group এবং permission বোঝা',
    'DevOps কাজে Linux networking ও troubleshooting command ব্যবহার করা',
    'grep, find, sed এবং awk operational workflow-এ ব্যবহার করা',
    'Server storage ও LVM concept বোঝা',
    'Practical Linux evidence এবং secure operations runbook তৈরি করা',
    'Security testing-এর authorization ও ethics boundary বোঝা'
  ]::TEXT[],
  ARRAY[
    'A laptop or desktop with internet access',
    'Ubuntu, WSL, a Linux VM, or another safe practice environment',
    'Basic computer familiarity; no previous Linux expertise required',
    'Use only systems you own or are explicitly authorized to administer/test'
  ]::TEXT[],
  ARRAY[
    'Internet access সহ laptop বা desktop',
    'Ubuntu, WSL, Linux VM অথবা অন্য safe practice environment',
    'Basic computer familiarity; আগে Linux expert হওয়া প্রয়োজন নেই',
    'শুধু নিজের বা explicit permission থাকা system-এ practice করতে হবে'
  ]::TEXT[],
  'ALL_LEVELS'::"CourseLevel", 'PUBLISHED'::"CourseStatus", 'English + Bangla',
  'https://img.youtube.com/vi/e01GGTKmtpc/maxresdefault.jpg',
  'https://www.youtube.com/watch?v=e01GGTKmtpc',
  0, 'BDT', true, true, true, 1328, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "CourseCategory" c, "InstructorProfile" i
WHERE c.slug = 'linux-devops-security' AND i.slug = 'holy-life-tech-academy'
ON CONFLICT ("slug") DO NOTHING;

-- Five source-video modules/lessons. Duration is only populated where reliable metadata was available from source titles/descriptions.
INSERT INTO "CourseModule" ("id", "courseId", "title", "titleBn", "description", "descriptionBn", "position", "isPublished", "createdAt", "updatedAt") VALUES
('v1165_mod_01_linux_foundation', 'v1165_course_linux_devops_security', '1. Linux Foundation Deep Dive', '১. Linux Foundation Deep Dive', 'Start with a long-form beginner Linux foundation.', 'Long-form beginner Linux foundation দিয়ে শুরু করুন।', 10, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('v1165_mod_02_devops_oneshot', 'v1165_course_linux_devops_security', '2. Linux for DevOps Operations', '২. Linux for DevOps Operations', 'Move from fundamentals into DevOps-oriented Linux administration.', 'Fundamental থেকে DevOps-oriented Linux administration-এ যান।', 20, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('v1165_mod_03_linux_core', 'v1165_course_linux_devops_security', '3. Linux Core Reinforcement', '৩. Linux Core Reinforcement', 'Reinforce Linux concepts with a second full beginner course.', 'আরেকটি full beginner course দিয়ে Linux concept reinforce করুন।', 30, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('v1165_mod_04_devops_practice', 'v1165_course_linux_devops_security', '4. Complete Linux for DevOps Practice', '৪. Complete Linux for DevOps Practice', 'Use a dedicated Linux-for-DevOps course as operational revision and practice.', 'Dedicated Linux-for-DevOps course দিয়ে operational revision ও practice করুন।', 40, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('v1165_mod_05_security_warmup', 'v1165_course_linux_devops_security', '5. Security Mindset Warm-up', '৫. Security Mindset Warm-up', 'Finish with a Bangla ethical-hacking warm-up focused on authorized learning.', 'Authorized learning boundary মেনে Bangla ethical-hacking warm-up দিয়ে শেষ করুন।', 50, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "CourseLesson" (
  "id", "moduleId", "title", "titleBn", "slug", "type", "summary", "summaryBn", "content", "contentBn", "videoUrl", "durationMinutes", "position", "isPreview", "isPublished", "createdAt", "updatedAt"
) VALUES
(
  'v1165_lesson_01_edureka', 'v1165_mod_01_linux_foundation',
  'Linux Full Course - 10 Hours [2026] | Linux Tutorial For Beginners',
  'Linux Full Course - 10 Hours [2026] | Linux Tutorial For Beginners',
  'linux-full-course-edureka-2026', 'VIDEO'::"LessonType",
  'External source: Edureka. Use this long-form beginner Linux course as the broad foundation for the bootcamp.',
  'External source: Edureka. Bootcamp-এর broad Linux foundation হিসেবে এই long-form beginner course ব্যবহার করুন।',
  'Watch from the original YouTube source. Take notes on operating-system fundamentals, Linux concepts, command-line workflows and system administration topics. Do not copy credentials, private keys or production secrets into course submissions.',
  'Original YouTube source থেকে দেখুন। Operating-system fundamental, Linux concept, command-line workflow এবং system administration topic নিয়ে notes নিন। Course submission-এ credential, private key বা production secret দেবেন না।',
  'https://www.youtube.com/watch?v=oDgkM7G8ezU', 600, 10, true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
),
(
  'v1165_lesson_02_shubham', 'v1165_mod_02_devops_oneshot',
  'Linux For DevOps In One Shot | Complete Beginners to Advanced Linux',
  'Linux For DevOps In One Shot | Complete Beginners to Advanced Linux',
  'linux-for-devops-in-one-shot', 'VIDEO'::"LessonType",
  'External source: Shubham Londhe. Covers Linux for DevOps from internet/server basics through commands, users/groups, file management, networking, text-processing commands and LVM.',
  'External source: Shubham Londhe. Internet/server basic থেকে command, user/group, file management, networking, text-processing command এবং LVM পর্যন্ত Linux for DevOps শেখায়।',
  'Focus your notes on Linux setup, basic and advanced commands, user/group administration, file transfer, networking, grep, awk, find, sed and logical volume management. Reproduce examples only in a safe practice environment.',
  'Linux setup, basic/advanced command, user/group administration, file transfer, networking, grep, awk, find, sed এবং logical volume management-এর উপর focus করুন। Example শুধু safe practice environment-এ চালান।',
  'https://www.youtube.com/watch?v=e01GGTKmtpc', 360, 10, false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
),
(
  'v1165_lesson_03_freecodecamp', 'v1165_mod_03_linux_core',
  'Introduction to Linux - Full Course for Beginners',
  'Introduction to Linux - Full Course for Beginners',
  'introduction-to-linux-freecodecamp', 'VIDEO'::"LessonType",
  'External source: freeCodeCamp.org. A full beginner Linux course used here to reinforce core concepts and command-line confidence.',
  'External source: freeCodeCamp.org. Core concept ও command-line confidence reinforce করার জন্য full beginner Linux course।',
  'Use this lesson as reinforcement. Compare commands and concepts with the first two modules and record any differences in terminology or workflow that improve your understanding.',
  'এই lesson reinforcement হিসেবে ব্যবহার করুন। প্রথম দুই module-এর command ও concept-এর সাথে compare করে terminology বা workflow-এর useful difference note করুন।',
  'https://www.youtube.com/watch?v=sWbUDq4S6Y8', 368, 10, false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
),
(
  'v1165_lesson_04_devops_complete', 'v1165_mod_04_devops_practice',
  'Linux Tutorial For Beginners | Complete Linux Course for DevOps',
  'Linux Tutorial For Beginners | Complete Linux Course for DevOps',
  'complete-linux-course-for-devops', 'VIDEO'::"LessonType",
  'External YouTube source supplied for this course. Use it as a dedicated DevOps-oriented Linux revision and practice lesson.',
  'এই course-এর জন্য supplied external YouTube source। DevOps-oriented Linux revision ও practice lesson হিসেবে ব্যবহার করুন।',
  'Build a personal command reference while watching. Group commands by files, users, permissions, processes, packages, networking, logs and troubleshooting.',
  'Video দেখার সময় নিজের command reference তৈরি করুন। File, user, permission, process, package, networking, log এবং troubleshooting অনুযায়ী command group করুন।',
  'https://www.youtube.com/watch?v=ldgl9Bd3lLg', 0, 10, false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
),
(
  'v1165_lesson_05_hackers_warmup', 'v1165_mod_05_security_warmup',
  'Hackers Warmup- 1 | Ethical Hacking Course in Bangla',
  'Hackers Warmup- 1 | Ethical Hacking Course in Bangla',
  'hackers-warmup-ethical-hacking-bangla', 'VIDEO'::"LessonType",
  'External Bangla source: HackersABC. This lesson is included as a security-mindset bridge, not as authorization to test third-party systems.',
  'External Bangla source: HackersABC. Security mindset bridge হিসেবে lessonটি রাখা হয়েছে; third-party system test করার authorization হিসেবে নয়।',
  'Use this warm-up to connect Linux administration with defensive security awareness. Practice only inside your own lab or on systems where you have explicit authorization.',
  'Linux administration-এর সাথে defensive security awareness connect করতে এই warm-up ব্যবহার করুন। শুধু নিজের lab বা explicit authorization থাকা system-এ practice করুন।',
  'https://www.youtube.com/watch?v=1Pou5BB0JHQ', 0, 10, false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
);

INSERT INTO "CourseResource" ("id", "lessonId", "title", "url", "fileType", "position", "isDownloadable", "createdAt") VALUES
('v1165_res_01', 'v1165_lesson_01_edureka', 'Original YouTube source - Edureka', 'https://www.youtube.com/watch?v=oDgkM7G8ezU', 'link', 10, false, CURRENT_TIMESTAMP),
('v1165_res_02', 'v1165_lesson_02_shubham', 'Original YouTube source - Shubham Londhe', 'https://www.youtube.com/watch?v=e01GGTKmtpc', 'link', 10, false, CURRENT_TIMESTAMP),
('v1165_res_03', 'v1165_lesson_03_freecodecamp', 'Original YouTube source - freeCodeCamp.org', 'https://www.youtube.com/watch?v=sWbUDq4S6Y8', 'link', 10, false, CURRENT_TIMESTAMP),
('v1165_res_04', 'v1165_lesson_04_devops_complete', 'Original YouTube source', 'https://www.youtube.com/watch?v=ldgl9Bd3lLg', 'link', 10, false, CURRENT_TIMESTAMP),
('v1165_res_05', 'v1165_lesson_05_hackers_warmup', 'Original YouTube source - HackersABC', 'https://www.youtube.com/watch?v=1Pou5BB0JHQ', 'link', 10, false, CURRENT_TIMESTAMP);

-- Three practical assignments complete the previously deferred Phase 2 LMS assignment workflow.
INSERT INTO "CourseAssignment" (
  "id", "courseId", "moduleId", "lessonId", "title", "description", "status", "maxScore", "passingScore", "maxAttempts", "allowText", "allowFile", "isRequired", "position", "createdAt", "updatedAt"
) VALUES
(
  'v1165_assignment_01_linux_baseline', 'v1165_course_linux_devops_security', 'v1165_mod_01_linux_foundation', 'v1165_lesson_01_edureka',
  'Linux Workspace & Command-Line Evidence',
  E'Goal: prove that you can work safely in a Linux practice environment.\n\n1. Record sanitized output for: uname -a, whoami, pwd, ls -la, df -h and free -h (or the closest equivalent available in your environment).\n2. Explain in your own words what /etc, /var/log, /tmp and your home directory are used for.\n3. Create a small practice directory with two files and show the commands you used.\n4. Submit your explanation as text and optionally attach a TXT, Markdown, PDF or ZIP evidence file.\n\nNever include passwords, private keys, tokens, API secrets or production customer data.',
  'PUBLISHED'::"AssignmentStatus", 100, 60, 3, true, true, true, 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
),
(
  'v1165_assignment_02_devops_ops', 'v1165_course_linux_devops_security', 'v1165_mod_02_devops_oneshot', 'v1165_lesson_02_shubham',
  'Users, Permissions, Networking & Text Processing Lab',
  E'Complete this in a disposable VM/WSL/lab environment.\n\n1. Demonstrate a non-root user and group workflow.\n2. Explain numeric and symbolic file permissions and show one chmod example on a practice file.\n3. Capture sanitized networking evidence using commands such as ip addr, ss and curl.\n4. Use grep and find on local practice files; include one sed or awk example.\n5. Explain what LVM is and when a DevOps engineer might use it.\n6. Submit a short operations note plus optional evidence file.\n\nDo not expose public IP credentials, SSH private keys, tokens or production configuration.',
  'PUBLISHED'::"AssignmentStatus", 100, 65, 3, true, true, true, 20, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
),
(
  'v1165_assignment_03_capstone', 'v1165_course_linux_devops_security', 'v1165_mod_05_security_warmup', 'v1165_lesson_05_hackers_warmup',
  'Capstone: Secure Linux DevOps Operations Runbook',
  E'Create a practical runbook for a small Linux server you are authorized to administer.\n\nInclude: system identity, non-root administration approach, file/permission strategy, package-update approach, process/service checks, listening-port checks, application/log locations, disk/storage checks, backup verification, basic incident triage and a least-privilege security checklist.\n\nAdd a final section called Authorization Boundary that explains why security testing must only be performed on systems you own or have explicit permission to test.\n\nSubmit the runbook as text and/or an allowed file. Do not include real secrets or sensitive production data.',
  'PUBLISHED'::"AssignmentStatus", 100, 70, 3, true, true, true, 30, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
);

-- Final knowledge check.
INSERT INTO "Quiz" ("id", "courseId", "moduleId", "title", "description", "status", "passingScore", "maxAttempts", "position", "createdAt", "updatedAt")
VALUES (
  'v1165_quiz_linux_devops_final', 'v1165_course_linux_devops_security', 'v1165_mod_04_devops_practice',
  'Linux for DevOps Final Knowledge Check',
  'A practical fundamentals quiz covering Linux administration, DevOps operations and authorized security mindset.',
  'PUBLISHED'::"QuizStatus", 70, 3, 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
);

INSERT INTO "QuizQuestion" ("id", "quizId", "prompt", "explanation", "points", "position", "createdAt", "updatedAt") VALUES
('v1165_q01', 'v1165_quiz_linux_devops_final', 'Which directory commonly contains system-wide configuration files on Linux?', '/etc is the conventional location for host-wide configuration.', 1, 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('v1165_q02', 'v1165_quiz_linux_devops_final', 'Which command is primarily used to change file permission bits?', 'chmod changes file mode/permission bits.', 1, 20, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('v1165_q03', 'v1165_quiz_linux_devops_final', 'Which command is best suited to search text for matching patterns?', 'grep searches input for matching text patterns.', 1, 30, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('v1165_q04', 'v1165_quiz_linux_devops_final', 'Which command is commonly used to locate files by name or other filesystem attributes?', 'find traverses filesystem paths using selection expressions.', 1, 40, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('v1165_q05', 'v1165_quiz_linux_devops_final', 'What is the main purpose of LVM?', 'LVM provides flexible logical storage management over physical storage.', 1, 50, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('v1165_q06', 'v1165_quiz_linux_devops_final', 'Which directory is a common first place to inspect application or service logs?', '/var/log commonly contains system and service logs.', 1, 60, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('v1165_q07', 'v1165_quiz_linux_devops_final', 'What does least privilege mean in server administration?', 'Users and services receive only the permissions required to perform their work.', 1, 70, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('v1165_q08', 'v1165_quiz_linux_devops_final', 'Why should a DevOps engineer use a non-production lab for command practice?', 'A lab limits risk and avoids accidental changes to real systems or customer data.', 1, 80, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('v1165_q09', 'v1165_quiz_linux_devops_final', 'What should never be included in a course assignment submission?', 'Passwords, private keys, tokens and production secrets must not be submitted.', 1, 90, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('v1165_q10', 'v1165_quiz_linux_devops_final', 'When is security testing appropriate?', 'Only when you own the target or have explicit authorization to test it.', 1, 100, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "QuizOption" ("id", "questionId", "label", "isCorrect", "position") VALUES
('v1165_q01_a','v1165_q01','/etc',true,10),('v1165_q01_b','v1165_q01','/tmp',false,20),('v1165_q01_c','v1165_q01','/home only',false,30),('v1165_q01_d','v1165_q01','/proc/config',false,40),
('v1165_q02_a','v1165_q02','chmod',true,10),('v1165_q02_b','v1165_q02','grep',false,20),('v1165_q02_c','v1165_q02','ping',false,30),('v1165_q02_d','v1165_q02','pwd',false,40),
('v1165_q03_a','v1165_q03','grep',true,10),('v1165_q03_b','v1165_q03','mkdir',false,20),('v1165_q03_c','v1165_q03','df',false,30),('v1165_q03_d','v1165_q03','whoami',false,40),
('v1165_q04_a','v1165_q04','find',true,10),('v1165_q04_b','v1165_q04','echo',false,20),('v1165_q04_c','v1165_q04','free',false,30),('v1165_q04_d','v1165_q04','date',false,40),
('v1165_q05_a','v1165_q05','Flexible logical storage management',true,10),('v1165_q05_b','v1165_q05','DNS resolution',false,20),('v1165_q05_c','v1165_q05','Password hashing',false,30),('v1165_q05_d','v1165_q05','HTTP routing',false,40),
('v1165_q06_a','v1165_q06','/var/log',true,10),('v1165_q06_b','v1165_q06','/boot/images',false,20),('v1165_q06_c','v1165_q06','/home/logs-only',false,30),('v1165_q06_d','v1165_q06','/dev/null/archive',false,40),
('v1165_q07_a','v1165_q07','Grant only permissions required for the task',true,10),('v1165_q07_b','v1165_q07','Give every user root access',false,20),('v1165_q07_c','v1165_q07','Disable authentication',false,30),('v1165_q07_d','v1165_q07','Share one admin password',false,40),
('v1165_q08_a','v1165_q08','It limits risk to real systems and data',true,10),('v1165_q08_b','v1165_q08','It guarantees every command succeeds',false,20),('v1165_q08_c','v1165_q08','It removes the need for backups',false,30),('v1165_q08_d','v1165_q08','It makes permissions irrelevant',false,40),
('v1165_q09_a','v1165_q09','Passwords, private keys or tokens',true,10),('v1165_q09_b','v1165_q09','Sanitized command output',false,20),('v1165_q09_c','v1165_q09','A practice runbook',false,30),('v1165_q09_d','v1165_q09','A summary written in your own words',false,40),
('v1165_q10_a','v1165_q10','Only on owned or explicitly authorized systems',true,10),('v1165_q10_b','v1165_q10','On any public IP found online',false,20),('v1165_q10_c','v1165_q10','Whenever a tool is freely available',false,30),('v1165_q10_d','v1165_q10','Without consent if no damage is intended',false,40);
