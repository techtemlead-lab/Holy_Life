import Link from "next/link";
import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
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

  return (
    <div className="dashboard-page">
      <PageHeader eyebrow="Learning" title="Assignments" description="Practical work from your enrolled courses, including review status and scores." />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}
      <SectionCard title="Course assignments">
        <div className="compact-list">
          {assignments.map((assignment) => {
            const state = latestStatus(assignment.submissions, assignment.maxScore);
            return (
              <div key={assignment.id}>
                <strong><Link href={`/courses/${assignment.course.slug}/assignments/${assignment.id}`}>{assignment.title}</Link></strong>
                <span>{assignment.course.title}{assignment.module ? ` · ${assignment.module.title}` : ""}{assignment.lesson ? ` · ${assignment.lesson.title}` : ""}</span>
                <span>{assignment.dueAt ? `Due ${assignment.dueAt.toLocaleString()}` : "No fixed due date"}{assignment.isRequired ? " · Required" : " · Optional"}</span>
                <StatusBadge tone={state.tone}>{state.label}{state.helper ? ` · ${state.helper}` : ""}</StatusBadge>
              </div>
            );
          })}
          {!assignments.length ? <p>No published assignments are available in your accessible courses.</p> : null}
        </div>
      </SectionCard>
    </div>
  );
}
