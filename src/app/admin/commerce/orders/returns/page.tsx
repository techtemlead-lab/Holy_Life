import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CommerceFilterPills, CommercePageHero } from "@/components/commerce/commerce-ui";
import {
  EmptyState,
  ManagementSearch,
  MetricCard,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  await requirePermission("commerce.orders.refund.approve", "/admin/commerce/orders/returns");
  const query = await searchParams;
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = ["REQUESTED", "APPROVED", "COMPLETED", "REJECTED"].includes(query.status ?? "")
    ? query.status ?? ""
    : "";

  const [rawRefunds, statusCounts, completedAgg] = await Promise.all([
    db.refundRequest.findMany({
      where: q
        ? {
            OR: [
              { order: { code: { contains: q, mode: "insensitive" } } },
              { user: { name: { contains: q, mode: "insensitive" } } },
              { user: { email: { contains: q, mode: "insensitive" } } },
              { user: { phone: { contains: q } } },
              { reason: { contains: q, mode: "insensitive" } },
            ],
          }
        : undefined,
      include: {
        order: true,
        user: { select: { name: true, email: true, phone: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    }),
    db.refundRequest.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    db.refundRequest.aggregate({
      where: { status: "COMPLETED" },
      _sum: { amount: true },
    }),
  ]);

  const counts = new Map(statusCounts.map((row) => [row.status, row._count._all]));
  const totalCount = statusCounts.reduce((sum, row) => sum + row._count._all, 0);
  const pendingReview = (counts.get("REQUESTED") ?? 0) + (counts.get("APPROVED") ?? 0);
  const completedCount = counts.get("COMPLETED") ?? 0;
  const refundedTotal = Number(completedAgg._sum.amount ?? 0);

  const refunds = rawRefunds.filter((item) => !status || item.status === status);

  const filterHref = (nextStatus: string) => {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    if (nextStatus) qs.set("status", nextStatus);
    return qs.toString()
      ? `/admin/commerce/orders/returns?${qs.toString()}`
      : "/admin/commerce/orders/returns";
  };

  return (
    <div className="admin-page space-y-5 pb-8">
      <CommercePageHero>
        <PageHeader
          actions={
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
              href="/admin/commerce/orders"
            >
              All orders
            </Link>
          }
          breadcrumbs={[
            { label: "Admin", href: "/admin" },
            { label: "Orders", href: "/admin/commerce/orders" },
            { label: "Returns & refunds" },
          ]}
          description="Review customer return requests and issue audited refunds bounded by captured order amounts."
          eyebrow="Returns"
          title="Refund requests"
        />
      </CommercePageHero>

      <div className="metric-grid metric-grid-four">
        <MetricCard
          helper="All time"
          icon="package"
          label="Total requests"
          tone="commerce"
          value={String(totalCount)}
        />
        <MetricCard
          helper="Requested or approved"
          icon="activity"
          label="Pending review"
          tone={pendingReview > 0 ? "warning" : "success"}
          value={String(pendingReview)}
        />
        <MetricCard
          helper="Refund settled"
          icon="check"
          label="Completed"
          tone="success"
          value={String(completedCount)}
        />
        <MetricCard
          helper="Settled payouts"
          icon="reports"
          label="Refunded total"
          tone="neutral"
          value={formatMoney(refundedTotal)}
        />
      </div>

      <SectionCard
        description={`${refunds.length} matching refund request${refunds.length === 1 ? "" : "s"}`}
        title="Requests"
      >
        <div className="mb-4 space-y-3">
          <CommerceFilterPills
            ariaLabel="Refund status filters"
            items={[
              { key: "", label: "All", href: filterHref(""), active: !status, count: totalCount },
              {
                key: "REQUESTED",
                label: "Requested",
                href: filterHref("REQUESTED"),
                active: status === "REQUESTED",
                count: counts.get("REQUESTED") ?? 0,
                dotColor: "amber",
              },
              {
                key: "APPROVED",
                label: "Approved",
                href: filterHref("APPROVED"),
                active: status === "APPROVED",
                count: counts.get("APPROVED") ?? 0,
                dotColor: "sky",
              },
              {
                key: "COMPLETED",
                label: "Completed",
                href: filterHref("COMPLETED"),
                active: status === "COMPLETED",
                count: completedCount,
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
            action="/admin/commerce/orders/returns"
            filterCount={1}
            hasActiveFilters={Boolean(status)}
            placeholder="Search order code, customer, phone or reason"
            query={q}
            resultLabel={`${refunds.length} shown`}
          >
            <select
              aria-label="Filter refund requests by status"
              className="management-filter-control"
              defaultValue={status}
              name="status"
            >
              <option value="">All statuses</option>
              <option value="REQUESTED">Requested</option>
              <option value="APPROVED">Approved</option>
              <option value="COMPLETED">Completed</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </ManagementSearch>
        </div>

        {refunds.length ? (
          <div className="data-table-wrap overflow-hidden rounded-xl border border-border/80">
            <Table className="data-table">
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent">
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {refunds.map((refund) => (
                  <TableRow className="transition-colors hover:bg-muted/25" key={refund.id}>
                    <TableCell>
                      <Link
                        className="block font-mono text-xs font-bold text-foreground hover:text-emerald-700 hover:underline dark:hover:text-emerald-300"
                        href={`/admin/commerce/orders/${refund.orderId}`}
                      >
                        {refund.order.code}
                      </Link>
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">
                        {refund.createdAt.toLocaleString("en-BD")}
                      </span>
                    </TableCell>
                    <TableCell>
                      <strong className="block text-[13px] font-semibold text-foreground">
                        {refund.user.name}
                      </strong>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {refund.user.email ?? refund.user.phone ?? "—"}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-[260px]">
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {refund.reason || "No reason provided"}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <strong className="block font-bold tabular-nums text-foreground">
                        {formatMoney(refund.amount.toString())}
                      </strong>
                      <span className="text-[11px] tabular-nums text-muted-foreground">
                        of {formatMoney(refund.order.grandTotal.toString())}
                      </span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        tone={
                          refund.status === "COMPLETED"
                            ? "success"
                            : refund.status === "REJECTED"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {refund.status}
                      </StatusBadge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                        href={`/admin/commerce/orders/${refund.orderId}`}
                      >
                        <span>Review order</span>
                        <ArrowRight className="size-3" />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState
            description="No refund requests match your current filters."
            icon="cart"
            title="No refund requests"
          />
        )}
      </SectionCard>
    </div>
  );
}
