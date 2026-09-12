import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PublicShell } from "@/components/layout/public-shell";
import { StatusBadge } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { getCourseEnrollmentPaymentAccess } from "@/lib/learning/access";

export const dynamic = "force-dynamic";

function statusTone(status: string) {
  if (status === "REVIEWED") return "success" as const;
  if (status === "NEEDS_REVISION") return "warning" as const;
  return "info" as const;
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; assignmentId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const [{ slug, assignmentId }, query] = await Promise.all([params, searchParams]);
  const session = await requireAuthenticatedSession(`/courses/${slug}/assignments/${assignmentId}`);
  const assignment = await db.courseAssignment.findFirst({
    where: { id: assignmentId, status: "PUBLISHED", course: { slug, status: "PUBLISHED" } },
    include: {
      course: { select: { id: true, title: true, slug: true, price: true } },
      module: { select: { title: true } },
      lesson: { select: { id: true, title: true } },
    },
  });
  if (!assignment) notFound();

  const enrollment = await db.courseEnrollment.findFirst({
    where: { courseId: assignment.courseId, userId: session.user.id, status: { in: ["ACTIVE", "COMPLETED"] } },
    select: { id: true },
  });
  if (!enrollment) redirect(`/courses/${slug}?error=${encodeURIComponent("Enroll before opening assignments.")}`);
  const access = await getCourseEnrollmentPaymentAccess({ enrollmentId: enrollment.id, coursePrice: assignment.course.price });
  if (!access.allowed) redirect(`/courses/${slug}?error=${encodeURIComponent("Verified payment is required before opening assignments.")}`);

  const submissions = await db.assignmentSubmission.findMany({
    where: { assignmentId, enrollmentId: enrollment.id, userId: session.user.id },
    include: { file: { select: { fileName: true, fileSize: true } }, reviewedBy: { select: { name: true } } },
    orderBy: { attemptNumber: "desc" },
  });
  const latest = submissions[0];
  const passed = Boolean(latest?.status === "REVIEWED" && latest.score !== null && latest.score >= assignment.passingScore);
  const awaitingReview = latest?.status === "SUBMITTED";
  const canSubmit = !passed && !awaitingReview && (latest?.attemptNumber ?? 0) < assignment.maxAttempts;

  return (
    <PublicShell>
      <main className="public-container learning-detail">
        <section className="learning-detail-hero">
          <div>
            <span className="commerce-eyebrow">Assignment · {assignment.course.title}</span>
            <h1>{assignment.title}</h1>
            <p>{assignment.module ? assignment.module.title : "Course-wide assignment"}{assignment.lesson ? ` · ${assignment.lesson.title}` : ""}</p>
          </div>
          <aside className="learning-enroll-panel">
            <strong>{assignment.maxScore} points</strong>
            <p>Passing score: {assignment.passingScore}</p>
            <p>{assignment.dueAt ? `Due ${assignment.dueAt.toLocaleString()}` : "No fixed due date"}</p>
            <p>Attempts: {latest?.attemptNumber ?? 0}/{assignment.maxAttempts}</p>
            <Link className="public-secondary-button" href={`/courses/${assignment.course.slug}`}>Course overview</Link>
            {assignment.lesson ? <Link className="public-secondary-button" href={`/courses/${assignment.course.slug}/learn/${assignment.lesson.id}`}>Back to lesson</Link> : null}
          </aside>
        </section>

        {query.error ? <div className="form-alert error">{query.error}</div> : null}
        {query.success ? <div className="form-alert success">{query.success}</div> : null}

        <section className="learning-detail-grid">
          <article>
            <h2>Instructions</h2>
            <div className="learning-lesson-content">{assignment.description.split("\n").map((paragraph, index) => <p key={`${index}-${paragraph.slice(0, 40)}`}>{paragraph}</p>)}</div>
            <h2>Submission methods</h2>
            <ul>
              {assignment.allowText ? <li>Text response</li> : null}
              {assignment.allowFile ? <li>TXT, Markdown, PDF, ZIP or DOCX file · maximum 10 MB</li> : null}
              <li>{assignment.isRequired ? "Required assignment" : "Optional assignment"}</li>
            </ul>

            {canSubmit ? (
              <form action={`/api/learning/assignments/${assignment.id}/submit`} className="panel-form" encType="multipart/form-data" method="post">
                <input name="returnTo" type="hidden" value={`/courses/${slug}/assignments/${assignment.id}`} />
                {assignment.allowText ? <label>Your response<textarea maxLength={12000} name="textContent" placeholder="Explain your work, commands, findings, or links." rows={10} /></label> : null}
                {assignment.allowFile ? <label>Attach evidence<input accept=".txt,.md,.pdf,.zip,.docx,text/plain,text/markdown,application/pdf,application/zip,application/vnd.openxmlformats-officedocument.wordprocessingml.document" name="submissionFile" type="file" /><small>Maximum 10 MB. Do not upload passwords, private keys, tokens, or production secrets.</small></label> : null}
                <button className="public-primary-button" type="submit">Submit assignment</button>
              </form>
            ) : passed ? <div className="form-alert success">Assignment reviewed and passed.</div> : awaitingReview ? <div className="form-alert success">Your latest attempt is waiting for instructor review.</div> : <div className="form-alert error">No additional submission attempts are available.</div>}
          </article>

          <aside>
            <h2>Submission history</h2>
            <div className="compact-list">
              {submissions.map((submission) => (
                <div key={submission.id}>
                  <strong>Attempt #{submission.attemptNumber}</strong>
                  <span>{submission.submittedAt.toLocaleString()} · {submission.isLate ? "Late" : "On time"}</span>
                  <StatusBadge tone={statusTone(submission.status)}>{submission.status}</StatusBadge>
                  {submission.score !== null ? <span>Score: {submission.score}/{assignment.maxScore}</span> : null}
                  {submission.feedback ? <p>{submission.feedback}</p> : null}
                  {submission.file ? <Link href={`/api/learning/assignments/submissions/${submission.id}/file`}>{submission.file.fileName} · {Math.max(1, Math.round(submission.file.fileSize / 1024))} KB</Link> : null}
                  {submission.textContent ? <details><summary>Submitted text</summary><p>{submission.textContent}</p></details> : null}
                </div>
              ))}
              {!submissions.length ? <p>No submission yet.</p> : null}
            </div>
          </aside>
        </section>
      </main>
    </PublicShell>
  );
}
