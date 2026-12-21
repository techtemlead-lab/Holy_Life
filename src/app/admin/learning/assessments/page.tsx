import Link from "next/link";
import { HelpCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import {
  ManagementModeTabs,
  ManagementSearch,
  MetricCard,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    success?: string;
    q?: string;
    view?: string;
    status?: string;
    courseId?: string;
  }>;
}) {
  await requirePermission("learning.assessments.quiz.manage", "/admin/learning/assessments");
  const query = await searchParams;
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = ["DRAFT", "PUBLISHED"].includes(query.status ?? "") ? query.status ?? "" : "";
  const courseId = query.courseId ?? "";

  const [rawQuizzes, courses] = await Promise.all([
    mode === "data"
      ? db.quiz.findMany({
          where: q
            ? {
                OR: [
                  { title: { contains: q, mode: "insensitive" } },
                  { course: { title: { contains: q, mode: "insensitive" } } },
                ],
              }
            : undefined,
          include: {
            course: true,
            _count: { select: { questions: true, attempts: true } },
          },
          orderBy: { updatedAt: "desc" },
          take: 200,
        })
      : Promise.resolve([]),
    db.course.findMany({
      where: { status: { not: "ARCHIVED" } },
      orderBy: { title: "asc" },
      take: 200,
    }),
  ]);
  const quizzes = rawQuizzes.filter(
    (quiz) => (!status || quiz.status === status) && (!courseId || quiz.courseId === courseId),
  );
  const publishedCount = rawQuizzes.filter((qItem) => qItem.status === "PUBLISHED").length;
  const totalAttempts = rawQuizzes.reduce((sum, qItem) => sum + qItem._count.attempts, 0);

  return (
    <div className="admin-page management-mode-stack space-y-6">
      <PageHeader
        eyebrow="Learning"
        title="Assessments"
        description="Build course quizzes, manage multiple-choice questions, and configure passing score thresholds."
      />
      <ManagementModeTabs
        addLabel="Add assessment"
        baseHref="/admin/learning/assessments"
        dataLabel="Assessments"
        mode={mode}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <>
          <div className="metric-grid">
            <MetricCard icon="clipboard" label="Quizzes" value={String(rawQuizzes.length)} helper="Loaded assessments" tone="learning" />
            <MetricCard icon="check" label="Published" value={String(publishedCount)} helper="Live for learners" tone="success" />
            <MetricCard icon="users" label="Total attempts" value={String(totalAttempts)} helper="Submissions recorded" tone="neutral" />
          </div>

          <SectionCard title="Quiz data" description={`${quizzes.length} quiz record${quizzes.length === 1 ? "" : "s"}`}>
            <ManagementSearch
              action="/admin/learning/assessments"
              filterCount={2}
              hasActiveFilters={Boolean(status || courseId)}
              placeholder="Search quiz or course"
              query={q}
              resultLabel={`${quizzes.length} shown`}
            >
              <select aria-label="Filter assessments by status" className="management-filter-control" defaultValue={status} name="status">
                <option value="">All statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
              </select>
              <select aria-label="Filter assessments by course" className="management-filter-control" defaultValue={courseId} name="courseId">
                <option value="">All courses</option>
                {courses.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </ManagementSearch>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {quizzes.map((quiz) => (
                <Card className="flex items-start justify-between gap-3 border-border bg-card p-4 transition-colors hover:border-teal-500/60" key={quiz.id}>
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                      <HelpCircle className="size-4" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <Link
                        className="block truncate text-sm font-semibold text-foreground hover:text-teal-700 dark:hover:text-teal-300"
                        href={`/admin/learning/assessments/${quiz.id}`}
                      >
                        {quiz.title}
                      </Link>
                      <span className="block truncate text-xs text-muted-foreground">
                        {quiz.course.title} · {quiz._count.questions} questions · {quiz._count.attempts} attempts
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <StatusBadge tone={quiz.status === "PUBLISHED" ? "success" : "warning"}>
                      {quiz.status}
                    </StatusBadge>
                    <Link
                      className="inline-flex h-7 items-center rounded-lg border border-border bg-secondary/60 px-2.5 text-[11px] font-semibold text-foreground transition-colors hover:border-teal-500/60 hover:bg-teal-50 hover:text-teal-800 dark:hover:bg-teal-950/40 dark:hover:text-teal-200"
                      href={`/admin/learning/assessments/${quiz.id}`}
                    >
                      Edit questions
                    </Link>
                  </div>
                </Card>
              ))}
              {!quizzes.length ? (
                <p className="col-span-full py-6 text-center text-xs text-muted-foreground">
                  No quiz matches this search.
                </p>
              ) : null}
            </div>
          </SectionCard>
        </>
      ) : (
        <SectionCard title="Add quiz" description="Create a quiz under any active course, then add questions inside the quiz builder.">
          <form action="/api/admin/learning/quizzes" className="panel-form" method="post">
            <div className="form-grid three">
              <label>
                Course
                <select name="courseId" required>
                  <option value="">Choose course</option>
                  {courses.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Quiz title
                <input name="title" placeholder="e.g., Module 1 Knowledge Check" required />
              </label>
              <label>
                Passing score (%)
                <input defaultValue="60" max="100" min="0" name="passingScore" type="number" />
              </label>
            </div>
            <button
              className="inline-flex h-10 items-center justify-center rounded-xl border px-6 text-sm font-semibold shadow-xs hover:opacity-95"
              style={TEAL_BUTTON_STYLE}
              type="submit"
            >
              Add quiz
            </button>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
