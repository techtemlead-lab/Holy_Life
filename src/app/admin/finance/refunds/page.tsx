import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAdminSession } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { COUNTER_PAYMENT_METHODS } from "@/lib/finance/clinic-rules";
import {
  getRefundPolicyConfig,
  listFinanceRefundRequests,
} from "@/lib/finance/clinic-service";

export const dynamic = "force-dynamic";

export default async function FinanceRefundsPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  const session = await requireAdminSession("/admin/finance/refunds");
  const canView =
    hasPermission(session.user, "system.finance.refund.manage") ||
    hasPermission(session.user, "system.finance.payment.refund") ||
    hasPermission(session.user, "system.finance.payment.view");
  if (!canView) redirect("/admin?error=permission-denied");

  const query = await searchParams;
  const canManage =
    hasPermission(session.user, "system.finance.refund.manage") ||
    hasPermission(session.user, "system.finance.payment.refund");

  const [policy, requests, paidAccounts] = await Promise.all([
    getRefundPolicyConfig(),
    listFinanceRefundRequests(80),
    db.paymentAccount.findMany({
      where: { paidAmount: { gt: 0 }, status: { in: ["PAID", "PARTIAL"] } },
      orderBy: { updatedAt: "desc" },
      take: 60,
      include: { user: { select: { name: true } } },
    }),
  ]);

  return (
    <div className="admin-page space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Finance", href: "/admin/finance" },
          { label: "Refunds" },
        ]}
        eyebrow="4. Cancellation & Refund Management"
        title="Refund policy & workflow tracker"
        description="Configure time-based cancellation refund rules and track every request through Requested → Approved → Refunded / Rejected with transaction references."
      />

      {query.success ? <div className="form-alert success">{query.success}</div> : null}
      {query.error ? <div className="form-alert error">{query.error}</div> : null}

      {/* Policy Config */}
      <SectionCard
        title="Cancellation & refund policy rules"
        description="Used automatically to calculate recommended refund amounts when a patient or doctor cancels."
      >
        <form action="/api/admin/finance/refunds" className="grid grid-cols-2 gap-3 md:grid-cols-6" method="post">
          <input name="intent" type="hidden" value="policy" />
          <label className="form-field">
            <span>Doctor cancel (%)</span>
            <input className="h-9 rounded-md border border-input bg-background px-2 text-xs tabular-nums" defaultValue={policy.doctorCancelRefundPercent} disabled={!canManage} max="100" min="0" name="doctorCancelRefundPercent" type="number" />
          </label>
          <label className="form-field">
            <span>Early window (hrs)</span>
            <input className="h-9 rounded-md border border-input bg-background px-2 text-xs tabular-nums" defaultValue={policy.earlyCancelHours} disabled={!canManage} min="0" name="earlyCancelHours" type="number" />
          </label>
          <label className="form-field">
            <span>Early refund (%)</span>
            <input className="h-9 rounded-md border border-input bg-background px-2 text-xs tabular-nums" defaultValue={policy.earlyCancelRefundPercent} disabled={!canManage} max="100" min="0" name="earlyCancelRefundPercent" type="number" />
          </label>
          <label className="form-field">
            <span>Late window (hrs)</span>
            <input className="h-9 rounded-md border border-input bg-background px-2 text-xs tabular-nums" defaultValue={policy.lateCancelHours} disabled={!canManage} min="0" name="lateCancelHours" type="number" />
          </label>
          <label className="form-field">
            <span>Late refund (%)</span>
            <input className="h-9 rounded-md border border-input bg-background px-2 text-xs tabular-nums" defaultValue={policy.lateCancelRefundPercent} disabled={!canManage} max="100" min="0" name="lateCancelRefundPercent" type="number" />
          </label>
          <label className="form-field">
            <span>No-show / cutoff (%)</span>
            <input className="h-9 rounded-md border border-input bg-background px-2 text-xs tabular-nums" defaultValue={policy.noShowRefundPercent} disabled={!canManage} max="100" min="0" name="noShowRefundPercent" type="number" />
          </label>
          {canManage ? (
            <div className="col-span-2 md:col-span-6">
              <button className="ui-button ui-button-primary !h-9 !px-4 !text-xs" type="submit">
                Save refund policy
              </button>
            </div>
          ) : null}
        </form>
      </SectionCard>

      {/* New Refund Request */}
      {canManage ? (
        <SectionCard title="Submit cancellation refund request" description="Policy automatically suggests the eligible refund amount based on cancellation party and hours remaining.">
          <form action="/api/admin/finance/refunds" className="grid grid-cols-1 gap-3 md:grid-cols-4" method="post">
            <input name="intent" type="hidden" value="request" />
            <label className="form-field md:col-span-2">
              <span>Paid account / appointment</span>
              <select className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" name="accountId" required>
                <option value="">Select paid account...</option>
                {paidAccounts.map((acc) => {
                  const net = Math.max(0, Number(acc.paidAmount) - Number(acc.refundedAmount));
                  return (
                    <option key={acc.id} value={acc.id}>
                      {acc.referenceCode} · {acc.user?.name ?? "Guest"} · Net paid {formatMoney(net, acc.currency)}
                    </option>
                  );
                })}
              </select>
            </label>
            <label className="form-field">
              <span>Cancelled by</span>
              <select className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" name="cancelledBy">
                <option value="PATIENT">Patient</option>
                <option value="DOCTOR">Doctor</option>
                <option value="ADMIN">Clinic / Admin</option>
              </select>
            </label>
            <label className="form-field">
              <span>Hours before visit (opt)</span>
              <input className="h-9 rounded-md border border-input bg-background px-2.5 text-xs tabular-nums" min="0" name="hoursBeforeAppointment" placeholder="Auto from schedule" type="number" />
            </label>
            <label className="form-field">
              <span>Override amount (opt)</span>
              <input className="h-9 rounded-md border border-input bg-background px-2.5 text-xs tabular-nums" min="0.01" name="requestedAmount" placeholder="Auto by policy" step="0.01" type="number" />
            </label>
            <label className="form-field md:col-span-2">
              <span>Reason</span>
              <input className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" name="reason" placeholder="Reason for cancellation & refund" required />
            </label>
            <div className="flex items-end">
              <button className="ui-button ui-button-primary !h-9 w-full !text-xs" type="submit">
                Create request
              </button>
            </div>
          </form>
        </SectionCard>
      ) : null}

      {/* Refund Requests Workflow Table */}
      <SectionCard title="Refund workflow queue" description={`${requests.length} refund request(s)`}>
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Code</TableHead>
                <TableHead>Reference &amp; Customer</TableHead>
                <TableHead>Policy / Reason</TableHead>
                <TableHead>Amounts</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Workflow Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((r) => (
                <TableRow key={r.id}>
                  <TableCell><strong>{r.code}</strong><span>{r.createdAt.toLocaleDateString("en-BD")}</span></TableCell>
                  <TableCell>
                    <strong>{r.account.referenceCode}</strong>
                    <span>{r.account.user?.name ?? r.appointment?.patientName ?? "Guest"} · {r.cancelledBy ?? "PATIENT"}</span>
                  </TableCell>
                  <TableCell>
                    <span className="block max-w-[260px] text-[11px] text-teal-700">{r.policyRule}</span>
                    <span className="block text-[11px] text-muted-foreground">{r.reason}</span>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    <strong>Req: {formatMoney(r.requestedAmount, r.account.currency)}</strong>
                    {r.approvedAmount ? <span>App: {formatMoney(r.approvedAmount, r.account.currency)}</span> : null}
                  </TableCell>
                  <TableCell>
                    <Badge variant={r.status === "REFUNDED" ? "success" : r.status === "REJECTED" ? "destructive" : r.status === "APPROVED" ? "info" : "warning"}>
                      {r.status}
                    </Badge>
                    {r.transactionReference ? <span className="mt-1 block font-mono text-[10px]">Ref: {r.transactionReference}</span> : null}
                  </TableCell>
                  <TableCell>
                    {canManage && (r.status === "REQUESTED" || r.status === "APPROVED") ? (
                      <form action="/api/admin/finance/refunds" className="flex flex-wrap items-center gap-1.5" method="post">
                        <input name="intent" type="hidden" value="review" />
                        <input name="refundRequestId" type="hidden" value={r.id} />
                        <select className="h-7 rounded border border-input bg-background px-1 text-[10.5px]" defaultValue={r.refundMethod ?? "CASH"} name="refundMethod">
                          {COUNTER_PAYMENT_METHODS.map((m) => (
                            <option key={m.key} value={m.key}>{m.label}</option>
                          ))}
                        </select>
                        <input className="h-7 w-24 rounded border border-input bg-background px-1.5 text-[10.5px]" name="transactionReference" placeholder="Ref / TrxID" />
                        {r.status === "REQUESTED" ? (
                          <button className="rounded border border-sky-200 bg-sky-50 px-2 py-1 text-[10.5px] font-semibold text-sky-800" name="status" type="submit" value="APPROVED">
                            Approve
                          </button>
                        ) : null}
                        <button className="rounded bg-emerald-600 px-2 py-1 text-[10.5px] font-semibold text-white hover:bg-emerald-700" name="status" type="submit" value="REFUNDED">
                          Mark Refunded
                        </button>
                        <button className="rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[10.5px] font-semibold text-rose-700" name="status" type="submit" value="REJECTED">
                          Reject
                        </button>
                      </form>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">
                        {r.paymentTransaction?.code ?? r.reviewedBy?.name ?? "Completed"}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {!requests.length ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell className="py-6 text-center text-muted-foreground" colSpan={6}>
                    No refund requests logged yet.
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
