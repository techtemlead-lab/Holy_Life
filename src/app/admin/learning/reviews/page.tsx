import { Star } from "lucide-react";
import { ManagementSearch, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; courseId?: string; success?: string; error?: string }>;
}) {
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
        ...(q
          ? {
              OR: [
                { user: { name: { contains: q, mode: "insensitive" } } },
                { user: { email: { contains: q, mode: "insensitive" } } },
                { course: { title: { contains: q, mode: "insensitive" } } },
                { title: { contains: q, mode: "insensitive" } },
                { comment: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        course: true,
        user: { select: { name: true, email: true } },
        moderatedBy: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    db.course.findMany({
      where: { status: { not: "ARCHIVED" } },
      select: { id: true, title: true },
      orderBy: { title: "asc" },
    }),
    db.courseReview.count({ where: { status: "PENDING" } }),
  ]);

  return (
    <div className="admin-page space-y-6">
      <PageHeader
        eyebrow="Learning"
        title="Course reviews"
        description={`${pendingCount} pending review${pendingCount === 1 ? "" : "s"} · Publish, reject, or return a review to pending without deleting student feedback.`}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <SectionCard
        title="Review moderation"
        description={`${reviews.length} review record${reviews.length === 1 ? "" : "s"}`}
      >
        <ManagementSearch
          action="/admin/learning/reviews"
          filterCount={2}
          hasActiveFilters={Boolean(status || courseId)}
          placeholder="Search student, course or review text"
          query={q}
          resultLabel={`${reviews.length} shown`}
        >
          <select aria-label="Filter reviews by status" className="management-filter-control" defaultValue={status} name="status">
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="PUBLISHED">Published</option>
            <option value="REJECTED">Rejected</option>
          </select>
          <select aria-label="Filter reviews by course" className="management-filter-control" defaultValue={courseId} name="courseId">
            <option value="">All courses</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </ManagementSearch>

        <div className="mt-4 overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-secondary/45 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Rating</th>
                <th className="px-4 py-3">Feedback</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Moderation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 bg-card">
              {reviews.map((item) => (
                <tr className="transition-colors hover:bg-secondary/25" key={item.id}>
                  <td className="px-4 py-3">
                    <strong className="block text-xs font-semibold text-foreground">{item.user.name}</strong>
                    <span className="text-[11px] text-muted-foreground">{item.user.email}</span>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-foreground">{item.course.title}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                      <Star className="size-3 fill-amber-500 text-amber-500" />
                      {item.rating}/5
                    </span>
                  </td>
                  <td className="max-w-xs px-4 py-3">
                    <strong className="block text-xs font-semibold text-foreground">
                      {item.title ?? "Student review"}
                    </strong>
                    <span className="line-clamp-2 text-[11px] text-muted-foreground">
                      {item.comment ?? "No written comment"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge tone={item.status === "PUBLISHED" ? "success" : item.status === "REJECTED" ? "danger" : "warning"}>
                      {item.status}
                    </StatusBadge>
                    {item.moderatedBy ? (
                      <span className="mt-1 block text-[10px] text-muted-foreground">
                        by {item.moderatedBy.name}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <form action={`/api/admin/learning/reviews/${item.id}`} className="flex items-center gap-1.5" method="post">
                      <select className="h-8 rounded-lg border border-border bg-card px-2 text-xs" defaultValue={item.status} name="status">
                        <option value="PENDING">Pending</option>
                        <option value="PUBLISHED">Publish</option>
                        <option value="REJECTED">Reject</option>
                      </select>
                      <button className="h-8 rounded-lg border border-border bg-secondary px-2.5 text-xs font-medium hover:bg-secondary/80" type="submit">
                        Update
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
              {!reviews.length ? (
                <tr>
                  <td className="px-4 py-8 text-center text-xs text-muted-foreground" colSpan={6}>
                    No reviews match the current filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
