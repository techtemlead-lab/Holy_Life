import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  HelpCircle,
  RotateCcw,
  Send,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";
import { getCourseEnrollmentPaymentAccess } from "@/lib/learning/access";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

const DARK_HEADER_BTN_STYLE = {
  color: "#f4f4f5",
  backgroundColor: "rgba(255, 255, 255, 0.08)",
  borderColor: "rgba(255, 255, 255, 0.16)",
} as const;

export default async function QuizPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; quizId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [{ slug, quizId }, query, preferences] = await Promise.all([
    params,
    searchParams,
    getUiPreferences(),
  ]);
  const isBn = preferences.locale === "bn";
  const session = await requireAuthenticatedSession(`/courses/${slug}/quiz/${quizId}`);

  const enrollment = await db.courseEnrollment.findFirst({
    where: { userId: session.user.id, status: { in: ["ACTIVE", "COMPLETED"] }, course: { slug } },
    include: {
      course: {
        include: {
          modules: {
            where: { isPublished: true },
            include: {
              lessons: {
                where: { isPublished: true },
                select: { id: true },
                orderBy: { position: "asc" },
                take: 1,
              },
            },
            orderBy: { position: "asc" },
          },
        },
      },
    },
  });
  if (!enrollment) {
    redirect(`/courses/${slug}?error=${encodeURIComponent("Enroll before taking a quiz.")}`);
  }

  const access = await getCourseEnrollmentPaymentAccess({
    enrollmentId: enrollment.id,
    coursePrice: enrollment.course.price,
  });
  if (!access.allowed) {
    redirect(
      `/courses/${slug}?error=${encodeURIComponent("Verified payment is required before taking quizzes in this paid course.")}`,
    );
  }

  const quiz = await db.quiz.findFirst({
    where: { id: quizId, courseId: enrollment.courseId, status: "PUBLISHED" },
    include: {
      module: {
        include: {
          lessons: {
            where: { isPublished: true },
            select: { id: true },
            orderBy: { position: "asc" },
            take: 1,
          },
        },
      },
      questions: {
        include: { options: { orderBy: { position: "asc" } } },
        orderBy: { position: "asc" },
      },
      attempts: {
        where: { enrollmentId: enrollment.id },
        include: { answers: true },
        orderBy: { attemptNumber: "desc" },
      },
    },
  });
  if (!quiz) notFound();

  const latestAttempt = quiz.attempts[0] ?? null;
  const attemptsUsed = quiz.attempts.length;
  const maxAttemptsReached = attemptsUsed >= quiz.maxAttempts;
  const bestScore = quiz.attempts.length
    ? Math.max(...quiz.attempts.map((attempt) => attempt.score))
    : null;
  const hasPassed = quiz.attempts.some((attempt) => attempt.status === "PASSED");
  const answerByQuestionId = new Map(
    (latestAttempt?.answers ?? []).map((answer) => [answer.questionId, answer]),
  );

  const moduleSequenceNumber = quiz.moduleId
    ? enrollment.course.modules.findIndex((m) => m.id === quiz.moduleId) + 1
    : 0;

  const backLessonId =
    quiz.module?.lessons[0]?.id ?? enrollment.course.modules[0]?.lessons[0]?.id ?? null;
  const backHref = backLessonId
    ? `/courses/${slug}/learn/${backLessonId}`
    : `/courses/${slug}`;

  const totalPoints = quiz.questions.reduce((sum, question) => sum + Math.max(0, question.points), 0);

  return (
    <main className="min-h-screen w-full bg-background text-foreground">
      {/* Sticky Dark Classroom Bar */}
      <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between gap-3 border-b border-zinc-800/90 bg-zinc-950 px-4 text-zinc-100 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-opacity hover:opacity-90"
            href={backHref}
            style={DARK_HEADER_BTN_STYLE}
          >
            <ArrowLeft className="size-3.5" />
            <span>{isBn ? "ক্লাসরুমে ফিরুন" : "Back to classroom"}</span>
          </Link>
          <span aria-hidden="true" className="hidden h-5 w-px bg-zinc-800 sm:inline-block" />
          <span className="truncate text-sm font-semibold text-zinc-100">
            {enrollment.course.title}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2 text-xs">
          <span className="hidden rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 font-medium text-zinc-200 tabular-nums sm:inline-flex">
            {isBn ? "চেষ্টা" : "Attempts"}: {attemptsUsed}/{quiz.maxAttempts}
          </span>
          <span className="rounded-full border border-violet-500/40 bg-violet-950/70 px-3 py-1 font-semibold text-violet-200 tabular-nums">
            {isBn ? "পাস" : "Pass"} {quiz.passingScore}%
          </span>
        </div>
      </header>

      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Assignment Header Card */}
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-violet-600/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-violet-800 dark:bg-violet-400/20 dark:text-violet-200">
              <HelpCircle className="size-3.5" />
              <span>
                {moduleSequenceNumber > 0
                  ? `${isBn ? "মডিউল" : "Module"} ${moduleSequenceNumber} MCQ`
                  : isBn
                    ? "কোর্স MCQ"
                    : "Course MCQ"}
              </span>
            </span>
            {hasPassed ? (
              <Badge variant="success">{isBn ? "উত্তীর্ণ" : "Passed"}</Badge>
            ) : null}
            {quiz.timeLimitMinutes ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                <Clock className="size-3" />
                {quiz.timeLimitMinutes}m
              </span>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {quiz.title}
            </h1>
            {quiz.description ? (
              <p className="text-sm font-normal leading-relaxed text-muted-foreground">
                {quiz.description}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-4">
            <div className="rounded-xl bg-secondary/45 px-3 py-2.5">
              <span className="block text-[11px] text-muted-foreground">
                {isBn ? "প্রশ্নসংখ্যা" : "Questions"}
              </span>
              <strong className="mt-0.5 block text-base font-semibold tabular-nums text-foreground">
                {quiz.questions.length}
              </strong>
            </div>
            <div className="rounded-xl bg-secondary/45 px-3 py-2.5">
              <span className="block text-[11px] text-muted-foreground">
                {isBn ? "মোট পয়েন্ট" : "Total points"}
              </span>
              <strong className="mt-0.5 block text-base font-semibold tabular-nums text-foreground">
                {totalPoints}
              </strong>
            </div>
            <div className="rounded-xl bg-secondary/45 px-3 py-2.5">
              <span className="block text-[11px] text-muted-foreground">
                {isBn ? "পাস নম্বর" : "Passing score"}
              </span>
              <strong className="mt-0.5 block text-base font-semibold tabular-nums text-foreground">
                {quiz.passingScore}%
              </strong>
            </div>
            <div className="rounded-xl bg-secondary/45 px-3 py-2.5">
              <span className="block text-[11px] text-muted-foreground">
                {isBn ? "সর্বোচ্চ স্কোর" : "Best score"}
              </span>
              <strong
                className={cn(
                  "mt-0.5 block text-base font-semibold tabular-nums",
                  hasPassed
                    ? "text-emerald-700 dark:text-emerald-300"
                    : "text-foreground",
                )}
              >
                {bestScore !== null ? `${bestScore}%` : "—"}
              </strong>
            </div>
          </div>
        </section>

        {/* Flash Feedback Banners */}
        {query.success ? (
          <div
            className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
            role="status"
          >
            <Award className="size-5 shrink-0 text-emerald-600" />
            <span>{query.success}</span>
          </div>
        ) : null}

        {query.error ? (
          <div
            className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
            role="alert"
          >
            <AlertCircle className="size-5 shrink-0 text-rose-600" />
            <span>{query.error}</span>
          </div>
        ) : null}

        {/* Empty State */}
        {quiz.questions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
            <HelpCircle className="mx-auto size-8 text-muted-foreground/70" />
            <p className="mt-2 text-sm text-muted-foreground">
              {isBn
                ? "এই অ্যাসাইনমেন্টে এখনো কোনো প্রশ্ন যুক্ত করা হয়নি।"
                : "No questions have been added to this assignment yet."}
            </p>
            <Link
              className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-secondary/50 px-4 text-xs font-semibold text-foreground hover:bg-secondary"
              href={backHref}
            >
              <ArrowLeft className="size-3.5" />
              <span>{isBn ? "ক্লাসরুমে ফিরুন" : "Back to classroom"}</span>
            </Link>
          </div>
        ) : (
          <form
            action={`/api/learning/quizzes/${quiz.id}/submit`}
            className="space-y-4"
            method="post"
          >
            <input name="returnTo" type="hidden" value={`/courses/${slug}/quiz/${quiz.id}`} />

            {quiz.questions.map((question, qIdx) => {
              const prevAnswer = answerByQuestionId.get(question.id);
              return (
                <fieldset
                  className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6"
                  key={question.id}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <legend className="text-base font-semibold leading-snug text-foreground">
                      <span className="mr-2 inline-flex h-6 items-center rounded-md bg-teal-600/10 px-2 text-xs font-bold text-teal-800 dark:bg-teal-400/20 dark:text-teal-200">
                        Q{qIdx + 1}
                      </span>
                      {question.prompt}
                    </legend>
                    <div className="flex shrink-0 items-center gap-2">
                      {prevAnswer ? (
                        prevAnswer.isCorrect ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
                            <CheckCircle2 className="size-3" />
                            <span>{isBn ? "সঠিক" : "Correct"}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-600/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800 dark:text-rose-200">
                            <XCircle className="size-3" />
                            <span>{isBn ? "ভুল" : "Incorrect"}</span>
                          </span>
                        )
                      ) : null}
                      <span className="text-xs font-normal text-muted-foreground tabular-nums">
                        {question.points} {question.points === 1 ? "pt" : "pts"}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    {question.options.map((option, oIdx) => {
                      const wasSelected = prevAnswer?.selectedOptionId === option.id;
                      return (
                        <label
                          className={cn(
                            "flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-sm transition-colors",
                            "border-border bg-background hover:border-teal-500/60 hover:bg-teal-50/40 dark:hover:bg-teal-950/25",
                            "has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50/80 dark:has-[:checked]:bg-teal-950/40",
                            maxAttemptsReached ? "cursor-default opacity-90" : "",
                          )}
                          key={option.id}
                        >
                          <input
                            className="size-4 shrink-0 accent-teal-600"
                            defaultChecked={wasSelected}
                            disabled={maxAttemptsReached}
                            name={`question:${question.id}`}
                            required={!maxAttemptsReached}
                            type="radio"
                            value={option.id}
                          />
                          <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-secondary text-xs font-bold text-foreground/80">
                            {OPTION_LETTERS[oIdx] ?? oIdx + 1}
                          </span>
                          <span className="font-normal text-foreground">{option.label}</span>
                        </label>
                      );
                    })}
                  </div>

                  {latestAttempt && question.explanation ? (
                    <div className="rounded-xl border border-border bg-secondary/35 px-3.5 py-2.5 text-xs font-normal leading-relaxed text-muted-foreground">
                      <strong className="font-semibold text-foreground/85">
                        {isBn ? "ব্যাখ্যা: " : "Explanation: "}
                      </strong>
                      {question.explanation}
                    </div>
                  ) : null}
                </fieldset>
              );
            })}

            {/* Submit Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-2xs">
              <p className="text-xs font-normal text-muted-foreground tabular-nums">
                {maxAttemptsReached
                  ? isBn
                    ? `সর্বোচ্চ ${quiz.maxAttempts} বার চেষ্টা শেষ হয়েছে।`
                    : `Maximum of ${quiz.maxAttempts} attempts reached.`
                  : isBn
                    ? `চেষ্টা ${attemptsUsed + 1} / ${quiz.maxAttempts}`
                    : `Attempt ${attemptsUsed + 1} of ${quiz.maxAttempts}`}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-secondary/50 px-4 text-xs font-semibold text-foreground hover:bg-secondary"
                  href={backHref}
                >
                  <ArrowLeft className="size-3.5" />
                  <span>{isBn ? "ক্লাসরুমে ফিরুন" : "Back to lesson"}</span>
                </Link>
                {!maxAttemptsReached ? (
                  <button
                    className="inline-flex h-10 items-center gap-2 rounded-xl border px-5 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95"
                    style={TEAL_BUTTON_STYLE}
                    type="submit"
                  >
                    {latestAttempt ? <RotateCcw className="size-4" /> : <Send className="size-4" />}
                    <span>
                      {latestAttempt
                        ? isBn
                          ? "পুনরায় জমা দিন"
                          : "Submit retake"
                        : isBn
                          ? "উত্তর জমা দিন"
                          : "Submit answers"}
                    </span>
                  </button>
                ) : null}
              </div>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
