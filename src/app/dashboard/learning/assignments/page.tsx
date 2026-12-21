import Link from "next/link";
import { MemberStatStrip } from "@/components/dashboard/member-ui";
import { Card } from "@/components/ui/card";
import { ButtonLink, EmptyState, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { listAccessibleCourseIdsForUser } from "@/lib/learning/access";

export const dynamic = "force-dynamic";

function latestStatus(submissions: Array<{ status: string; score: number | null; isLate: boolean }>, maxScore: number) {
  const latest = submissions[0];
  if (!latest) return { label: "NOT SUBMITTED", tone: "neutral" as const, helper: null };
  if (latest.status === "REVIEWED") return { label: "REVIEWED", tone: "success" as const, helper: latest.score === null ? null : `${latest.score}/${maxScore}` };
  if (latest.status === "NEEDS_REVISION") return { label: "NEEDS REVISION", tone: "warning" as const, helper: latest.score === null ? null : `${latest.score}/${maxScore}` };
  return { label: latest.isLate ? "SUBMITTED LATE" : "SUBMITTED", tone: "info" as const, helper: null };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const [session, query] = await Promise.all([requireAuthenticatedSession("/dashboard/learning/assignments"), searchParams]);
  const courseIds = await listAccessibleCourseIdsForUser(session.user.id);
  const assignments = courseIds.length
    ? await db.courseAssignment.findMany({
        where: { courseId: { in: courseIds }, status: "PUBLISHED", course: { status: "PUBLISHED" } },
        include: {
          course: { select: { slug: true, title: true } },
          module: { select: { title: true } },
          lesson: { select: { title: true } },
          submissions: {
            where: { userId: session.user.id },
            select: { status: true, score: true, isLate: true, attemptNumber: true, submittedAt: true },
            orderBy: { attemptNumber: "desc" },
            take: 1,
          },
        },
        orderBy: [{ dueAt: "asc" }, { position: "asc" }],
      })
    : [];

  const reviewedCount = assignments.filter((item) => item.submissions[0]?.status === "REVIEWED").length;
  const pendingCount = assignments.filter((item) => !item.submissions[0]).length;

  return (
    <div className="dashboard-page member-page-stack">
      <PageHeader
        actions={<ButtonLink href="/dashboard/learning/courses" icon="learning" variant="secondary">My courses</ButtonLink>}
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Learning" }, { label: "Assignments" }]}
        description="Practical work from your enrolled courses, including review status and scores."
        eyebrow="Learning"
        title="Assignments"
      />
      <MemberStatStrip
        ariaLabel="Assignments summary"
        items={[
          { label: "Total assignments", value: String(assignments.length), helper: "From active courses", icon: "clipboard", tone: "learning" },
          { label: "Reviewed", value: String(reviewedCount), helper: "Graded by instructor", icon: "check", tone: "success" },
          { label: "Pending submission", value: String(pendingCount), helper: pendingCount ? "Ready to submit" : "Nothing pending", icon: "activity", tone: pendingCount ? "warning" : "neutral" },
        ]}
      />
      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}
      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}
      <SectionCard title="Course assignments" description={`${assignments.length} assignment${assignments.length === 1 ? "" : "s"} available.`}>
        {assignments.length ? (
          <div className="grid gap-3">
            {assignments.map((assignment) => {
              const state = latestStatus(assignment.submissions, assignment.maxScore);
              return (
                <Card
                  className="flex flex-col justify-between gap-3 p-4 transition-colors hover:border-zinc-400 sm:flex-row sm:items-center dark:hover:border-zinc-600"
                  key={assignment.id}
                >
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-sm font-semibold text-foreground sm:text-base">
                      <Link
                        className="hover:underline"
                        href={`/courses/${assignment.course.slug}/assignments/${assignment.id}`}
                      >
                        {assignment.title}
                      </Link>
                    </h3>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>{assignment.course.title}{assignment.module ? ` · ${assignment.module.title}` : ""}{assignment.lesson ? ` · ${assignment.lesson.title}` : ""}</span>
                      <span>{assignment.dueAt ? `Due ${assignment.dueAt.toLocaleString()}` : "No fixed due date"}{assignment.isRequired ? " · Required" : " · Optional"}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                    <StatusBadge tone={state.tone}>{state.label}{state.helper ? ` · ${state.helper}` : ""}</StatusBadge>
                    <ButtonLink href={`/courses/${assignment.course.slug}/assignments/${assignment.id}`} variant="secondary">
                      Open assignment
                    </ButtonLink>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <EmptyState
            action={<ButtonLink href="/courses" variant="secondary">Browse courses</ButtonLink>}
            description="No published assignments are available in your accessible courses."
            icon="clipboard"
            title="No assignments yet"
          />
        )}
      </SectionCard>
    </div>
  );
}
