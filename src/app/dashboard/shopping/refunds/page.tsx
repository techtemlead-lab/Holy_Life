import Link from "next/link";
import { MemberStatStrip } from "@/components/dashboard/member-ui";
import { ButtonLink, EmptyState, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireAuthenticatedSession("/dashboard/shopping/refunds");
  const refunds = await db.refundRequest.findMany({
    where: { userId: session.user.id },
    include: { order: true },
    orderBy: { createdAt: "desc" },
  });
  const completedCount = refunds.filter((item) => item.status === "COMPLETED").length;
  const openCount = refunds.filter((item) => item.status !== "COMPLETED" && item.status !== "REJECTED").length;

  return (
    <div className="space-y-6">
      <PageHeader
        actions={<Link className="ui-button ui-button-secondary" href="/dashboard/shopping/orders">Orders</Link>}
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Shopping" }, { label: "Refunds" }]}
        description="Track submitted refund decisions and completion."
        eyebrow="Shopping"
        title="Refund requests"
      />
      <MemberStatStrip
        ariaLabel="Refunds summary"
        items={[
          { label: "Total requests", value: String(refunds.length), helper: "Submitted requests", icon: "package", tone: "commerce" },
          { label: "Completed", value: String(completedCount), helper: "Refunded orders", icon: "check", tone: "success" },
          { label: "In review", value: String(openCount), helper: "Pending decision", icon: "activity", tone: openCount ? "warning" : "neutral" },
        ]}
      />
      <SectionCard title="Requests" description={`${refunds.length} refund request${refunds.length === 1 ? "" : "s"}.`}>
        {refunds.length ? (
          <div className="divide-y divide-border/70">
            {refunds.map((refund) => (
              <Link
                className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0 transition-colors hover:bg-secondary/35 sm:rounded-xl sm:px-2"
                href={`/dashboard/shopping/orders/detail?code=${encodeURIComponent(refund.order.code)}`}
                key={refund.id}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <strong className="block font-mono text-sm font-bold text-foreground">{refund.order.code}</strong>
                  <span className="block truncate text-xs text-muted-foreground">{refund.reason}</span>
                </div>
                <StatusBadge tone={refund.status === "COMPLETED" ? "success" : refund.status === "REJECTED" ? "danger" : "warning"}>
                  {refund.status}
                </StatusBadge>
                <strong className="shrink-0 text-sm font-bold tabular-nums text-foreground">{formatMoney(refund.amount.toString())}</strong>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            action={<ButtonLink href="/dashboard/shopping/orders" variant="secondary">View orders</ButtonLink>}
            description="Eligible delivered orders can be submitted from order details."
            icon="package"
            title="No refund requests"
          />
        )}
      </SectionCard>
    </div>
  );
}
