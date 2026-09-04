import Link from "next/link";
import type { Prisma, ReviewStatus } from "@/generated/prisma/client";
import {
  ManagementSearch,
  MetricCard,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

type ReviewQuery = {
  error?: string;
  success?: string;
  q?: string;
  status?: string;
  rating?: string;
  page?: string;
};

function reviewTone(status: ReviewStatus): "success" | "danger" | "warning" {
  if (status === "PUBLISHED") return "success";
  if (status === "REJECTED") return "danger";
  return "warning";
}

function pageHref(query: ReviewQuery, page: number): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.status) params.set("status", query.status);
  if (query.rating) params.set("rating", query.rating);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return `/admin/commerce/reviews${search ? `?${search}` : ""}`;
}

export default async function Page({ searchParams }: { searchParams: Promise<ReviewQuery> }) {
  await requirePermission("commerce.catalog.product.edit", "/admin/commerce/reviews");

  const query = await searchParams;
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = ["PENDING", "PUBLISHED", "REJECTED"].includes(query.status ?? "") ? query.status ?? "" : "";
  const rating = ["1", "2", "3", "4", "5"].includes(query.rating ?? "") ? Number(query.rating) : null;
  const requestedPage = Number.parseInt(query.page ?? "1", 10);
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const where: Prisma.ProductReviewWhereInput = {
    ...(status ? { status: status as ReviewStatus } : {}),
    ...(rating ? { rating } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { body: { contains: q, mode: "insensitive" } },
            { product: { is: { name: { contains: q, mode: "insensitive" } } } },
            { user: { is: { name: { contains: q, mode: "insensitive" } } } },
            { order: { is: { code: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };

  const [filteredCount, statusCounts, publishedRating] = await Promise.all([
    db.productReview.count({ where }),
    db.productReview.groupBy({ by: ["status"], _count: { _all: true } }),
    db.productReview.aggregate({ where: { status: "PUBLISHED" }, _avg: { rating: true }, _count: { _all: true } }),
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredCount / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const reviews = await db.productReview.findMany({
    where,
    include: {
      product: { select: { name: true, slug: true } },
      user: { select: { name: true } },
      order: { select: { code: true } },
    },
    orderBy: { createdAt: "desc" },
    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const counts = new Map(statusCounts.map((item) => [item.status, item._count._all]));
  const pageStart = filteredCount ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const pageEnd = Math.min(currentPage * PAGE_SIZE, filteredCount);
  const averageRating = publishedRating._avg.rating ? publishedRating._avg.rating.toFixed(1) : "—";

  return (
    <div className="admin-page commerce-review-admin-page">
      <PageHeader
        eyebrow="Trust"
        title="Product reviews"
        description="Moderate verified delivered-order reviews with searchable, auditable status controls."
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <div className="metric-grid metric-grid-four commerce-review-metrics">
        <MetricCard icon="activity" label="Pending" value={String(counts.get("PENDING") ?? 0)} helper="Needs moderation" tone="warning" />
        <MetricCard icon="check" label="Published" value={String(counts.get("PUBLISHED") ?? 0)} helper="Visible publicly" tone="success" />
        <MetricCard icon="shield" label="Rejected" value={String(counts.get("REJECTED") ?? 0)} helper="Hidden from public" tone="neutral" />
        <MetricCard icon="reports" label="Average rating" value={`${averageRating}${averageRating === "—" ? "" : " / 5"}`} helper={`${publishedRating._count._all} published review(s)`} tone="commerce" />
      </div>

      <SectionCard
        className="commerce-review-moderation-card"
        description="Search by product, customer, order, title, or review text. Filters apply automatically."
        title="Moderation queue"
      >
        <ManagementSearch
          action="/admin/commerce/reviews"
          filterCount={2}
          hasActiveFilters={Boolean(status || rating)}
          placeholder="Search product, customer, order or review"
          query={q}
          resultLabel={filteredCount ? `${pageStart}-${pageEnd} of ${filteredCount}` : "0 results"}
        >
          <select aria-label="Filter reviews by status" className="management-filter-control" defaultValue={status} name="status">
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="PUBLISHED">Published</option>
            <option value="REJECTED">Rejected</option>
          </select>
          <select aria-label="Filter reviews by rating" className="management-filter-control" defaultValue={rating ? String(rating) : ""} name="rating">
            <option value="">All ratings</option>
            <option value="5">5 stars</option>
            <option value="4">4 stars</option>
            <option value="3">3 stars</option>
            <option value="2">2 stars</option>
            <option value="1">1 star</option>
          </select>
        </ManagementSearch>

        {reviews.length ? (
          <div className="commerce-review-admin-list">
            {reviews.map((review) => (
              <article className="commerce-review-admin-card" key={review.id}>
                <div className="commerce-review-copy">
                  <div className="commerce-review-heading-row">
                    <span aria-label={`${review.rating} out of 5 stars`} className="commerce-review-stars">
                      <strong>{"★".repeat(review.rating)}</strong>{"☆".repeat(Math.max(0, 5 - review.rating))}
                    </span>
                    <StatusBadge tone={reviewTone(review.status)}>{review.status}</StatusBadge>
                  </div>
                  <strong className="commerce-review-product">{review.product.name}</strong>
                  <h3>{review.title || "Untitled review"}</h3>
                  <p>{review.body || "No written review was provided."}</p>
                  <div className="commerce-review-meta">
                    <span>{review.user.name}</span>
                    <span>{review.order.code}</span>
                    <time dateTime={review.createdAt.toISOString()}>{review.createdAt.toLocaleDateString("en-BD")}</time>
                    {review.moderatedAt ? <span>Moderated {review.moderatedAt.toLocaleDateString("en-BD")}</span> : null}
                  </div>
                </div>

                <form action={`/api/admin/commerce/reviews/${review.id}`} className="commerce-review-moderation-form" method="post">
                  <label>
                    <span>Moderation status</span>
                    <select name="status" defaultValue={review.status}>
                      <option value="PENDING">PENDING</option>
                      <option value="PUBLISHED">PUBLISHED</option>
                      <option value="REJECTED">REJECTED</option>
                    </select>
                  </label>
                  <button className="ui-button ui-button-primary" type="submit">Save status</button>
                </form>
              </article>
            ))}
          </div>
        ) : (
          <p className="commerce-management-empty">No reviews match the current filters.</p>
        )}

        {totalPages > 1 ? (
          <nav aria-label="Review pages" className="commerce-pagination">
            <span>Page {currentPage} of {totalPages}</span>
            <div>
              {currentPage > 1 ? <Link className="ui-button ui-button-secondary" href={pageHref({ ...query, q, status, rating: rating ? String(rating) : undefined }, currentPage - 1)}>Previous</Link> : null}
              {currentPage < totalPages ? <Link className="ui-button ui-button-secondary" href={pageHref({ ...query, q, status, rating: rating ? String(rating) : undefined }, currentPage + 1)}>Next</Link> : null}
            </div>
          </nav>
        ) : null}
      </SectionCard>
    </div>
  );
}
