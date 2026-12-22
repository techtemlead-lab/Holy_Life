/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  Mail,
  MapPin,
  Package,
  Phone,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { PrintDocumentButton } from "@/components/finance/print-document-button";
import { formatMoney } from "@/lib/commerce/money";
import type { FinanceInvoice, FinanceReceipt } from "@/lib/finance/invoice";
import { cn } from "@/lib/utils";

export type InvoiceViewTransaction = Omit<
  FinanceInvoice["transactions"][number],
  "createdAt" | "verifiedAt"
> & {
  createdAt: Date | string;
  verifiedAt: Date | string | null;
};

export type InvoiceViewData = Omit<FinanceInvoice, "issuedAt" | "transactions"> & {
  issuedAt: Date | string;
  transactions: InvoiceViewTransaction[];
};

export type ReceiptViewData = {
  invoice: InvoiceViewData;
  transaction: InvoiceViewTransaction;
  official: boolean;
};

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function formatTimestamp(value: Date | string): string {
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : dateTime.format(parsed);
}

function money(value: number, invoice: InvoiceViewData): string {
  return formatMoney(value, invoice.currency);
}

function statusMeta(raw: string): {
  classes: string;
  Icon: typeof CheckCircle2;
} {
  const normalized = raw.trim().toUpperCase();
  if (["PAID", "VERIFIED", "COMPLETED", "SETTLED"].includes(normalized)) {
    return {
      classes: "border-emerald-200 bg-emerald-50 text-emerald-800",
      Icon: CheckCircle2,
    };
  }
  if (["FAILED", "REJECTED", "CANCELLED"].includes(normalized)) {
    return {
      classes: "border-rose-200 bg-rose-50 text-rose-800",
      Icon: AlertCircle,
    };
  }
  if (["REFUNDED", "PARTIALLY REFUNDED"].includes(normalized)) {
    return {
      classes: "border-sky-200 bg-sky-50 text-sky-800",
      Icon: RotateCcw,
    };
  }
  if (
    ["UNPAID", "PARTIAL", "PARTIALLY PAID", "PENDING", "PENDING VERIFICATION"].includes(normalized)
  ) {
    return {
      classes: "border-amber-200 bg-amber-50 text-amber-800",
      Icon: Clock,
    };
  }
  return {
    classes: "border-slate-200 bg-slate-100 text-slate-700",
    Icon: Clock,
  };
}

function StatusPill({ status, className }: { status: string; className?: string }) {
  const meta = statusMeta(status);
  const Icon = meta.Icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        meta.classes,
        className,
      )}
    >
      <Icon className="size-3 shrink-0" />
      <span>{status}</span>
    </span>
  );
}

function BrandHeaderBlock() {
  return (
    <div className="invoice-brand-block flex min-w-0 items-center gap-3">
      <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-2xs sm:size-12">
        <img
          alt="Holy Life"
          className="h-full w-full object-contain"
          decoding="async"
          loading="eager"
          src="/brand-mark.png"
        />
      </div>
      <div className="min-w-0 space-y-0.5">
        <strong className="block text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
          Holy Life
        </strong>
        <span className="block text-[11.5px] font-medium text-slate-500">
          Health, Fitness &amp; Wellness Integrated Platform
        </span>
      </div>
    </div>
  );
}

export function InvoiceSheet({
  invoice,
  receiptBaseHref,
  onSelectReceipt,
}: {
  invoice: InvoiceViewData;
  receiptBaseHref?: string;
  onSelectReceipt?: (transactionId: string) => void;
}) {
  const isSettled =
    invoice.outstanding <= 0 && invoice.netPaid >= invoice.total && invoice.total > 0;
  const isCommerce = invoice.domain === "COMMERCE";

  return (
    <article
      aria-label={`Invoice ${invoice.invoiceNumber}`}
      className="invoice-document overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-slate-900 shadow-sm"
    >
      {/* Top Accent Bar */}
      <div
        aria-hidden="true"
        className="h-1.5 w-full bg-gradient-to-r from-teal-700 via-emerald-600 to-teal-500"
      />

      {/* Refined Gradient Header */}
      <header className="invoice-document-header grid grid-cols-1 gap-4 border-b border-slate-200/80 bg-gradient-to-br from-slate-50/90 via-white to-teal-50/30 px-6 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:px-7">
        <BrandHeaderBlock />

        <div className="invoice-number-block flex flex-col gap-1 sm:items-end sm:text-right">
          <span className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-teal-700">
            INVOICE
          </span>
          <strong className="font-mono text-sm font-bold tracking-tight text-slate-900 sm:text-base">
            {invoice.invoiceNumber}
          </strong>
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <StatusPill status={invoice.status} />
          </div>
          <small className="text-[11px] font-medium text-slate-500">
            Issued {formatTimestamp(invoice.issuedAt)}
          </small>
        </div>
      </header>

      {/* Compact 2-Column Party & Invoice Details Strip */}
      <section className="invoice-party-grid grid grid-cols-1 gap-3.5 border-b border-slate-200/80 bg-slate-50/60 px-6 py-4 sm:grid-cols-2 sm:px-7">
        <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
          <span className="invoice-label mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
            Bill to
          </span>
          <strong className="block text-sm font-bold text-slate-900 sm:text-[15px]">
            {invoice.customer.name}
          </strong>
          <div className="mt-1.5 space-y-1 text-xs text-slate-600">
            {invoice.customer.phone ? (
              <p className="flex items-center gap-1.5">
                <Phone className="size-3.5 shrink-0 text-slate-400" />
                <span>{invoice.customer.phone}</span>
              </p>
            ) : null}
            {invoice.customer.email ? (
              <p className="flex items-center gap-1.5">
                <Mail className="size-3.5 shrink-0 text-slate-400" />
                <span className="truncate">{invoice.customer.email}</span>
              </p>
            ) : null}
            {invoice.customer.address ? (
              <p className="flex items-start gap-1.5 leading-snug">
                <MapPin className="mt-0.5 size-3.5 shrink-0 text-teal-600" />
                <span>{invoice.customer.address}</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="invoice-label text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Invoice details
            </span>
            <span className="inline-flex items-center rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-teal-800">
              {invoice.domain}
            </span>
          </div>
          <strong className="block text-xs font-bold text-slate-900 sm:text-sm">
            {invoice.description}
          </strong>
          <div className="mt-2 space-y-1 border-t border-slate-100 pt-2 text-[11.5px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Reference</span>
              <span className="font-mono font-semibold text-slate-800">
                {invoice.referenceCode}
              </span>
            </div>
            {invoice.meta.map((row) => (
              <div className="flex items-center justify-between gap-2" key={`${row.label}:${row.value}`}>
                <span className="text-slate-500">{row.label}</span>
                <strong className="truncate font-semibold text-slate-800">{row.value}</strong>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Line Items Table with Product Thumbnails */}
      <section className="invoice-lines-wrap px-6 py-4 sm:px-7">
        <div className="overflow-x-auto rounded-xl border border-slate-200/90">
          <table className="invoice-lines-table w-full min-w-[520px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                <th className="w-9 px-3 py-2 text-center">#</th>
                <th className="px-3 py-2">Item / Description</th>
                <th className="w-16 px-3 py-2 text-center">Qty</th>
                <th className="w-28 px-3 py-2 text-right whitespace-nowrap">Unit price</th>
                <th className="w-28 px-3 py-2 text-right whitespace-nowrap">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white text-xs sm:text-[13px]">
              {invoice.lines.map((line, index) => {
                const showThumb = Boolean(line.imageUrl) || isCommerce;
                return (
                  <tr
                    className="align-middle transition hover:bg-slate-50/40"
                    key={`${line.description}:${index}`}
                  >
                    <td className="px-3 py-2.5 text-center text-xs font-semibold tabular-nums text-slate-400">
                      {index + 1}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-3">
                        {showThumb ? (
                          <div className="invoice-line-thumb flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 sm:size-12">
                            {line.imageUrl ? (
                              <img
                                alt={line.imageAlt ?? line.description}
                                className="h-full w-full object-cover"
                                decoding="async"
                                loading="eager"
                                src={line.imageUrl}
                              />
                            ) : (
                              <Package className="size-4 text-slate-400" />
                            )}
                          </div>
                        ) : null}
                        <div className="min-w-0">
                          <strong className="block font-semibold leading-snug text-slate-900">
                            {line.description}
                          </strong>
                          {line.detail ? (
                            <span className="mt-0.5 block text-[11px] text-slate-500">
                              {line.detail}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-center font-medium tabular-nums text-slate-700">
                      {line.quantity}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium tabular-nums text-slate-700 whitespace-nowrap">
                      {money(line.unitAmount, invoice)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums text-slate-900 whitespace-nowrap">
                      {money(line.lineTotal, invoice)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Summary & Payment Position */}
      <section className="invoice-summary-grid grid grid-cols-1 gap-4 border-b border-slate-200/80 px-6 pb-5 sm:grid-cols-[minmax(0,1fr)_minmax(270px,0.58fr)] sm:items-start sm:px-7">
        <div className="invoice-payment-summary rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="invoice-label text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
              Payment position
            </span>
            {isSettled ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                <CheckCircle2 className="size-3" />
                Settled
              </span>
            ) : null}
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-slate-600">
              <span>Verified paid</span>
              <strong className="font-semibold tabular-nums text-slate-900">
                {money(invoice.grossPaid, invoice)}
              </strong>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>Refunded</span>
              <strong className="font-semibold tabular-nums text-slate-900">
                {money(invoice.refunded, invoice)}
              </strong>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>Net paid</span>
              <strong className="font-semibold tabular-nums text-emerald-700">
                {money(invoice.netPaid, invoice)}
              </strong>
            </div>
            <div className="invoice-outstanding-row mt-2 flex items-center justify-between border-t border-slate-200 pt-2">
              <span className="font-bold text-slate-800">Outstanding</span>
              <strong
                className={cn(
                  "text-sm font-bold tabular-nums sm:text-base",
                  invoice.outstanding > 0 ? "text-amber-700" : "text-emerald-700",
                )}
              >
                {money(invoice.outstanding, invoice)}
              </strong>
            </div>
          </div>
        </div>

        <div className="invoice-total-summary rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-slate-600">
              <span>Subtotal</span>
              <strong className="font-semibold tabular-nums text-slate-900">
                {money(invoice.subtotal, invoice)}
              </strong>
            </div>
            {invoice.discount > 0 ? (
              <div className="flex items-center justify-between text-slate-600">
                <span>Discount</span>
                <strong className="font-semibold tabular-nums text-emerald-700">
                  -{money(invoice.discount, invoice)}
                </strong>
              </div>
            ) : null}
            {invoice.shipping > 0 ? (
              <div className="flex items-center justify-between text-slate-600">
                <span>Shipping</span>
                <strong className="font-semibold tabular-nums text-slate-900">
                  {money(invoice.shipping, invoice)}
                </strong>
              </div>
            ) : null}
            {invoice.tax > 0 ? (
              <div className="flex items-center justify-between text-slate-600">
                <span>Tax</span>
                <strong className="font-semibold tabular-nums text-slate-900">
                  {money(invoice.tax, invoice)}
                </strong>
              </div>
            ) : null}
          </div>
          <div className="invoice-grand-total mt-2.5 flex items-center justify-between rounded-lg border border-teal-200/80 bg-gradient-to-r from-teal-50/90 to-emerald-50/70 px-3 py-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-teal-900">
              Total
            </span>
            <strong className="text-base font-extrabold tabular-nums text-teal-900 sm:text-lg">
              {money(invoice.total, invoice)}
            </strong>
          </div>
        </div>
      </section>

      {/* Receipts & Transactions */}
      <section className="invoice-transaction-section border-b border-slate-200/80 px-6 py-4 sm:px-7">
        <div className="invoice-section-heading mb-2.5 flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="invoice-label block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Payment history
            </span>
            <strong className="text-sm font-bold text-slate-900">
              {"Receipts & transactions"}
            </strong>
          </div>
          <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
            {invoice.transactions.length} record{invoice.transactions.length === 1 ? "" : "s"}
          </span>
        </div>

        {invoice.transactions.length ? (
          <div className="invoice-transaction-list space-y-2">
            {invoice.transactions.map((transaction) => (
              <div
                className="invoice-transaction-row flex flex-col gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                key={transaction.id}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-teal-700">
                    <ReceiptText className="size-3.5" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    {onSelectReceipt ? (
                      <button
                        className="block cursor-pointer truncate text-left font-mono text-xs font-bold text-teal-700 hover:text-teal-800 hover:underline"
                        onClick={() => onSelectReceipt(transaction.id)}
                        type="button"
                      >
                        {transaction.receiptNumber}
                      </button>
                    ) : receiptBaseHref ? (
                      <Link
                        className="block truncate font-mono text-xs font-bold text-teal-700 hover:text-teal-800 hover:underline"
                        href={`${receiptBaseHref}/${transaction.id}`}
                      >
                        {transaction.receiptNumber}
                      </Link>
                    ) : (
                      <strong className="block truncate font-mono text-xs font-bold text-slate-900">
                        {transaction.receiptNumber}
                      </strong>
                    )}
                    <span className="block text-[11px] text-slate-500">
                      {formatTimestamp(transaction.createdAt)} · {transaction.method}
                    </span>
                    {transaction.externalReference ? (
                      <span className="inline-flex items-center rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600 ring-1 ring-slate-200">
                        Ref: {transaction.externalReference}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 sm:justify-end sm:gap-3.5 sm:border-t-0 sm:pt-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">
                      {transaction.type}
                    </span>
                    <StatusPill status={transaction.status} />
                  </div>
                  <strong className="text-xs font-bold tabular-nums text-slate-900 whitespace-nowrap sm:text-sm">
                    {money(transaction.amount, invoice)}
                  </strong>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-4 text-center">
            <p className="invoice-empty-copy text-xs font-medium text-slate-500">
              No payment transaction has been recorded yet.
            </p>
          </div>
        )}
      </section>

      {/* Footer */}
      <footer className="invoice-document-footer flex flex-col gap-1 bg-slate-50/80 px-6 py-3 text-[10.5px] text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
          <ShieldCheck className="size-3.5 text-teal-600" />
          Holy Life · Live Healthy, Stay Fit
        </span>
        <span>This invoice is generated from the audited Holy Life payment ledger.</span>
      </footer>
    </article>
  );
}

export function ReceiptSheet({ receipt }: { receipt: ReceiptViewData }) {
  const { invoice, transaction } = receipt;
  return (
    <article
      aria-label={`Receipt ${transaction.receiptNumber}`}
      className="invoice-document receipt-document overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-slate-900 shadow-sm"
    >
      <div
        aria-hidden="true"
        className="h-1.5 w-full bg-gradient-to-r from-teal-700 via-emerald-600 to-teal-500"
      />

      <header className="invoice-document-header grid grid-cols-1 gap-4 border-b border-slate-200/80 bg-gradient-to-br from-slate-50/90 via-white to-teal-50/30 px-6 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:px-7">
        <BrandHeaderBlock />

        <div className="invoice-number-block flex flex-col gap-1 sm:items-end sm:text-right">
          <span className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-teal-700">
            {receipt.official ? "PAYMENT RECEIPT" : "PAYMENT SUBMISSION"}
          </span>
          <strong className="font-mono text-sm font-bold tracking-tight text-slate-900 sm:text-base">
            {transaction.receiptNumber}
          </strong>
          <small className="text-[11px] font-medium text-slate-500">
            {formatTimestamp(transaction.verifiedAt ?? transaction.createdAt)}
          </small>
        </div>
      </header>

      <section
        className={cn(
          "receipt-status-banner flex flex-col gap-2 border-b px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-7",
          receipt.official
            ? "border-emerald-200/80 bg-emerald-50/70"
            : "border-amber-200/80 bg-amber-50/70",
        )}
      >
        <div className="flex items-center gap-2.5">
          {receipt.official ? (
            <ShieldCheck className="size-5 shrink-0 text-emerald-600" />
          ) : (
            <Clock className="size-5 shrink-0 text-amber-600" />
          )}
          <div>
            <strong
              className={cn(
                "block text-sm font-bold",
                receipt.official ? "text-emerald-900" : "text-amber-900",
              )}
            >
              {transaction.status}
            </strong>
            <small
              className={cn(
                "block text-xs",
                receipt.official ? "text-emerald-800" : "text-amber-800",
              )}
            >
              {receipt.official
                ? "Verified finance ledger transaction"
                : "Not an official paid receipt until finance verification succeeds"}
            </small>
          </div>
        </div>
        <StatusPill status={transaction.status} />
      </section>

      <section className="receipt-amount-panel flex flex-col items-center justify-center gap-1 border-b border-slate-200/80 bg-slate-50/60 px-6 py-6 text-center sm:px-7">
        <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-slate-500">
          <CreditCard className="size-3.5 text-teal-600" />
          {transaction.type} amount
        </span>
        <strong className="text-3xl font-extrabold tracking-tight tabular-nums text-teal-900 sm:text-4xl">
          {money(transaction.amount, invoice)}
        </strong>
      </section>

      <section className="invoice-party-grid grid grid-cols-1 gap-3.5 border-b border-slate-200/80 px-6 py-4 sm:grid-cols-2 sm:px-7">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
          <span className="invoice-label mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
            Received from
          </span>
          <strong className="block text-sm font-bold text-slate-900">
            {invoice.customer.name}
          </strong>
          <div className="mt-1.5 space-y-1 text-xs text-slate-600">
            {invoice.customer.phone ? (
              <p className="flex items-center gap-1.5">
                <Phone className="size-3.5 shrink-0 text-slate-400" />
                <span>{invoice.customer.phone}</span>
              </p>
            ) : null}
            {invoice.customer.email ? (
              <p className="flex items-center gap-1.5">
                <Mail className="size-3.5 shrink-0 text-slate-400" />
                <span>{invoice.customer.email}</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
          <span className="invoice-label mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
            For
          </span>
          <strong className="block text-sm font-bold text-slate-900">
            {invoice.description}
          </strong>
          <div className="mt-1.5 space-y-0.5 font-mono text-[11px] text-slate-600">
            <p>Invoice: {invoice.invoiceNumber}</p>
            <p>Reference: {invoice.referenceCode}</p>
          </div>
        </div>
      </section>

      <section className="invoice-meta-grid grid grid-cols-2 gap-2.5 border-b border-slate-200/80 px-6 py-4 sm:grid-cols-4 sm:px-7">
        <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Method
          </span>
          <strong className="mt-0.5 block text-xs font-bold text-slate-800">
            {transaction.method}
          </strong>
        </div>
        <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Transaction code
          </span>
          <strong className="mt-0.5 block truncate font-mono text-xs font-bold text-slate-800">
            {transaction.code}
          </strong>
        </div>
        <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Status
          </span>
          <strong className="mt-0.5 block text-xs font-bold text-slate-800">
            {transaction.status}
          </strong>
        </div>
        {transaction.externalReference ? (
          <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              External ref
            </span>
            <strong className="mt-0.5 block truncate font-mono text-xs font-bold text-slate-800">
              {transaction.externalReference}
            </strong>
          </div>
        ) : null}
      </section>

      <section className="invoice-summary-grid receipt-balance-grid border-b border-slate-200/80 px-6 py-4 sm:px-7">
        <div className="invoice-payment-summary max-w-lg rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <span className="invoice-label mb-2 block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
            Invoice position after recorded ledger activity
          </span>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-slate-600">
              <span>Invoice total</span>
              <strong className="font-semibold tabular-nums text-slate-900">
                {money(invoice.total, invoice)}
              </strong>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>Net paid</span>
              <strong className="font-semibold tabular-nums text-emerald-700">
                {money(invoice.netPaid, invoice)}
              </strong>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>Refunded</span>
              <strong className="font-semibold tabular-nums text-slate-900">
                {money(invoice.refunded, invoice)}
              </strong>
            </div>
            <div className="invoice-outstanding-row mt-2 flex items-center justify-between border-t border-slate-200 pt-2">
              <span className="font-bold text-slate-800">Outstanding</span>
              <strong
                className={cn(
                  "text-sm font-bold tabular-nums sm:text-base",
                  invoice.outstanding > 0 ? "text-amber-700" : "text-emerald-700",
                )}
              >
                {money(invoice.outstanding, invoice)}
              </strong>
            </div>
          </div>
        </div>
      </section>

      <footer className="invoice-document-footer flex flex-col gap-1 bg-slate-50/80 px-6 py-3 text-[10.5px] text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
          <ShieldCheck className="size-3.5 text-teal-600" />
          Holy Life · Live Healthy, Stay Fit
        </span>
        <span>Receipt integrity is tied to transaction code {transaction.code}.</span>
      </footer>
    </article>
  );
}

export function InvoiceDocument({
  invoice,
  backHref,
  receiptBaseHref,
  pdfHref,
}: {
  invoice: FinanceInvoice;
  backHref: string;
  receiptBaseHref?: string;
  pdfHref?: string;
}) {
  return (
    <main className="invoice-document-shell space-y-4 py-6 sm:py-8">
      <div className="invoice-document-actions no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
            href={backHref}
          >
            <ArrowLeft className="size-4" />
            Back
          </Link>
          <span className="hidden rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1 font-mono text-xs font-medium text-slate-600 sm:inline-flex">
            {invoice.invoiceNumber}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {pdfHref ? (
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3.5 text-sm font-semibold text-teal-800 shadow-2xs transition hover:bg-teal-100"
              href={pdfHref}
            >
              <ReceiptText className="size-4" />
              Download PDF
            </Link>
          ) : null}
          <PrintDocumentButton />
        </div>
      </div>

      <InvoiceSheet invoice={invoice} receiptBaseHref={receiptBaseHref} />
    </main>
  );
}

export function ReceiptDocument({
  receipt,
  backHref,
}: {
  receipt: FinanceReceipt;
  backHref: string;
}) {
  return (
    <main className="invoice-document-shell space-y-4 py-6 sm:py-8">
      <div className="invoice-document-actions no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
          href={backHref}
        >
          <ArrowLeft className="size-4" />
          Back to invoice
        </Link>
        <PrintDocumentButton label="Print / Save PDF" />
      </div>

      <ReceiptSheet receipt={receipt} />
    </main>
  );
}
