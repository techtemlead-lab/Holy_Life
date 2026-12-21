import { notFound, redirect } from "next/navigation";
import {
  CourseClassroomShell,
  type ClassroomAssignmentItem,
  type ClassroomModuleItem,
  type ClassroomQuizItem,
  type ClassroomResourceItem,
} from "@/components/learning/course-classroom-shell";
import { CourseVideoPlayer } from "@/components/learning/course-video-player";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import {
  courseLevelLabel,
  languageLabel,
  localizedList,
  localizedOptionalText,
  localizedText,
} from "@/lib/i18n/content";
import { getUiPreferences } from "@/lib/i18n/server";
import { getCourseEnrollmentPaymentAccess } from "@/lib/learning/access";
import { getEnrollmentCertificateEligibility } from "@/lib/learning/certificate";
import { extractYoutubeVideoId, isUploadedCourseVideoUrl } from "@/lib/learning/videos";

export const dynamic = "force-dynamic";

function youtubeVideoId(value: string | null): string | null {
  return extractYoutubeVideoId(value);
}

export default async function LearnPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; lessonId: string }>;
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  const [{ slug, lessonId }, query, preferences] = await Promise.all([
    params,
    searchParams,
    getUiPreferences(),
  ]);
  const { locale } = preferences;
  const isBn = locale === "bn";
  const session = await requireAuthenticatedSession(`/courses/${slug}/learn/${lessonId}`);
  const enrollment = await db.courseEnrollment.findFirst({
    where: {
      userId: session.user.id,
      course: { slug },
      status: { in: ["ACTIVE", "COMPLETED"] },
    },
    include: {
      course: {
        include: {
          category: { select: { name: true, nameBn: true } },
          instructor: {
            select: {
              name: true,
              nameBn: true,
              title: true,
              titleBn: true,
              photoUrl: true,
            },
          },
          assignments: {
            where: { status: "PUBLISHED", moduleId: null },
            orderBy: { position: "asc" },
          },
          modules: {
            where: { isPublished: true },
            include: {
              lessons: {
                where: { isPublished: true },
                include: { resources: { orderBy: { position: "asc" } } },
                orderBy: { position: "asc" },
              },
              quizzes: {
                where: { status: "PUBLISHED" },
                include: {
                  _count: { select: { questions: true } },
                  attempts: {
                    where: { userId: session.user.id },
                    select: { score: true, status: true },
                    orderBy: { score: "desc" },
                    take: 5,
                  },
                },
                orderBy: { position: "asc" },
              },
              assignments: { where: { status: "PUBLISHED" }, orderBy: { position: "asc" } },
            },
            orderBy: { position: "asc" },
          },
        },
      },
      lessonProgress: true,
    },
  });

  if (!enrollment) {
    redirect(`/courses/${slug}?error=${encodeURIComponent("Enroll before opening lessons.")}`);
  }

  const access = await getCourseEnrollmentPaymentAccess({
    enrollmentId: enrollment.id,
    coursePrice: enrollment.course.price,
  });
  if (!access.allowed) {
    redirect(
      `/courses/${slug}?error=${encodeURIComponent("Verified payment is required before opening this paid course.")}`,
    );
  }

  const lessons = enrollment.course.modules.flatMap((module) => module.lessons);
  const lesson = lessons.find((item) => item.id === lessonId);
  if (!lesson) notFound();

  const currentIndex = lessons.findIndex((item) => item.id === lesson.id);
  const previous = lessons[currentIndex - 1] ?? null;
  const next = lessons[currentIndex + 1] ?? null;
  const progress = enrollment.lessonProgress.find((item) => item.lessonId === lesson.id);
  const completedSet = new Set(
    enrollment.lessonProgress
      .filter((item) => item.status === "COMPLETED")
      .map((item) => item.lessonId),
  );
  const completedLessonsCount = lessons.filter((item) => completedSet.has(item.id)).length;

  const currentModuleIndex = enrollment.course.modules.findIndex((module) =>
    module.lessons.some((item) => item.id === lesson.id),
  );
  const currentModule =
    currentModuleIndex >= 0 ? enrollment.course.modules[currentModuleIndex] : null;
  const nextModuleIndex = next
    ? enrollment.course.modules.findIndex((module) =>
        module.lessons.some((item) => item.id === next.id),
      )
    : -1;
  const nextModule = nextModuleIndex >= 0 ? enrollment.course.modules[nextModuleIndex] : null;

  const courseAssignments: ClassroomAssignmentItem[] = enrollment.course.assignments.map(
    (assignment) => ({
      id: assignment.id,
      title: assignment.title,
      isCourseLevel: true,
    }),
  );

  const currentAssignments: ClassroomAssignmentItem[] = [
    ...courseAssignments,
    ...(currentModule?.assignments
      .filter((assignment) => !assignment.lessonId || assignment.lessonId === lesson.id)
      .map((assignment) => ({
        id: assignment.id,
        title: assignment.title,
      })) ?? []),
  ];

  const currentModuleQuizzes: ClassroomQuizItem[] =
    currentModule?.quizzes.map((quiz) => {
      const bestAttempt = quiz.attempts[0] ?? null;
      const isPassed = quiz.attempts.some((attempt) => attempt.status === "PASSED");
      return {
        id: quiz.id,
        title: quiz.title,
        questionCount: quiz._count.questions,
        passingScore: quiz.passingScore,
        bestScore: bestAttempt ? bestAttempt.score : null,
        isPassed,
      };
    }) ?? [];

  const serializedModules: ClassroomModuleItem[] = enrollment.course.modules.map(
    (module, moduleIdx) => {
      const moduleLessons = module.lessons.map((item) => ({
        id: item.id,
        title: localizedText(locale, item.title, item.titleBn, item.title),
        type: item.type,
        durationMinutes: item.durationMinutes,
        isCompleted: completedSet.has(item.id),
        isActive: item.id === lesson.id,
      }));
      return {
        id: module.id,
        sequenceNumber: moduleIdx + 1,
        title: localizedText(locale, module.title, module.titleBn, module.title),
        lessons: moduleLessons,
        quizzes: module.quizzes.map((quiz) => {
          const bestAttempt = quiz.attempts[0] ?? null;
          const isPassed = quiz.attempts.some((attempt) => attempt.status === "PASSED");
          return {
            id: quiz.id,
            title: quiz.title,
            questionCount: quiz._count.questions,
            passingScore: quiz.passingScore,
            bestScore: bestAttempt ? bestAttempt.score : null,
            isPassed,
          };
        }),
        assignments: module.assignments.map((assignment) => ({
          id: assignment.id,
          title: assignment.title,
        })),
        totalMinutes: module.lessons.reduce((sum, item) => sum + item.durationMinutes, 0),
        completedLessons: moduleLessons.filter((item) => item.isCompleted).length,
      };
    },
  );

  const serializedResources: ClassroomResourceItem[] = lesson.resources.map((resource) => ({
    id: resource.id,
    title: resource.title,
    url: resource.url,
    fileType: resource.fileType ?? null,
  }));

  const youtubeId = youtubeVideoId(lesson.videoUrl);
  const isLocalVideo = isUploadedCourseVideoUrl(lesson.videoUrl);
  const embedFallbackUrl = youtubeId ? `https://www.youtube-nocookie.com/embed/${youtubeId}` : null;

  const certEvaluation = await getEnrollmentCertificateEligibility(enrollment.id);
  const certificateStatus = certEvaluation?.eligibility ?? null;

  const localizedCourseTitle = localizedText(
    locale,
    enrollment.course.title,
    enrollment.course.titleBn,
    enrollment.course.title,
  );
  const localizedLessonTitle = localizedText(locale, lesson.title, lesson.titleBn, lesson.title);

  const videoSlot = lesson.videoUrl ? (
    <div data-video-embed={embedFallbackUrl ?? lesson.videoUrl}>
      <CourseVideoPlayer
        className="rounded-none border-0 shadow-none"
        posterUrl={enrollment.course.thumbnailUrl}
        src={lesson.videoUrl}
        title={localizedLessonTitle}
      />
      {youtubeId ? (
        <span className="sr-only">
          <a href={lesson.videoUrl} rel="noreferrer" target="_blank">
            Open original video on YouTube
          </a>
        </span>
      ) : null}
    </div>
  ) : null;

  return (
    <main className="min-h-screen w-full bg-background text-foreground">
      <CourseClassroomShell
        certificateStatus={certificateStatus}
        completedLessonsCount={completedLessonsCount}
        course={{
          slug,
          title: localizedCourseTitle,
          categoryName: enrollment.course.category
            ? localizedText(
                locale,
                enrollment.course.category.name,
                enrollment.course.category.nameBn,
                enrollment.course.category.name,
              )
            : null,
          levelLabel: courseLevelLabel(locale, enrollment.course.level),
          languageLabel: languageLabel(locale, enrollment.course.language),
          shortDescription: localizedOptionalText(
            locale,
            enrollment.course.shortDescription,
            enrollment.course.shortDescriptionBn,
          ),
          description: localizedOptionalText(
            locale,
            enrollment.course.description,
            enrollment.course.descriptionBn,
          ),
          learningOutcomes: localizedList(
            locale,
            enrollment.course.learningOutcomes,
            enrollment.course.learningOutcomesBn,
          ),
          certificateEnabled: enrollment.course.certificateEnabled,
          instructor: enrollment.course.instructor
            ? {
                name: localizedText(
                  locale,
                  enrollment.course.instructor.name,
                  enrollment.course.instructor.nameBn,
                  enrollment.course.instructor.name,
                ),
                title: localizedOptionalText(
                  locale,
                  enrollment.course.instructor.title,
                  enrollment.course.instructor.titleBn,
                ),
                photoUrl: enrollment.course.instructor.photoUrl ?? null,
              }
            : null,
        }}
        courseAssignments={courseAssignments}
        currentAssignments={currentAssignments}
        currentModuleQuizzes={currentModuleQuizzes}
        enrollment={{
          id: enrollment.id,
          progressPercent: enrollment.progressPercent,
        }}
        flashError={query.error?.trim() || null}
        flashSuccess={query.success?.trim() || null}
        labels={
          isBn
            ? {
                myCourses: "আমার কোর্সসমূহ",
                courseContent: "কোর্স কারিকুলাম",
                hideCurriculum: "কারিকুলাম লুকান",
                showCurriculum: "কারিকুলাম দেখুন",
                complete: "সম্পন্ন",
                completed: "সম্পন্ন হয়েছে",
                markComplete: "সম্পন্ন হিসেবে চিহ্নিত করুন",
                previous: "পূর্ববর্তী",
                next: "পরবর্তী",
                courseDashboard: "কোর্স ড্যাশবোর্ড",
                certificates: "সার্টিফিকেট",
                overview: "ওভারভিউ",
                resources: "রিসোর্স",
                assessments: "কুইজ ও অ্যাসাইনমেন্ট",
                lessonNotes: "লেসন নোটস",
                aboutCourse: "এই কোর্স সম্পর্কে",
                whatYouWillLearn: "যা শিখবেন",
                upNext: "এরপর যা আছে",
                continueNext: "পরবর্তী লেসনে যান",
                finalLesson: "শেষ লেসন",
                courseCompleted: "কোর্স সম্পন্ন!",
                courseOverview: "কোর্স বিবরণী দেখুন",
                filterLessons: "লেসন খুঁজুন...",
                noMatches: "কোনো লেসন পাওয়া যায়নি।",
                noResources: "এই লেসনে কোনো ডাউনলোডযোগ্য ফাইল যুক্ত নেই।",
                noAssessments: "এই লেসনে কোনো কুইজ বা অ্যাসাইনমেন্ট নেই।",
                playing: "চলছে",
                moduleLabel: "মডিউল",
                lessonLabel: "লেসন",
                ofLabel: "/",
                videoLabel: "ভিডিও",
                readingLabel: "পড়া",
                localStreamHint: "হলি লাইফ একাডেমি থেকে সুরক্ষিতভাবে স্ট্রিম করা হচ্ছে।",
                lessonDocument: "লেসন ডকুমেন্ট (লিংক)",
                courseAssignments: "কোর্স অ্যাসাইনমেন্ট",
                quizLabel: "কুইজ",
                assignmentLabel: "অ্যাসাইনমেন্ট",
                modulesStat: "মডিউল",
                lessonsStat: "লেসন",
                completedStat: "সম্পন্ন",
                levelStat: "স্তর",
                languageStat: "ভাষা",
                instructorLabel: "প্রশিক্ষক",
                progressSummaryHint:
                  "নিয়মিত লেসন সম্পন্ন করে আপনার কোর্স অগ্রগতি বাড়ান এবং প্রয়োজনে নোট ও রিসোর্স দেখে নিন।",
                downloadLabel: "ডাউনলোড",
              }
            : {
                myCourses: "My courses",
                courseContent: "Course content",
                hideCurriculum: "Hide curriculum",
                showCurriculum: "Course content",
                complete: "complete",
                completed: "Completed",
                markComplete: "Mark complete",
                previous: "Previous",
                next: "Next",
                courseDashboard: "Course dashboard",
                certificates: "Certificates",
                overview: "Overview",
                resources: "Resources",
                assessments: "Assessments",
                lessonNotes: "Lesson notes",
                aboutCourse: "About this course",
                whatYouWillLearn: "What you will learn",
                upNext: "Up next",
                continueNext: "Continue to next lesson",
                finalLesson: "Final lesson",
                courseCompleted: "Course completed",
                courseOverview: "Course overview",
                filterLessons: "Filter lessons...",
                noMatches: "No lessons match your filter.",
                noResources: "No downloadable resources are attached to this lesson.",
                noAssessments: "No quizzes or assignments are linked to this lesson.",
                playing: "Playing",
                moduleLabel: "Module",
                lessonLabel: "Lesson",
                ofLabel: "of",
                videoLabel: "Video",
                readingLabel: "Reading",
                localStreamHint: "Streamed securely from Holy Life Academy.",
                lessonDocument: "Lesson document (Link)",
                courseAssignments: "Course assignments",
                quizLabel: "Quiz",
                assignmentLabel: "Assignment",
                modulesStat: "Modules",
                lessonsStat: "Lessons",
                completedStat: "Completed",
                levelStat: "Level",
                languageStat: "Language",
                instructorLabel: "Instructor",
                progressSummaryHint:
                  "Work through each lesson in sequence to track progress, complete assessments, and finish the course.",
                downloadLabel: "Download",
              }
        }
        lesson={{
          id: lesson.id,
          title: localizedLessonTitle,
          type: lesson.type,
          summary: localizedOptionalText(locale, lesson.summary, lesson.summaryBn),
          content: localizedOptionalText(locale, lesson.content, lesson.contentBn),
          durationMinutes: lesson.durationMinutes,
          documentUrl: lesson.documentUrl ?? null,
          isCompleted: progress?.status === "COMPLETED",
          index: currentIndex,
          totalLessons: lessons.length,
          moduleSequenceNumber: currentModuleIndex >= 0 ? currentModuleIndex + 1 : null,
          moduleTitle: currentModule
            ? localizedText(
                locale,
                currentModule.title,
                currentModule.titleBn,
                currentModule.title,
              )
            : null,
          hasVideo: Boolean(lesson.videoUrl),
          isLocalVideo,
        }}
        modules={serializedModules}
        nextLesson={
          next
            ? {
                id: next.id,
                title: localizedText(locale, next.title, next.titleBn, next.title),
                type: next.type,
                durationMinutes: next.durationMinutes,
                moduleSequenceNumber: nextModuleIndex >= 0 ? nextModuleIndex + 1 : null,
                moduleTitle: nextModule
                  ? localizedText(locale, nextModule.title, nextModule.titleBn, nextModule.title)
                  : null,
              }
            : null
        }
        previousLesson={
          previous
            ? {
                id: previous.id,
                title: localizedText(locale, previous.title, previous.titleBn, previous.title),
              }
            : null
        }
        resources={serializedResources}
        videoSlot={videoSlot}
      />
    </main>
  );
}
