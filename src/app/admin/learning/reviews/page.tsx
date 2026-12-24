import { Star } from "lucide-react";
import { ManagementSearch, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

        <div className="data-table-wrap mt-4">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Student</TableHead>
                <TableHead>Course</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead>Feedback</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Moderation</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reviews.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <strong className="block text-xs font-semibold text-foreground">{item.user.name}</strong>
                    <span className="text-[11px] text-muted-foreground">{item.user.email}</span>
                  </TableCell>
                  <TableCell className="text-xs font-medium text-foreground">{item.course.title}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                      <Star className="size-3 fill-amber-500 text-amber-500" />
                      {item.rating}/5
                    </span>
                  </TableCell>
                  <TableCell className="max-w-xs">
                    <strong className="block text-xs font-semibold text-foreground">
                      {item.title ?? "Student review"}
                    </strong>
                    <span className="line-clamp-2 text-[11px] text-muted-foreground">
                      {item.comment ?? "No written comment"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge tone={item.status === "PUBLISHED" ? "success" : item.status === "REJECTED" ? "danger" : "warning"}>
                      {item.status}
                    </StatusBadge>
                    {item.moderatedBy ? (
                      <span className="mt-1 block text-[10px] text-muted-foreground">
                        by {item.moderatedBy.name}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <form action={`/api/admin/learning/reviews/${item.id}`} className="flex items-center gap-1.5" method="post">
                      <select className="h-8 rounded-lg border border-input bg-card px-2 text-xs text-foreground" defaultValue={item.status} name="status">
                        <option value="PENDING">Pending</option>
                        <option value="PUBLISHED">Publish</option>
                        <option value="REJECTED">Reject</option>
                      </select>
                      <button className="h-8 rounded-lg border border-border bg-secondary px-2.5 text-xs font-medium hover:bg-secondary/80" type="submit">
                        Update
                      </button>
                    </form>
                  </TableCell>
                </TableRow>
              ))}
              {!reviews.length ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell className="py-8 text-center text-xs text-muted-foreground" colSpan={6}>
                    No reviews match the current filters.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
