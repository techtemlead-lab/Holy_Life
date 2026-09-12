import { ManagementSearch, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; courseId?: string; success?: string; error?: string }> }) {
  await requirePermission("learning.courses.course.edit", "/admin/learning/reviews");
  const query = await searchParams;
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = ["PENDING", "PUBLISHED", "REJECTED"].includes(query.status ?? "") ? query.status ?? "" : "";
  const courseId = query.courseId ?? "";
  const [reviews, courses, pendingCount] = await Promise.all([
    db.courseReview.findMany({
      where: {
        ...(status ? { status: status as "PENDING" | "PUBLISHED" | "REJECTED" } : {}),
        ...(courseId ? { courseId } : {}),
        ...(q ? { OR: [
          { user: { name: { contains: q, mode: "insensitive" } } },
          { user: { email: { contains: q, mode: "insensitive" } } },
          { course: { title: { contains: q, mode: "insensitive" } } },
          { title: { contains: q, mode: "insensitive" } },
          { comment: { contains: q, mode: "insensitive" } },
        ] } : {}),
      },
      include: { course: true, user: { select: { name: true, email: true } }, moderatedBy: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    db.course.findMany({ where: { status: { not: "ARCHIVED" } }, select: { id: true, title: true }, orderBy: { title: "asc" } }),
    db.courseReview.count({ where: { status: "PENDING" } }),
  ]);

  return <div className="admin-page">
    <PageHeader eyebrow="Learning" title="Course reviews" description={`${pendingCount} pending review${pendingCount === 1 ? "" : "s"} · Publish, reject, or return a review to pending without deleting student feedback.`} />
    {query.error ? <div className="form-alert error">{query.error}</div> : null}
    {query.success ? <div className="form-alert success">{query.success}</div> : null}
    <SectionCard title="Review moderation" description={`${reviews.length} review record${reviews.length === 1 ? "" : "s"}`}>
      <ManagementSearch action="/admin/learning/reviews" filterCount={2} hasActiveFilters={Boolean(status || courseId)} placeholder="Search student, course or review text" query={q} resultLabel={`${reviews.length} shown`}>
        <select aria-label="Filter reviews by status" className="management-filter-control" defaultValue={status} name="status"><option value="">All statuses</option><option value="PENDING">Pending</option><option value="PUBLISHED">Published</option><option value="REJECTED">Rejected</option></select>
        <select aria-label="Filter reviews by course" className="management-filter-control" defaultValue={courseId} name="courseId"><option value="">All courses</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select>
      </ManagementSearch>
      <div className="data-table-wrap"><table className="data-table"><thead><tr><th>Student</th><th>Course</th><th>Rating</th><th>Feedback</th><th>Status</th><th>Moderation</th></tr></thead><tbody>{reviews.map((item) => <tr key={item.id}><td><strong>{item.user.name}</strong><span>{item.user.email}</span></td><td>{item.course.title}</td><td>{item.rating}/5</td><td><strong>{item.title ?? "Student review"}</strong><span>{item.comment ?? "No written comment"}</span></td><td><StatusBadge tone={item.status === "PUBLISHED" ? "success" : item.status === "REJECTED" ? "danger" : "warning"}>{item.status}</StatusBadge>{item.moderatedBy ? <span>{item.moderatedBy.name}</span> : null}</td><td><form action={`/api/admin/learning/reviews/${item.id}`} className="inline-form" method="post"><select defaultValue={item.status} name="status"><option value="PENDING">Pending</option><option value="PUBLISHED">Publish</option><option value="REJECTED">Reject</option></select><button className="ui-button ui-button-secondary" type="submit">Update</button></form></td></tr>)}{!reviews.length ? <tr><td colSpan={6}>No reviews match the current filters.</td></tr> : null}</tbody></table></div>
    </SectionCard>
  </div>;
}
