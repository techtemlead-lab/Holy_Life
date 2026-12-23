import { CheckCircle2, ChevronDown, CreditCard, ShieldCheck, XCircle } from "lucide-react";
import { CopyTrxButton } from "@/components/finance/copy-trx-button";
import { StatusBadge } from "@/components/ui/panel-ui";
import { formatMoney } from "@/lib/commerce/money";
import { paymentStatusLabel } from "@/lib/finance/status";
import type { ManualPaymentMethod, PaymentTransactionStatus } from "@/generated/prisma/client";

export type ManualReviewTransactionRow = {
  id: string;
  code: string;
  amount: number | string | { toString(): string };
  method: ManualPaymentMethod | null;
  status: PaymentTransactionStatus;
  transactionReference: string | null;
  note: string | null;
  createdAt: Date;
  verifiedAt: Date | null;
};

function txTone(status: PaymentTransactionStatus): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "VERIFIED") return "success";
  if (status === "REJECTED") return "danger";
  if (status === "PENDING") return "warning";
  return "neutral";
}

function resolveManualMethodLabel(method: ManualPaymentMethod | null, note: string | null): string {
  const raw = method ? paymentStatusLabel(method) : "Manual";
  const key = raw.trim().toLowerCase();
  if (key === "other" || key === "manual" || !raw.trim()) {
    const n = (note ?? "").toLowerCase();
    if (n.includes("shurjopay")) return "ShurjoPay";
    if (n.includes("sslcommerz")) return "SSLCommerz";
    if (n.includes("bkash")) return "bKash";
    if (n.includes("nagad")) return "Nagad";
    if (n.includes("rocket")) return "Rocket";
    if (n.includes("gateway") || n.includes("api")) return "Online";
    return "Manual";
  }
  return raw;
}

function methodTextClass(label: string): string {
  const key = label.trim().toLowerCase();
  if (key.includes("bkash")) return "text-pink-700 dark:text-pink-300";
  if (key.includes("nagad")) return "text-orange-700 dark:text-orange-300";
  if (key.includes("rocket")) return "text-purple-700 dark:text-purple-300";
  if (key.includes("shurjopay") || key.includes("sslcommerz") || key.includes("online")) {
    return "text-sky-700 dark:text-sky-300";
  }
  if (key.includes("cash")) return "text-emerald-700 dark:text-emerald-300";
  return "text-foreground";
}

function RecordPaymentForm({
  returnTo,
  paymentAccountId,
  appointmentId,
  currency,
  balanceDue,
}: {
  returnTo: string;
  paymentAccountId: string | null;
  appointmentId: string | null;
  currency: string;
  balanceDue: number;
}) {
  return (
    <form
      action="/api/admin/finance/payments/record"
      className="space-y-3 pt-2 text-xs"
      method="post"
    >
      <input name="returnTo" type="hidden" value={returnTo} />
      <input name="type" type="hidden" value="PAYMENT" />
      {paymentAccountId ? <input name="accountId" type="hidden" value={paymentAccountId} /> : null}
      {appointmentId ? <input name="appointmentId" type="hidden" value={appointmentId} /> : null}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-[11px] font-medium text-muted-foreground">Method</span>
          <select
            className="h-8.5 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            defaultValue="CASH"
            name="method"
          >
            <option value="CASH">Cash (Chamber)</option>
            <option value="BKASH">bKash</option>
            <option value="NAGAD">Nagad</option>
            <option value="ROCKET">Rocket</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-medium text-muted-foreground">Amount ({currency})</span>
          <input
            className="h-8.5 w-full rounded-lg border border-input bg-background px-2.5 text-xs font-semibold tabular-nums text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            defaultValue={balanceDue}
            min="1"
            name="amount"
            required
            step="0.01"
            type="number"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <input
          className="h-8.5 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          maxLength={160}
          name="transactionReference"
          placeholder="TrxID / receipt # (optional for Cash)"
        />
        <input
          className="h-8.5 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          maxLength={500}
          name="note"
          placeholder="Note (optional)"
        />
      </div>

      <button
        className="inline-flex h-8.5 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 !text-xs !font-semibold !leading-none !text-white transition hover:bg-emerald-800"
        style={{ backgroundColor: "#047857", color: "#ffffff" }}
        type="submit"
      >
        <CheckCircle2 className="size-3.5" />
        Confirm &amp; Mark Paid
      </button>
    </form>
  );
}

export function ManualPaymentReviewCard({
  transactions,
  currency,
  canVerify,
  returnTo,
  manualReferenceHint,
  canRecordPayment = false,
  balanceDue = 0,
  paymentAccountId = null,
  appointmentId = null,
}: {
  transactions: ManualReviewTransactionRow[];
  currency: string;
  canVerify: boolean;
  returnTo: string;
  manualReferenceHint?: string | null;
  canRecordPayment?: boolean;
  balanceDue?: number;
  paymentAccountId?: string | null;
  appointmentId?: string | null;
}) {
  const showRecordForm =
    canRecordPayment && balanceDue > 0 && Boolean(paymentAccountId || appointmentId);
  const hasPendingTx = transactions.some((tx) => tx.status === "PENDING");

  if (!transactions.length && !manualReferenceHint && !showRecordForm) {
    return null;
  }

  return (
    <div className="mt-3 space-y-3 border-t border-border/70 pt-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="size-3.5 text-emerald-700 dark:text-emerald-400" />
          <strong className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Manual Payment &amp; Transaction ID Verification
          </strong>
        </div>
        {transactions.length > 0 ? (
          <span className="text-[11px] font-medium text-muted-foreground">
            {transactions.length} record{transactions.length === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>

      {!transactions.length && manualReferenceHint ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/80 bg-secondary/40 px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted-foreground">Checkout TrxID:</span>
            <code className="font-mono font-semibold text-foreground">{manualReferenceHint}</code>
          </div>
          <CopyTrxButton value={manualReferenceHint} />
        </div>
      ) : null}

      {transactions.length > 0 ? (
        <div className="space-y-2.5">
          {transactions.map((tx) => {
            const isPending = tx.status === "PENDING";
            const methodLabel = resolveManualMethodLabel(tx.method, tx.note);
            return (
              <div
                className={`space-y-2 rounded-xl border border-border/75 bg-background p-3 text-xs ${
                  isPending ? "border-l-2 border-l-amber-500" : ""
                }`}
                key={tx.id}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className={`text-[11px] font-bold ${methodTextClass(methodLabel)}`}>
                      {methodLabel}
                    </span>
                    <span className="text-muted-foreground/50">·</span>
                    <strong className="text-xs font-bold tabular-nums text-foreground">
                      {formatMoney(tx.amount.toString(), currency)}
                    </strong>
                  </div>
                  <StatusBadge tone={txTone(tx.status)}>{tx.status}</StatusBadge>
                </div>

                {tx.transactionReference ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-secondary/50 px-2.5 py-1.5">
                    <code className="min-w-0 truncate font-mono text-[11.5px] font-semibold text-foreground">
                      {tx.transactionReference}
                    </code>
                    <CopyTrxButton value={tx.transactionReference} />
                  </div>
                ) : null}

                <p className="text-[11px] leading-snug text-muted-foreground">
                  {tx.createdAt.toLocaleString("en-BD", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Dhaka",
                  })}
                  {tx.note ? ` · ${tx.note}` : ""}
                </p>

                {isPending && canVerify ? (
                  <form
                    action={`/api/admin/finance/transactions/${tx.id}/review`}
                    className="space-y-2 border-t border-border/70 pt-2.5"
                    method="post"
                  >
                    <input name="returnTo" type="hidden" value={returnTo} />
                    <input
                      className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      maxLength={500}
                      name="note"
                      placeholder="Verification note (optional)"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 !text-xs !font-semibold !leading-none !text-white transition hover:bg-emerald-800"
                        name="status"
                        style={{ backgroundColor: "#047857", color: "#ffffff" }}
                        type="submit"
                        value="VERIFIED"
                      >
                        <CheckCircle2 className="size-3.5" />
                        Verify &amp; Mark Paid
                      </button>
                      <button
                        className="inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-lg border border-rose-200 bg-background px-3 !text-xs !font-semibold !leading-none text-rose-700 transition hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-950/40"
                        name="status"
                        type="submit"
                        value="REJECTED"
                      >
                        <XCircle className="size-3.5" />
                        Reject
                      </button>
                    </div>
                  </form>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {showRecordForm ? (
        hasPendingTx ? (
          <details className="group rounded-xl border border-border/75 bg-background px-3 py-2.5">
            <summary className="flex cursor-pointer list-none items-center justify-between text-[11px] font-semibold text-muted-foreground transition hover:text-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CreditCard className="size-3.5 text-emerald-700 dark:text-emerald-400" />
                Or record cash / direct payment
              </span>
              <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-1">
              <RecordPaymentForm
                appointmentId={appointmentId}
                balanceDue={balanceDue}
                currency={currency}
                paymentAccountId={paymentAccountId}
                returnTo={returnTo}
              />
            </div>
          </details>
        ) : (
          <div className="border-t border-border/70 pt-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <CreditCard className="size-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>Record / Mark Paid</span>
            </div>
            <RecordPaymentForm
              appointmentId={appointmentId}
              balanceDue={balanceDue}
              currency={currency}
              paymentAccountId={paymentAccountId}
              returnTo={returnTo}
            />
          </div>
        )
      ) : null}
    </div>
  );
}
