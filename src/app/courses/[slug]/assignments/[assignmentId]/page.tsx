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
      <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <section className="grid grid-cols-1 gap-6 rounded-2xl border border-border bg-card p-6 shadow-2xs lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-2.5">
            <span className="inline-block text-[11px] font-bold uppercase tracking-[0.12em] text-[#0d9488]">
              Assignment · {assignment.course.title}
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {assignment.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              {assignment.module ? assignment.module.title : "Course-wide assignment"}
              {assignment.lesson ? ` · ${assignment.lesson.title}` : ""}
            </p>
          </div>
          <aside className="flex flex-col gap-2.5 rounded-xl border border-border bg-secondary/40 p-4 text-sm">
            <strong className="text-xl font-bold text-foreground">{assignment.maxScore} points</strong>
            <p className="text-xs text-muted-foreground">Passing score: {assignment.passingScore}</p>
            <p className="text-xs text-muted-foreground">{assignment.dueAt ? `Due ${assignment.dueAt.toLocaleString()}` : "No fixed due date"}</p>
            <p className="text-xs text-muted-foreground">Attempts: {latest?.attemptNumber ?? 0}/{assignment.maxAttempts}</p>
            <Link className="public-secondary-button h-9 rounded-lg px-3 text-xs" href={`/courses/${assignment.course.slug}`}>Course overview</Link>
            {assignment.lesson ? <Link className="public-secondary-button h-9 rounded-lg px-3 text-xs" href={`/courses/${assignment.course.slug}/learn/${assignment.lesson.id}`}>Back to lesson</Link> : null}
          </aside>
        </section>

        {query.error ? <div className="form-alert error">{query.error}</div> : null}
        {query.success ? <div className="form-alert success">{query.success}</div> : null}

        <section className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)]">
          <article className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-2xs">
            <h2 className="text-lg font-bold text-foreground">Instructions</h2>
            <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
              {assignment.description.split("\n").map((paragraph, index) => (
                <p key={`${index}-${paragraph.slice(0, 40)}`}>{paragraph}</p>
              ))}
            </div>
            <h2 className="text-lg font-bold text-foreground">Submission methods</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {assignment.allowText ? <li>Text response</li> : null}
              {assignment.allowFile ? <li>TXT, Markdown, PDF, ZIP or DOCX file · maximum 10 MB</li> : null}
              <li>{assignment.isRequired ? "Required assignment" : "Optional assignment"}</li>
            </ul>

            {canSubmit ? (
              <form action={`/api/learning/assignments/${assignment.id}/submit`} className="panel-form" encType="multipart/form-data" method="post">
                <input name="returnTo" type="hidden" value={`/courses/${slug}/assignments/${assignment.id}`} />
                {assignment.allowText ? <label>Your response<textarea maxLength={12000} name="textContent" placeholder="Explain your work, commands, findings, or links." rows={10} /></label> : null}
                {assignment.allowFile ? <label>Attach evidence<input accept=".txt,.md,.pdf,.zip,.docx,text/plain,text/markdown,application/pdf,application/zip,application/vnd.openxmlformats-officedocument.wordprocessingml.document" name="submissionFile" type="file" /><small>Maximum 10 MB. Do not upload passwords, private keys, tokens, or production secrets.</small></label> : null}
                <button className="public-primary-button h-10 rounded-xl px-5 text-sm" type="submit">Submit assignment</button>
              </form>
            ) : passed ? <div className="form-alert success">Assignment reviewed and passed.</div> : awaitingReview ? <div className="form-alert success">Your latest attempt is waiting for instructor review.</div> : <div className="form-alert error">No additional submission attempts are available.</div>}
          </article>

          <aside className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-2xs">
            <h2 className="text-lg font-bold text-foreground">Submission history</h2>
            <div className="space-y-3">
              {submissions.map((submission) => (
                <div className="space-y-1.5 rounded-xl border border-border bg-secondary/30 p-3.5 text-xs" key={submission.id}>
                  <strong className="block text-sm font-semibold text-foreground">Attempt #{submission.attemptNumber}</strong>
                  <span className="block text-muted-foreground">{submission.submittedAt.toLocaleString()} · {submission.isLate ? "Late" : "On time"}</span>
                  <StatusBadge tone={statusTone(submission.status)}>{submission.status}</StatusBadge>
                  {submission.score !== null ? <span className="block font-medium text-foreground">Score: {submission.score}/{assignment.maxScore}</span> : null}
                  {submission.feedback ? <p className="text-muted-foreground">{submission.feedback}</p> : null}
                  {submission.file ? <Link className="block font-medium text-teal-700 underline dark:text-teal-400" href={`/api/learning/assignments/submissions/${submission.id}/file`}>{submission.file.fileName} · {Math.max(1, Math.round(submission.file.fileSize / 1024))} KB</Link> : null}
                  {submission.textContent ? <details><summary className="cursor-pointer font-medium text-foreground">Submitted text</summary><p className="mt-1 whitespace-pre-line text-muted-foreground">{submission.textContent}</p></details> : null}
                </div>
              ))}
              {!submissions.length ? <p className="text-sm text-muted-foreground">No submission yet.</p> : null}
            </div>
          </aside>
        </section>
      </main>
    </PublicShell>
  );
}
