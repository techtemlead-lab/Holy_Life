import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

function localInputValue(value: Date | null): string {
  return value ? value.toISOString().slice(0, 16) : "";
}

function submissionTone(status: string) {
  if (status === "REVIEWED") return "success" as const;
  if (status === "NEEDS_REVISION") return "warning" as const;
  return "info" as const;
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ assignmentId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  await requirePermission("learning.assessments.assignment.manage", "/admin/learning/assignments");
  const [{ assignmentId }, query] = await Promise.all([params, searchParams]);
  const assignment = await db.courseAssignment.findUnique({
    where: { id: assignmentId },
    include: {
      course: { select: { id: true, title: true } },
      module: { select: { id: true, title: true } },
      lesson: { select: { id: true, title: true } },
      submissions: {
        include: {
          user: { select: { name: true, email: true, phone: true } },
          file: { select: { id: true, fileName: true, fileSize: true } },
          reviewedBy: { select: { name: true } },
        },
        orderBy: [{ submittedAt: "desc" }, { attemptNumber: "desc" }],
        take: 300,
      },
    },
  });
  if (!assignment) notFound();

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="Learning"
        title={assignment.title}
        description={`${assignment.course.title}${assignment.module ? ` · ${assignment.module.title}` : ""}`}
        actions={<StatusBadge tone={assignment.status === "PUBLISHED" ? "success" : assignment.status === "ARCHIVED" ? "neutral" : "warning"}>{assignment.status}</StatusBadge>}
        breadcrumbs={[{ label: "Assignments", href: "/admin/learning/assignments" }, { label: assignment.title }]}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <SectionCard title="Assignment configuration" description="Archive instead of deleting to preserve submission and grading history.">
        <form action={`/api/admin/learning/assignments/${assignment.id}`} className="panel-form" method="post">
          <input name="intent" type="hidden" value="details" />
          <div className="form-grid two">
            <label className="span-2">Title<input defaultValue={assignment.title} maxLength={180} name="title" required /></label>
            <label className="span-2">Instructions<textarea defaultValue={assignment.description} maxLength={12000} name="description" required rows={8} /></label>
            <label>Due date<input defaultValue={localInputValue(assignment.dueAt)} name="dueAt" type="datetime-local" /></label>
            <label>Position<input defaultValue={assignment.position} min="0" name="position" type="number" /></label>
            <label>Maximum score<input defaultValue={assignment.maxScore} min="1" max="1000" name="maxScore" type="number" /></label>
            <label>Passing score<input defaultValue={assignment.passingScore} min="0" max="1000" name="passingScore" type="number" /></label>
            <label>Maximum attempts<input defaultValue={assignment.maxAttempts} min="1" max="20" name="maxAttempts" type="number" /></label>
            <label>Required<select defaultValue={assignment.isRequired ? "true" : "false"} name="isRequired"><option value="true">Required</option><option value="false">Optional</option></select></label>
            <label>Text submission<select defaultValue={assignment.allowText ? "true" : "false"} name="allowText"><option value="true">Allowed</option><option value="false">Disabled</option></select></label>
            <label>File submission<select defaultValue={assignment.allowFile ? "true" : "false"} name="allowFile"><option value="true">Allowed</option><option value="false">Disabled</option></select></label>
          </div>
          <button className="ui-button ui-button-primary" type="submit">Save assignment</button>
        </form>
        <form action={`/api/admin/learning/assignments/${assignment.id}`} className="inline-form" method="post">
          <input name="intent" type="hidden" value="status" />
          <select defaultValue={assignment.status} name="status">
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </select>
          <button className="ui-button ui-button-secondary" type="submit">Update status</button>
        </form>
      </SectionCard>

      <SectionCard title="Student submissions" description={`${assignment.submissions.length} recent submission attempt(s).`}>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>Student</th><th>Attempt</th><th>Submission</th><th>Status</th><th>Review</th></tr></thead>
            <tbody>
              {assignment.submissions.map((submission) => (
                <tr key={submission.id}>
                  <td><strong>{submission.user.name}</strong><span>{submission.user.email ?? submission.user.phone ?? "Member"}</span></td>
                  <td>#{submission.attemptNumber}<span>{submission.isLate ? "Late" : "On time"}</span></td>
                  <td>
                    {submission.textContent ? <details><summary>View text</summary><p>{submission.textContent}</p></details> : null}
                    {submission.file ? <Link href={`/api/learning/assignments/submissions/${submission.id}/file`}>{submission.file.fileName} · {Math.max(1, Math.round(submission.file.fileSize / 1024))} KB</Link> : null}
                    {!submission.textContent && !submission.file ? "No content" : null}
                  </td>
                  <td><StatusBadge tone={submissionTone(submission.status)}>{submission.status}</StatusBadge>{submission.score !== null ? <span>{submission.score}/{assignment.maxScore}</span> : null}</td>
                  <td>
                    <form action={`/api/admin/learning/assignments/submissions/${submission.id}/review`} className="panel-form" method="post">
                      <input defaultValue={submission.score ?? ""} max={assignment.maxScore} min="0" name="score" placeholder={`0-${assignment.maxScore}`} required type="number" />
                      <textarea defaultValue={submission.feedback ?? ""} maxLength={4000} name="feedback" placeholder="Feedback" rows={3} />
                      <select defaultValue={submission.status === "NEEDS_REVISION" ? "NEEDS_REVISION" : "REVIEWED"} name="reviewStatus">
                        <option value="REVIEWED">Reviewed</option>
                        <option value="NEEDS_REVISION">Needs revision</option>
                      </select>
                      <button className="ui-button ui-button-primary" type="submit">Save review</button>
                    </form>
                    {submission.reviewedAt ? <small>Reviewed {submission.reviewedAt.toLocaleString()} {submission.reviewedBy ? `by ${submission.reviewedBy.name}` : ""}</small> : null}
                  </td>
                </tr>
              ))}
              {!assignment.submissions.length ? <tr><td colSpan={5}>No submissions yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
