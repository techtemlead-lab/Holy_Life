import Link from "next/link";
import { redirect } from "next/navigation";
import { Ban, FileText, Plus, ReceiptText, Search, ShieldAlert, Tag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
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
import {
  CHARGE_CATEGORIES,
  COUNTER_PAYMENT_METHODS,
  DISCOUNT_CATEGORIES,
  FINANCE_FEE_TYPES,
} from "@/lib/finance/clinic-rules";
import { listBillingAccounts, listDoctorFeeMatrix } from "@/lib/finance/clinic-service";
import { paymentStatusLabel } from "@/lib/finance/status";

export const dynamic = "force-dynamic";

function badgeVariant(status: string): "success" | "warning" | "destructive" | "secondary" | "outline" {
  if (status === "PAID" || status === "VERIFIED") return "success";
  if (status === "PARTIAL" || status === "PENDING_VERIFICATION" || status === "PENDING") return "warning";
  if (status === "FAILED" || status === "REJECTED") return "destructive";
  if (status === "VOIDED" || status === "REFUNDED") return "secondary";
  return "outline";
}

export default async function FinanceBillingPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; success?: string; error?: string }>;
}) {
  const session = await requireAdminSession("/admin/finance/billing");
  const canView =
    hasPermission(session.user, "system.finance.billing.collect") ||
    hasPermission(session.user, "system.finance.fee.manage") ||
    hasPermission(session.user, "system.finance.payment.view");
  if (!canView) redirect("/admin?error=permission-denied");

  const query = await searchParams;
  const canManageFees = hasPermission(session.user, "system.finance.fee.manage");
  const canCollect =
    hasPermission(session.user, "system.finance.billing.collect") ||
    hasPermission(session.user, "system.finance.payment.record");
  const canAdjust =
    hasPermission(session.user, "system.finance.billing.adjust") ||
    hasPermission(session.user, "system.finance.payment.record");
  const canDiscount = hasPermission(session.user, "system.finance.discount.manage");
  const canVoid = hasPermission(session.user, "system.finance.transaction.void");

  const [feeMatrix, accounts] = await Promise.all([
    listDoctorFeeMatrix(),
    listBillingAccounts({ search: query.q, status: query.status, take: 50 }),
  ]);

  return (
    <div className="admin-page space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Finance", href: "/admin/finance" },
          { label: "Billing & fees" },
        ]}
        eyebrow="1. Billing, Invoicing & Counter Payment"
        title="Billing, fee structure & receipts"
        description="Doctor-wise visit-type fees, auto-generated invoices & PDF money receipts, additional clinic charges, discounts with reason notes, and reception Cash/POS/MFS collection."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link className="ui-button ui-button-secondary" href="/admin/finance/expenses">
              Daily cash register
            </Link>
            <Link className="ui-button ui-button-secondary" href="/admin/finance/audit">
              Audit log
            </Link>
          </div>
        }
      />

      {query.success ? <div className="form-alert success">{query.success}</div> : null}
      {query.error ? <div className="form-alert error">{query.error}</div> : null}

      {!canDiscount && !canVoid ? (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <ShieldAlert className="size-4 shrink-0" />
          <span>
            Receptionist mode: You can collect Cash/POS/MFS bills and add service charges. Discounts, waivers, and voiding require Admin / Accountant permission.
          </span>
        </div>
      ) : null}

      {/* Section 1: Doctor-wise & Visit-type Fee Structure */}
      <SectionCard
        title="Doctor-wise & visit-type fee structure"
        description="Configure New Visit, Follow-up, Report Showing, Online/Video Consultation, and Emergency fees per doctor."
      >
        <div className="data-table-wrap">
          <Table className="data-table min-w-[920px] text-xs">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="py-2.5 pr-3">Doctor</TableHead>
                {FINANCE_FEE_TYPES.map((ft) => (
                  <TableHead className="px-2 py-2.5" key={ft.key}>{ft.label}</TableHead>
                ))}
                <TableHead className="py-2.5 pl-3 text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {feeMatrix.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell className="py-3 pr-3 align-middle">
                    <strong className="block text-sm font-semibold text-foreground">{doc.name}</strong>
                    <span className="text-[11px] text-muted-foreground">
                      {doc.code} · {doc.department.name}
                    </span>
                  </TableCell>
                  {canManageFees ? (
                    <TableCell className="py-2" colSpan={FINANCE_FEE_TYPES.length + 1}>
                      <form
                        action="/api/admin/finance/fees"
                        className="grid grid-cols-6 items-center gap-2"
                        method="post"
                      >
                        <input name="doctorId" type="hidden" value={doc.id} />
                        <input name="returnTo" type="hidden" value="/admin/finance/billing" />
                        {FINANCE_FEE_TYPES.map((ft) => (
                          <input
                            aria-label={`${doc.name} ${ft.label}`}
                            className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs tabular-nums"
                            defaultValue={doc.fees[ft.key]}
                            key={ft.key}
                            min="0"
                            name={`fee_${ft.key}`}
                            step="0.01"
                            type="number"
                          />
                        ))}
                        <div className="text-right">
                          <button className="ui-button ui-button-primary !h-9 !px-3 !text-xs" type="submit">
                            Save fees
                          </button>
                        </div>
                      </form>
                    </TableCell>
                  ) : (
                    <>
                      {FINANCE_FEE_TYPES.map((ft) => (
                        <TableCell className="px-2 py-3 font-medium tabular-nums" key={ft.key}>
                          {formatMoney(doc.fees[ft.key])}
                        </TableCell>
                      ))}
                      <TableCell className="py-3 pl-3 text-right text-[11px] text-muted-foreground">Read-only</TableCell>
                    </>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SectionCard>

      {/* Section 2: Counter Billing & Invoices */}
      <SectionCard
        title="Appointment billing, charges, discounts & receipts"
        description={`${accounts.length} healthcare billing account(s). Deleting records is disabled — use Void with a reason note.`}
      >
        <AutoFilterForm className="mb-4 flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-xs"
              defaultValue={query.q ?? ""}
              name="q"
              placeholder="Search appointment code, patient name, phone..."
            />
          </div>
          <select
            className="h-9 rounded-lg border border-input bg-background px-3 text-xs"
            defaultValue={query.status ?? ""}
            name="status"
          >
            <option value="">All statuses</option>
            <option value="UNPAID">Unpaid / Due</option>
            <option value="PARTIAL">Partial Paid</option>
            <option value="PENDING_VERIFICATION">Pending</option>
            <option value="PAID">Paid</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>
        </AutoFilterForm>

        <div className="space-y-4">
          {accounts.map((acc) => {
            const amountDue = Number(acc.amountDue);
            const netPaid = Math.max(0, Number(acc.paidAmount) - Number(acc.refundedAmount));
            const outstanding = Math.max(0, amountDue - netPaid);

            return (
              <Card className="overflow-hidden border-border p-4" key={acc.id}>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/70 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="font-mono text-sm font-bold text-foreground">
                        {acc.referenceCode}
                      </strong>
                      <Badge variant={badgeVariant(acc.status)}>
                        {paymentStatusLabel(acc.status)}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {acc.user?.name ?? "Walk-in / Guest"} · {acc.user?.phone ?? acc.user?.email ?? "No phone"} · {acc.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-right text-xs tabular-nums">
                      <span className="block text-muted-foreground">Total Bill</span>
                      <strong className="text-sm text-foreground">{formatMoney(amountDue, acc.currency)}</strong>
                    </div>
                    <div className="text-right text-xs tabular-nums">
                      <span className="block text-muted-foreground">Paid</span>
                      <strong className="text-sm text-emerald-700 dark:text-emerald-400">{formatMoney(netPaid, acc.currency)}</strong>
                    </div>
                    <div className="text-right text-xs tabular-nums">
                      <span className="block text-muted-foreground">Due</span>
                      <strong className={`text-sm ${outstanding > 0 ? "text-amber-700 dark:text-amber-400" : "text-foreground"}`}>
                        {formatMoney(outstanding, acc.currency)}
                      </strong>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Link
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-secondary/40 px-2.5 text-xs font-medium hover:bg-secondary"
                        href={`/admin/finance/invoices/${acc.id}`}
                      >
                        <ReceiptText className="size-3.5" />
                        Invoice
                      </Link>
                      <Link
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                        href={`/api/admin/finance/invoices/${acc.id}/pdf`}
                      >
                        <FileText className="size-3.5" />
                        PDF
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Action Forms Grid */}
                <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
                  {/* Counter Payment Collection */}
                  {canCollect && outstanding > 0 ? (
                    <form
                      action="/api/admin/finance/billing/collect"
                      className="space-y-2 rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/20"
                      method="post"
                    >
                      <input name="accountId" type="hidden" value={acc.id} />
                      <input name="returnTo" type="hidden" value="/admin/finance/billing" />
                      <strong className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                        <ReceiptText className="size-3.5" />
                        Collect counter payment
                      </strong>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          className="h-8 rounded-md border border-input bg-background px-2 text-xs tabular-nums"
                          defaultValue={outstanding.toFixed(2)}
                          max={outstanding.toFixed(2)}
                          min="0.01"
                          name="amount"
                          required
                          step="0.01"
                          type="number"
                        />
                        <select className="h-8 rounded-md border border-input bg-background px-2 text-xs" name="method">
                          {COUNTER_PAYMENT_METHODS.map((m) => (
                            <option key={m.key} value={m.key}>{m.label}</option>
                          ))}
                        </select>
                      </div>
                      <input
                        className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                        name="transactionReference"
                        placeholder="TrxID / POS slip ref (optional)"
                      />
                      <button className="ui-button ui-button-primary !h-8 w-full !text-xs" type="submit">
                        Record payment &amp; receipt
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center justify-center rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                      {outstanding <= 0 ? "Bill fully settled" : "Collection locked"}
                    </div>
                  )}

                  {/* Add Additional Clinic Charge */}
                  {canAdjust ? (
                    <form
                      action="/api/admin/finance/billing/adjustments"
                      className="space-y-2 rounded-lg border border-border bg-secondary/20 p-3"
                      method="post"
                    >
                      <input name="accountId" type="hidden" value={acc.id} />
                      <input name="kind" type="hidden" value="ADDITIONAL_CHARGE" />
                      <input name="returnTo" type="hidden" value="/admin/finance/billing" />
                      <strong className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                        <Plus className="size-3.5 text-teal-600" />
                        Add charge (Reg / Serial / Lab)
                      </strong>
                      <div className="grid grid-cols-2 gap-2">
                        <select className="h-8 rounded-md border border-input bg-background px-2 text-xs" name="chargeCategory">
                          {CHARGE_CATEGORIES.map((c) => (
                            <option key={c.key} value={c.key}>{c.label}</option>
                          ))}
                        </select>
                        <input
                          className="h-8 rounded-md border border-input bg-background px-2 text-xs tabular-nums"
                          min="0.01"
                          name="amount"
                          placeholder="Amount (BDT)"
                          required
                          step="0.01"
                          type="number"
                        />
                      </div>
                      <input
                        className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                        name="label"
                        placeholder="e.g., CBC Lab Test / Registration Fee"
                        required
                      />
                      <button className="ui-button ui-button-secondary !h-8 w-full !text-xs" type="submit">
                        Add charge to invoice
                      </button>
                    </form>
                  ) : null}

                  {/* Discount / Coupon (Admin/Accountant only) */}
                  {canDiscount ? (
                    <form
                      action="/api/admin/finance/billing/adjustments"
                      className="space-y-2 rounded-lg border border-amber-200/80 bg-amber-50/35 p-3 dark:border-amber-900/60 dark:bg-amber-950/20"
                      method="post"
                    >
                      <input name="accountId" type="hidden" value={acc.id} />
                      <input name="kind" type="hidden" value="DISCOUNT" />
                      <input name="returnTo" type="hidden" value="/admin/finance/billing" />
                      <strong className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                        <Tag className="size-3.5" />
                        Apply discount / promo coupon
                      </strong>
                      <div className="grid grid-cols-3 gap-1.5">
                        <select className="h-8 rounded-md border border-input bg-background px-1.5 text-[11px]" name="chargeCategory">
                          {DISCOUNT_CATEGORIES.map((d) => (
                            <option key={d.key} value={d.key}>{d.label}</option>
                          ))}
                        </select>
                        <select className="h-8 rounded-md border border-input bg-background px-1.5 text-[11px]" name="discountMode">
                          <option value="FLAT">Flat ৳</option>
                          <option value="PERCENTAGE">Percent %</option>
                        </select>
                        <input
                          className="h-8 rounded-md border border-input bg-background px-2 text-xs tabular-nums"
                          min="0"
                          name="amount"
                          placeholder="Value"
                          step="0.01"
                          type="number"
                        />
                      </div>
                      <input
                        className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs uppercase"
                        name="couponCode"
                        placeholder="Or promo coupon code (optional)"
                      />
                      <input
                        className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                        name="reason"
                        placeholder="Required reason (e.g., VIP / Staff / Poor relief)"
                        required
                      />
                      <button className="ui-button ui-button-secondary !h-8 w-full !text-xs" type="submit">
                        Apply discount
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center justify-center rounded-lg border border-dashed border-border p-3 text-center text-[11px] text-muted-foreground">
                      Discounts &amp; waivers restricted to Admin / Accountant
                    </div>
                  )}
                </div>

                {/* Existing Adjustments & Transactions with Void (No Delete) */}
                {(acc.adjustments.length > 0 || acc.transactions.length > 0) ? (
                  <div className="mt-3 space-y-2 border-t border-border/60 pt-3 text-[11.5px]">
                    {acc.adjustments.map((adj) => (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-secondary/25 px-2.5 py-1.5" key={adj.id}>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={adj.isVoided ? "secondary" : adj.kind === "DISCOUNT" ? "warning" : "outline"}>
                            {adj.isVoided ? "VOIDED" : adj.kind === "DISCOUNT" ? "DISCOUNT" : "CHARGE"}
                          </Badge>
                          <strong className={adj.isVoided ? "line-through text-muted-foreground" : ""}>
                            {adj.label}
                          </strong>
                          <span className="tabular-nums font-semibold">
                            {adj.kind === "DISCOUNT" ? "-" : "+"}{formatMoney(adj.amount, acc.currency)}
                          </span>
                          {adj.couponCode ? <span className="font-mono text-[10px] text-teal-700">[{adj.couponCode}]</span> : null}
                          {adj.reason ? <span className="text-muted-foreground">Reason: {adj.reason}</span> : null}
                        </div>
                        {canVoid && !adj.isVoided ? (
                          <form action="/api/admin/finance/billing/void" className="flex items-center gap-1.5" method="post">
                            <input name="targetType" type="hidden" value="ADJUSTMENT" />
                            <input name="targetId" type="hidden" value={adj.id} />
                            <input name="returnTo" type="hidden" value="/admin/finance/billing" />
                            <input className="h-6 w-32 rounded border border-input bg-background px-1.5 text-[10.5px]" name="reason" placeholder="Void reason" required />
                            <button className="inline-flex h-6 items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 text-[10.5px] font-semibold text-rose-700 hover:bg-rose-100" type="submit">
                              <Ban className="size-3" /> Void
                            </button>
                          </form>
                        ) : null}
                      </div>
                    ))}

                    {acc.transactions.map((tx) => (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 px-2.5 py-1.5" key={tx.id}>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={badgeVariant(tx.status)}>{tx.status}</Badge>
                          <Link className="font-mono font-semibold text-teal-700 hover:underline" href={`/admin/finance/receipts/${tx.id}`}>
                            {tx.code}
                          </Link>
                          <span>{tx.type}</span>
                          <span className="text-muted-foreground">{tx.method ? paymentStatusLabel(tx.method) : "Online Gateway"}</span>
                          <strong className={`tabular-nums ${tx.status === "VOIDED" ? "line-through text-muted-foreground" : ""}`}>
                            {formatMoney(tx.amount, acc.currency)}
                          </strong>
                          {tx.voidReason ? <span className="text-rose-700">Voided: {tx.voidReason}</span> : null}
                        </div>
                        {canVoid && tx.status !== "VOIDED" ? (
                          <form action="/api/admin/finance/billing/void" className="flex items-center gap-1.5" method="post">
                            <input name="targetType" type="hidden" value="TRANSACTION" />
                            <input name="targetId" type="hidden" value={tx.id} />
                            <input name="returnTo" type="hidden" value="/admin/finance/billing" />
                            <input className="h-6 w-32 rounded border border-input bg-background px-1.5 text-[10.5px]" name="reason" placeholder="Void reason" required />
                            <button className="inline-flex h-6 items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 text-[10.5px] font-semibold text-rose-700 hover:bg-rose-100" type="submit">
                              <Ban className="size-3" /> Void
                            </button>
                          </form>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : null}
              </Card>
            );
          })}
          {!accounts.length ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No healthcare billing accounts match the current filter. Confirm an appointment to auto-generate its invoice.
            </p>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
}
