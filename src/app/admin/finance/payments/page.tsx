import Link from "next/link";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import type { PaymentAccountStatus, PaymentDomain } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { listFinanceAccounts } from "@/lib/finance/queries";
import { paymentStatusLabel } from "@/lib/finance/status";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

function tone(status: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "PAID" || status === "VERIFIED") return "success";
  if (status === "FAILED" || status === "REJECTED") return "danger";
  if (status === "PARTIAL" || status === "PENDING_VERIFICATION" || status === "PENDING") return "warning";
  if (status === "REFUNDED") return "info";
  return "neutral";
}

function requestedPage(value?: string): number {
  const parsed = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function paymentPageHref(
  filters: { domain: PaymentDomain | null; status: PaymentAccountStatus | null; search?: string },
  page: number,
): string {
  const params = new URLSearchParams();
  const search = filters.search?.trim();
  if (search) params.set("search", search);
  if (filters.domain) params.set("domain", filters.domain);
  if (filters.status) params.set("status", filters.status);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/finance/payments?${query}` : "/admin/finance/payments";
}

export default async function FinancePaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ domain?: string; status?: string; search?: string; page?: string; success?: string; error?: string }>;
}) {
  await requirePermission("system.finance.payment.view", "/admin/finance/payments");
  const query = await searchParams;
  const domain = ["HEALTHCARE", "COMMERCE", "LEARNING"].includes(query.domain ?? "")
    ? query.domain as PaymentDomain
    : null;
  const status = ["UNPAID", "PENDING_VERIFICATION", "PARTIAL", "PAID", "FAILED", "REFUNDED"].includes(query.status ?? "")
    ? query.status as PaymentAccountStatus
    : null;
  const currentPage = requestedPage(query.page);

  const accountBatch = await listFinanceAccounts({
    domain,
    status,
    search: query.search,
    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
  });
  const hasNextPage = accountBatch.length > PAGE_SIZE;
  const accounts = accountBatch.slice(0, PAGE_SIZE);
  const pageFilters = { domain, status, search: query.search };

  return (
    <div className="admin-page finance-payment-page">
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Finance" }, { label: "Payments" }]}
        eyebrow="Manual payment operations"
        title="Payment verification"
        description="Cash, bKash, Nagad, Rocket, bank transfer, and other manual references are verified locally. No gateway callback can mark an account paid."
      />

      {query.success ? <div className="notice-box notice-success"><strong>Success</strong><p>{query.success}</p></div> : null}
      {query.error ? <div className="notice-box notice-danger"><strong>Action required</strong><p>{query.error}</p></div> : null}

      <SectionCard
        action={<span className="finance-result-count">{accounts.length} shown · Page {currentPage}</span>}
        className="finance-filter-card"
        title="Filters"
      >
        <AutoFilterForm className="finance-filter-form">
          <input defaultValue={query.search ?? ""} name="search" placeholder="Reference, user, email or phone" />
          <select defaultValue={domain ?? ""} name="domain">
            <option value="">All departments</option>
            <option value="HEALTHCARE">Healthcare</option>
            <option value="COMMERCE">Commerce</option>
            <option value="LEARNING">Learning</option>
          </select>
          <select defaultValue={status ?? ""} name="status">
            <option value="">All statuses</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PENDING_VERIFICATION">Pending verification</option>
            <option value="PARTIAL">Partial</option>
            <option value="PAID">Paid</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>
        </AutoFilterForm>
      </SectionCard>

      <div className="content-stack finance-account-list">
        {accounts.map((account) => {
          const pending = account.transactions.filter((transaction) => transaction.status === "PENDING");
          return (
            <SectionCard
              className="finance-account-card"
              key={account.id}
              title={`${account.referenceCode} · ${account.user?.name ?? "Unlinked account"}`}
              description={`${paymentStatusLabel(account.domain)} · ${account.description}`}
              action={<StatusBadge tone={tone(account.status)}>{paymentStatusLabel(account.status)}</StatusBadge>}
            >
              <div className="finance-balance-grid">
                <div><span>Amount due</span><strong>{formatMoney(account.amountDue, account.currency)}</strong></div>
                <div><span>Verified paid</span><strong>{formatMoney(account.paidAmount, account.currency)}</strong></div>
                <div><span>Refunded</span><strong>{formatMoney(account.refundedAmount, account.currency)}</strong></div>
              </div>

              {pending.length ? (
                <div className="finance-pending-stack">
                  <h3>Pending user submissions</h3>
                  {pending.map((transaction) => (
                    <form action={`/api/admin/finance/transactions/${transaction.id}/review`} className="finance-review-row" key={transaction.id} method="post">
                      <div>
                        <strong>{transaction.code} · {formatMoney(transaction.amount, account.currency)}</strong>
                        <span>{transaction.method ? paymentStatusLabel(transaction.method) : "Manual"} · {transaction.transactionReference ?? "No reference"}</span>
                      </div>
                      <input maxLength={500} name="note" placeholder="Review note" />
                      <button className="ui-button ui-button-primary" name="status" type="submit" value="VERIFIED">Verify</button>
                      <button className="ui-button ui-button-secondary" name="status" type="submit" value="REJECTED">Reject</button>
                    </form>
                  ))}
                </div>
              ) : null}

              <details className="finance-account-operations">
                <summary>
                  <span className="finance-operation-summary-copy">
                    <strong>Payment & refund actions</strong>
                    <span>Open only when you need to record a verified payment or refund.</span>
                  </span>
                  <span className="finance-operation-summary-action">Manage</span>
                </summary>

                <div className="finance-admin-actions">
                  <form action="/api/admin/finance/payments/record" className="finance-payment-form" method="post">
                    <input name="accountId" type="hidden" value={account.id} />
                    <input name="type" type="hidden" value="PAYMENT" />
                    <label className="form-field"><span>Payment amount</span><input min="0.01" name="amount" required step="0.01" type="number" /></label>
                    <label className="form-field"><span>Method</span><select defaultValue="CASH" name="method"><option value="CASH">Cash</option><option value="BKASH">bKash</option><option value="NAGAD">Nagad</option><option value="ROCKET">Rocket</option><option value="BANK_TRANSFER">Bank transfer</option><option value="OTHER">Other</option></select></label>
                    <label className="form-field"><span>Reference</span><input maxLength={160} name="transactionReference" /></label>
                    <label className="form-field"><span>Note</span><input maxLength={500} name="note" /></label>
                    <button className="ui-button ui-button-primary" type="submit">Record verified payment</button>
                  </form>

                  <form action="/api/admin/finance/payments/record" className="finance-payment-form" method="post">
                    <input name="accountId" type="hidden" value={account.id} />
                    <input name="type" type="hidden" value="REFUND" />
                    <label className="form-field"><span>Refund amount</span><input min="0.01" name="amount" required step="0.01" type="number" /></label>
                    <input name="method" type="hidden" value="OTHER" />
                    <label className="form-field"><span>Reference</span><input maxLength={160} name="transactionReference" /></label>
                    <label className="form-field"><span>Reason/note</span><input maxLength={500} name="note" required /></label>
                    <button className="ui-button ui-button-secondary" type="submit">Record refund</button>
                  </form>
                </div>
              </details>
            </SectionCard>
          );
        })}

        {!accounts.length ? (
          <SectionCard
            action={currentPage > 1 ? <Link className="ui-button ui-button-secondary" href={paymentPageHref(pageFilters, currentPage - 1)}>Previous page</Link> : undefined}
            title="Payment accounts"
          >
            <p className="finance-empty-copy">No finance account matches the current filters on this page.</p>
          </SectionCard>
        ) : null}
      </div>

      {currentPage > 1 || hasNextPage ? (
        <nav aria-label="Payment account pages" className="finance-pagination">
          <span>Page {currentPage} · up to {PAGE_SIZE} accounts per page</span>
          <div>
            {currentPage > 1 ? <Link className="ui-button ui-button-secondary" href={paymentPageHref(pageFilters, currentPage - 1)}>Previous</Link> : null}
            {hasNextPage ? <Link className="ui-button ui-button-secondary" href={paymentPageHref(pageFilters, currentPage + 1)}>Next</Link> : null}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
