import Link from "next/link";
import type { Prisma, ReviewStatus } from "@/generated/prisma/client";
import { CommerceFilterPills, CommercePageHero } from "@/components/commerce/commerce-ui";
import {
  EmptyState,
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
    db.productReview.aggregate({
      where: { status: "PUBLISHED" },
      _avg: { rating: true },
      _count: { _all: true },
    }),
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
  const totalCount = statusCounts.reduce((sum, item) => sum + item._count._all, 0);
  const pageStart = filteredCount ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const pageEnd = Math.min(currentPage * PAGE_SIZE, filteredCount);
  const averageRating = publishedRating._avg.rating ? publishedRating._avg.rating.toFixed(1) : "—";

  const filterHref = (nextStatus: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (nextStatus) params.set("status", nextStatus);
    if (rating) params.set("rating", String(rating));
    const search = params.toString();
    return `/admin/commerce/reviews${search ? `?${search}` : ""}`;
  };

  return (
    <div className="admin-page commerce-review-admin-page space-y-5 pb-8">
      <CommercePageHero>
        <PageHeader
          actions={
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
              href="/admin/commerce/products"
            >
              View products
            </Link>
          }
          breadcrumbs={[
            { label: "Admin", href: "/admin" },
            { label: "Commerce", href: "/admin/commerce/products" },
            { label: "Reviews" },
          ]}
          description="Moderate verified delivered-order reviews with searchable, auditable status controls."
          eyebrow="Trust"
          title="Product reviews"
        />
      </CommercePageHero>

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <div className="metric-grid metric-grid-four commerce-review-metrics">
        <MetricCard
          helper="Needs moderation"
          icon="activity"
          label="Pending"
          tone="warning"
          value={String(counts.get("PENDING") ?? 0)}
        />
        <MetricCard
          helper="Visible publicly"
          icon="check"
          label="Published"
          tone="success"
          value={String(counts.get("PUBLISHED") ?? 0)}
        />
        <MetricCard
          helper="Hidden from public"
          icon="shield"
          label="Rejected"
          tone="neutral"
          value={String(counts.get("REJECTED") ?? 0)}
        />
        <MetricCard
          helper={`${publishedRating._count._all} published review(s)`}
          icon="reports"
          label="Average rating"
          tone="commerce"
          value={`${averageRating}${averageRating === "—" ? "" : " / 5"}`}
        />
      </div>

      <SectionCard
        className="commerce-review-moderation-card"
        description="Search by product, customer, order, title, or review text. Filters apply automatically."
        title="Moderation queue"
      >
        <div className="mb-3 space-y-3 px-4 pt-3 sm:px-5">
          <CommerceFilterPills
            ariaLabel="Review moderation filters"
            items={[
              { key: "", label: "All", href: filterHref(""), active: !status, count: totalCount },
              {
                key: "PENDING",
                label: "Pending",
                href: filterHref("PENDING"),
                active: status === "PENDING",
                count: counts.get("PENDING") ?? 0,
                dotColor: "amber",
              },
              {
                key: "PUBLISHED",
                label: "Published",
                href: filterHref("PUBLISHED"),
                active: status === "PUBLISHED",
                count: counts.get("PUBLISHED") ?? 0,
                dotColor: "emerald",
              },
              {
                key: "REJECTED",
                label: "Rejected",
                href: filterHref("REJECTED"),
                active: status === "REJECTED",
                count: counts.get("REJECTED") ?? 0,
                dotColor: "rose",
              },
            ]}
          />

          <ManagementSearch
            action="/admin/commerce/reviews"
            filterCount={2}
            hasActiveFilters={Boolean(status || rating)}
            placeholder="Search product, customer, order or review"
            query={q}
            resultLabel={filteredCount ? `${pageStart}-${pageEnd} of ${filteredCount}` : "0 results"}
          >
            <select
              aria-label="Filter reviews by status"
              className="management-filter-control"
              defaultValue={status}
              name="status"
            >
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="PUBLISHED">Published</option>
              <option value="REJECTED">Rejected</option>
            </select>
            <select
              aria-label="Filter reviews by rating"
              className="management-filter-control"
              defaultValue={rating ? String(rating) : ""}
              name="rating"
            >
              <option value="">All ratings</option>
              <option value="5">5 stars</option>
              <option value="4">4 stars</option>
              <option value="3">3 stars</option>
              <option value="2">2 stars</option>
              <option value="1">1 star</option>
            </select>
          </ManagementSearch>
        </div>

        {reviews.length ? (
          <div className="commerce-review-admin-list space-y-3">
            {reviews.map((review) => (
              <article
                className="commerce-review-admin-card rounded-xl border border-border/85 bg-card transition hover:border-emerald-300/70"
                key={review.id}
              >
                <div className="commerce-review-copy space-y-1.5">
                  <div className="commerce-review-heading-row flex flex-wrap items-center gap-2">
                    <span
                      aria-label={`${review.rating} out of 5 stars`}
                      className="commerce-review-stars inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                    >
                      <strong>{"★".repeat(review.rating)}</strong>
                      <span className="opacity-40">{"☆".repeat(Math.max(0, 5 - review.rating))}</span>
                      <span className="ml-0.5 font-mono text-[11px]">{review.rating}.0</span>
                    </span>
                    <StatusBadge tone={reviewTone(review.status)}>{review.status}</StatusBadge>
                  </div>
                  <Link
                    className="commerce-review-product inline-block text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                    href={`/admin/commerce/products?q=${encodeURIComponent(review.product.name)}`}
                  >
                    {review.product.name}
                  </Link>
                  <h3 className="text-[15px] font-bold text-foreground">
                    {review.title || "Untitled review"}
                  </h3>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">
                    {review.body || "No written review was provided."}
                  </p>
                  <div className="commerce-review-meta flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-muted-foreground">
                    <span className="font-semibold text-foreground">{review.user.name}</span>
                    <span aria-hidden="true">·</span>
                    <Link
                      className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-foreground hover:bg-emerald-50 hover:text-emerald-800"
                      href={`/admin/commerce/orders?q=${encodeURIComponent(review.order.code)}`}
                    >
                      {review.order.code}
                    </Link>
                    <span aria-hidden="true">·</span>
                    <time dateTime={review.createdAt.toISOString()}>
                      {review.createdAt.toLocaleDateString("en-BD")}
                    </time>
                    {review.moderatedAt ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Moderated {review.moderatedAt.toLocaleDateString("en-BD")}</span>
                      </>
                    ) : null}
                  </div>
                </div>

                <form
                  action={`/api/admin/commerce/reviews/${review.id}`}
                  className="commerce-review-moderation-form"
                  method="post"
                >
                  <label>
                    <span>Status</span>
                    <select defaultValue={review.status} name="status">
                      <option value="PENDING">PENDING</option>
                      <option value="PUBLISHED">PUBLISHED</option>
                      <option value="REJECTED">REJECTED</option>
                    </select>
                  </label>
                  <button className="ui-button ui-button-primary" style={{ backgroundColor: "#047857", color: "#ffffff" }} type="submit">Save</button>
                </form>
              </article>
            ))}
          </div>
        ) : (
          <div className="p-6">
            <EmptyState
              description="No reviews match the current filters."
              icon="activity"
              title="No reviews found"
            />
          </div>
        )}

        {totalPages > 1 ? (
          <nav aria-label="Review pages" className="commerce-pagination px-5 pb-4">
            <span>
              Page {currentPage} of {totalPages}
            </span>
            <div>
              {currentPage > 1 ? (
                <Link
                  className="ui-button ui-button-secondary"
                  href={pageHref({ ...query, q, status, rating: rating ? String(rating) : undefined }, currentPage - 1)}
                >
                  Previous
                </Link>
              ) : null}
              {currentPage < totalPages ? (
                <Link
                  className="ui-button ui-button-secondary"
                  href={pageHref({ ...query, q, status, rating: rating ? String(rating) : undefined }, currentPage + 1)}
                >
                  Next
                </Link>
              ) : null}
            </div>
          </nav>
        ) : null}
      </SectionCard>
    </div>
  );
}
