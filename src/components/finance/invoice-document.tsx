import Link from "next/link";
import { formatMoney } from "@/lib/commerce/money";
import type { FinanceInvoice, FinanceReceipt } from "@/lib/finance/invoice";
import { PrintDocumentButton } from "@/components/finance/print-document-button";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function contactLine(invoice: FinanceInvoice): string {
  return [invoice.customer.phone, invoice.customer.email].filter(Boolean).join(" · ");
}

function money(value: number, invoice: FinanceInvoice): string {
  return formatMoney(value, invoice.currency);
}

export function InvoiceDocument({ invoice, backHref, receiptBaseHref }: { invoice: FinanceInvoice; backHref: string; receiptBaseHref?: string }) {
  return (
    <main className="invoice-document-shell">
      <div className="invoice-document-actions no-print">
        <Link className="ui-button ui-button-secondary" href={backHref}>Back</Link>
        <PrintDocumentButton />
      </div>

      <article className="invoice-document" aria-label={`Invoice ${invoice.invoiceNumber}`}>
        <header className="invoice-document-header">
          <div className="invoice-brand-block">
            <span className="invoice-brand-mark">HL</span>
            <div>
              <strong>Holy Life</strong>
              <span>Health, Fitness & Wellness Integrated Platform</span>
            </div>
          </div>
          <div className="invoice-number-block">
            <span>INVOICE</span>
            <strong>{invoice.invoiceNumber}</strong>
            <small>Issued {dateTime.format(invoice.issuedAt)}</small>
          </div>
        </header>

        <section className="invoice-party-grid">
          <div>
            <span className="invoice-label">Bill to</span>
            <strong>{invoice.customer.name}</strong>
            {contactLine(invoice) ? <span>{contactLine(invoice)}</span> : null}
            {invoice.customer.address ? <span>{invoice.customer.address}</span> : null}
          </div>
          <div>
            <span className="invoice-label">Payment status</span>
            <strong>{invoice.status}</strong>
            <span>{invoice.description}</span>
            <span>Reference: {invoice.referenceCode}</span>
          </div>
        </section>

        <section className="invoice-meta-grid">
          {invoice.meta.map((row) => (
            <div key={`${row.label}:${row.value}`}>
              <span>{row.label}</span>
              <strong>{row.value}</strong>
            </div>
          ))}
        </section>

        <section className="invoice-lines-wrap">
          <table className="invoice-lines-table">
            <thead>
              <tr><th>Description</th><th>Qty</th><th>Unit</th><th>Total</th></tr>
            </thead>
            <tbody>
              {invoice.lines.map((line, index) => (
                <tr key={`${line.description}:${index}`}>
                  <td><strong>{line.description}</strong>{line.detail ? <span>{line.detail}</span> : null}</td>
                  <td>{line.quantity}</td>
                  <td>{money(line.unitAmount, invoice)}</td>
                  <td><strong>{money(line.lineTotal, invoice)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="invoice-summary-grid">
          <div className="invoice-payment-summary">
            <span className="invoice-label">Payment position</span>
            <div><span>Verified paid</span><strong>{money(invoice.grossPaid, invoice)}</strong></div>
            <div><span>Refunded</span><strong>{money(invoice.refunded, invoice)}</strong></div>
            <div><span>Net paid</span><strong>{money(invoice.netPaid, invoice)}</strong></div>
            <div className="invoice-outstanding-row"><span>Outstanding</span><strong>{money(invoice.outstanding, invoice)}</strong></div>
          </div>
          <div className="invoice-total-summary">
            <div><span>Subtotal</span><strong>{money(invoice.subtotal, invoice)}</strong></div>
            {invoice.discount > 0 ? <div><span>Discount</span><strong>-{money(invoice.discount, invoice)}</strong></div> : null}
            {invoice.shipping > 0 ? <div><span>Shipping</span><strong>{money(invoice.shipping, invoice)}</strong></div> : null}
            {invoice.tax > 0 ? <div><span>Tax</span><strong>{money(invoice.tax, invoice)}</strong></div> : null}
            <div className="invoice-grand-total"><span>Total</span><strong>{money(invoice.total, invoice)}</strong></div>
          </div>
        </section>

        <section className="invoice-transaction-section">
          <div className="invoice-section-heading">
            <div><span className="invoice-label">Payment history</span><strong>Receipts & transactions</strong></div>
            <span>{invoice.transactions.length} record{invoice.transactions.length === 1 ? "" : "s"}</span>
          </div>
          {invoice.transactions.length ? (
            <div className="invoice-transaction-list">
              {invoice.transactions.map((transaction) => (
                <div className="invoice-transaction-row" key={transaction.id}>
                  <div>
                    {receiptBaseHref ? <Link href={`${receiptBaseHref}/${transaction.id}`}>{transaction.receiptNumber}</Link> : <strong>{transaction.receiptNumber}</strong>}
                    <span>{dateTime.format(transaction.createdAt)} · {transaction.method}</span>
                    {transaction.externalReference ? <span>External: {transaction.externalReference}</span> : null}
                  </div>
                  <div><span>{transaction.type}</span><strong>{transaction.status}</strong></div>
                  <strong>{money(transaction.amount, invoice)}</strong>
                </div>
              ))}
            </div>
          ) : <p className="invoice-empty-copy">No payment transaction has been recorded yet.</p>}
        </section>

        <footer className="invoice-document-footer">
          <span>Holy Life · Live Healthy, Stay Fit</span>
          <span>This invoice is generated from the audited Holy Life payment ledger.</span>
        </footer>
      </article>
    </main>
  );
}

export function ReceiptDocument({ receipt, backHref }: { receipt: FinanceReceipt; backHref: string }) {
  const { invoice, transaction } = receipt;
  return (
    <main className="invoice-document-shell">
      <div className="invoice-document-actions no-print">
        <Link className="ui-button ui-button-secondary" href={backHref}>Back to invoice</Link>
        <PrintDocumentButton label="Print / Save PDF" />
      </div>

      <article className="invoice-document receipt-document" aria-label={`Receipt ${transaction.receiptNumber}`}>
        <header className="invoice-document-header">
          <div className="invoice-brand-block">
            <span className="invoice-brand-mark">HL</span>
            <div><strong>Holy Life</strong><span>Health, Fitness & Wellness Integrated Platform</span></div>
          </div>
          <div className="invoice-number-block">
            <span>{receipt.official ? "PAYMENT RECEIPT" : "PAYMENT SUBMISSION"}</span>
            <strong>{transaction.receiptNumber}</strong>
            <small>{dateTime.format(transaction.verifiedAt ?? transaction.createdAt)}</small>
          </div>
        </header>

        <section className="receipt-status-banner">
          <span>Status</span>
          <strong>{transaction.status}</strong>
          <small>{receipt.official ? "Verified finance ledger transaction" : "Not an official paid receipt until finance verification succeeds"}</small>
        </section>

        <section className="invoice-party-grid">
          <div>
            <span className="invoice-label">Received from</span>
            <strong>{invoice.customer.name}</strong>
            {contactLine(invoice) ? <span>{contactLine(invoice)}</span> : null}
          </div>
          <div>
            <span className="invoice-label">For</span>
            <strong>{invoice.description}</strong>
            <span>Invoice: {invoice.invoiceNumber}</span>
            <span>Reference: {invoice.referenceCode}</span>
          </div>
        </section>

        <section className="receipt-amount-panel">
          <span>{transaction.type}</span>
          <strong>{money(transaction.amount, invoice)}</strong>
        </section>

        <section className="invoice-meta-grid receipt-meta-grid">
          <div><span>Method</span><strong>{transaction.method}</strong></div>
          <div><span>Transaction code</span><strong>{transaction.code}</strong></div>
          <div><span>Transaction status</span><strong>{transaction.status}</strong></div>
          {transaction.externalReference ? <div><span>External reference</span><strong>{transaction.externalReference}</strong></div> : null}
        </section>

        <section className="invoice-summary-grid receipt-balance-grid">
          <div className="invoice-payment-summary">
            <span className="invoice-label">Invoice position after recorded ledger activity</span>
            <div><span>Invoice total</span><strong>{money(invoice.total, invoice)}</strong></div>
            <div><span>Net paid</span><strong>{money(invoice.netPaid, invoice)}</strong></div>
            <div><span>Refunded</span><strong>{money(invoice.refunded, invoice)}</strong></div>
            <div className="invoice-outstanding-row"><span>Outstanding</span><strong>{money(invoice.outstanding, invoice)}</strong></div>
          </div>
        </section>

        <footer className="invoice-document-footer">
          <span>Holy Life · Live Healthy, Stay Fit</span>
          <span>Receipt integrity is tied to transaction code {transaction.code}.</span>
        </footer>
      </article>
    </main>
  );
}
