import Link from "next/link";
import { redirect } from "next/navigation";
import type { PaymentAccountStatus, PaymentDomain } from "@/generated/prisma/client";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAdminSession } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import {
  canFinanceDomainAction,
  paymentDomainLabel,
  paymentWorkspacePath,
} from "@/lib/finance/department-access";
import { listFinanceAccounts, listFinanceTransactions } from "@/lib/finance/queries";
import { paymentStatusLabel } from "@/lib/finance/status";
import { reportDate } from "@/lib/finance/validation";
import { listAdminGatewayAttempts } from "@/lib/payments/gateway/queries";

const PAGE_SIZE = 20;

type FinanceSearchParams = {
  status?: string;
  search?: string;
  page?: string;
  success?: string;
  error?: string;
  from?: string;
  to?: string;
  courseId?: string;
};

type WorkspaceCopy = {
  eyebrow: string;
  breadcrumb: string;
  title: string;
  reference: string;
};

function copyFor(domain: PaymentDomain): WorkspaceCopy {
  if (domain === "HEALTHCARE") {
    return {
      eyebrow: "Doctor & appointment",
      breadcrumb: "Appointment management",
      title: "Appointment payments",
      reference: "appointment",
    };
  }
  if (domain === "COMMERCE") {
    return {
      eyebrow: "E-commerce",
      breadcrumb: "E-commerce",
      title: "E-commerce payments",
      reference: "order",
    };
  }
  return {
    eyebrow: "Course management",
    breadcrumb: "Course management",
    title: "Course payments",
    reference: "enrollment",
  };
}

function tone(status: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "PAID" || status === "VERIFIED" || status === "SUCCEEDED") return "success";
  if (status === "FAILED" || status === "REJECTED" || status === "EXPIRED") return "danger";
  if (status === "PARTIAL" || status === "PENDING_VERIFICATION" || status === "PENDING" || status === "REVIEW_REQUIRED" || status === "VALIDATING") return "warning";
  if (status === "REFUNDED" || status === "SESSION_CREATED") return "info";
  return "neutral";
}

function requestedPage(value?: string): number {
  const parsed = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function pageHref(
  domain: PaymentDomain,
  filters: { status: PaymentAccountStatus | null; search?: string; courseId?: string },
  page: number,
): string {
  const params = new URLSearchParams();
  const search = filters.search?.trim();
  if (search) params.set("search", search);
  if (filters.status) params.set("status", filters.status);
  if (filters.courseId) params.set("courseId", filters.courseId);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  const path = paymentWorkspacePath(domain, "manual");
  return query ? `${path}?${query}` : path;
}

async function domainSession(domain: PaymentDomain, action: "view" | "gatewayView", returnTo: string) {
  const session = await requireAdminSession(returnTo);
  if (!canFinanceDomainAction(session.user, domain, action)) {
    redirect("/admin?error=permission-denied");
  }
  return session;
}

async function learningCourseFilter(domain: PaymentDomain, courseId?: string) {
  if (domain !== "LEARNING") return { courses: [] as Array<{ id: string; title: string }>, selectedCourseId: "", referenceIds: null as string[] | null };
  const courses = await db.course.findMany({ where: { status: { not: "ARCHIVED" } }, select: { id: true, title: true }, orderBy: { title: "asc" }, take: 300 });
  const selectedCourseId = courseId && courses.some((course) => course.id === courseId) ? courseId : "";
  if (!selectedCourseId) return { courses, selectedCourseId, referenceIds: null as string[] | null };
  const enrollments = await db.courseEnrollment.findMany({ where: { courseId: selectedCourseId }, select: { id: true } });
  return { courses, selectedCourseId, referenceIds: enrollments.map((item) => item.id) };
}

export async function DepartmentManualPaymentsWorkspace({
  domain,
  searchParams,
}: {
  domain: PaymentDomain;
  searchParams: Promise<FinanceSearchParams>;
}) {
  const path = paymentWorkspacePath(domain, "manual");
  const session = await domainSession(domain, "view", path);
  const query = await searchParams;
  const status = ["UNPAID", "PENDING_VERIFICATION", "PARTIAL", "PAID", "FAILED", "REFUNDED"].includes(query.status ?? "")
    ? query.status as PaymentAccountStatus
    : null;
  const currentPage = requestedPage(query.page);
  const courseFilter = await learningCourseFilter(domain, query.courseId);
  const accountBatch = await listFinanceAccounts({
    domain,
    status,
    search: query.search,
    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
    referenceIds: courseFilter.referenceIds,
  });
  const hasNextPage = accountBatch.length > PAGE_SIZE;
  const accounts = accountBatch.slice(0, PAGE_SIZE);
  const pageFilters = { status, search: query.search, courseId: courseFilter.selectedCourseId };
  const copy = copyFor(domain);
  const canRecord = canFinanceDomainAction(session.user, domain, "record");
  const canVerify = canFinanceDomainAction(session.user, domain, "verify");
  const canRefund = canFinanceDomainAction(session.user, domain, "refund");

  return (
    <div className="admin-page finance-payment-page department-payment-workspace">
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: copy.breadcrumb }, { label: "Payments" }, { label: "Manual payments" }]}
        eyebrow={copy.eyebrow}
        title={`${copy.title} · Manual`}
        description={`Verify user-submitted manual references and record audited ${copy.reference} payments or refunds without mixing this department with other payment operations.`}
      />

      {query.success ? <div className="notice-box notice-success"><strong>Success</strong><p>{query.success}</p></div> : null}
      {query.error ? <div className="notice-box notice-danger"><strong>Action required</strong><p>{query.error}</p></div> : null}

      <SectionCard
        action={<span className="finance-result-count">{accounts.length} shown · Page {currentPage}</span>}
        className="finance-filter-card"
        title={`${paymentDomainLabel(domain)} payment filters`}
      >
        <AutoFilterForm className="finance-filter-form department-payment-filter-form">
          <input defaultValue={query.search ?? ""} name="search" placeholder={`Search ${copy.reference}, reference, user, email or phone`} />
          <select defaultValue={status ?? ""} name="status">
            <option value="">All statuses</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PENDING_VERIFICATION">Pending verification</option>
            <option value="PARTIAL">Partial</option>
            <option value="PAID">Paid</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>
          {domain === "LEARNING" ? <select defaultValue={courseFilter.selectedCourseId} name="courseId"><option value="">All courses</option>{courseFilter.courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select> : null}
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
              description={account.description}
              action={
                <div className="invoice-inline-actions">
                  <StatusBadge tone={tone(account.status)}>{paymentStatusLabel(account.status)}</StatusBadge>
                  <Link className="ui-button ui-button-quiet" href={`/admin/finance/invoices/${account.id}`}>Invoice</Link>
                </div>
              }
            >
              <div className="finance-balance-grid">
                <div><span>Amount due</span><strong>{formatMoney(account.amountDue, account.currency)}</strong></div>
                <div><span>Verified paid</span><strong>{formatMoney(account.paidAmount, account.currency)}</strong></div>
                <div><span>Refunded</span><strong>{formatMoney(account.refundedAmount, account.currency)}</strong></div>
              </div>

              {pending.length ? (
                <div className="finance-pending-stack">
                  <h3>Pending user submissions</h3>
                  {pending.map((transaction) => canVerify ? (
                    <form action={`/api/admin/finance/transactions/${transaction.id}/review`} className="finance-review-row" key={transaction.id} method="post">
                      <div>
                        <strong>{transaction.code} · {formatMoney(transaction.amount, account.currency)}</strong>
                        <span>
                          <span className="font-semibold">{transaction.method ? paymentStatusLabel(transaction.method) : "Manual"}</span>
                          {" · TrxID: "}
                          <code className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-xs font-bold text-foreground">
                            {transaction.transactionReference ?? "No reference"}
                          </code>
                          {transaction.note ? ` · ${transaction.note}` : ""}
                        </span>
                      </div>
                      <input maxLength={500} name="note" placeholder="Review note" />
                      <button className="ui-button ui-button-primary" name="status" type="submit" value="VERIFIED">Verify</button>
                      <button className="ui-button ui-button-secondary" name="status" type="submit" value="REJECTED">Reject</button>
                    </form>
                  ) : (
                    <div className="finance-review-row finance-review-row-readonly" key={transaction.id}>
                      <div>
                        <strong>{transaction.code} · {formatMoney(transaction.amount, account.currency)}</strong>
                        <span>
                          <span className="font-semibold">{transaction.method ? paymentStatusLabel(transaction.method) : "Manual"}</span>
                          {" · TrxID: "}
                          <code className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-xs font-bold text-foreground">
                            {transaction.transactionReference ?? "No reference"}
                          </code>
                        </span>
                      </div>
                      <span className="muted-copy">Verification permission required</span>
                    </div>
                  ))}
                </div>
              ) : null}

              {account.transactions.some((t) => t.status !== "PENDING" && t.transactionReference) ? (
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                  <span className="font-semibold text-foreground">Recent TrxIDs:</span>
                  {account.transactions
                    .filter((t) => t.status !== "PENDING" && t.transactionReference)
                    .slice(0, 4)
                    .map((tx) => (
                      <span
                        className="inline-flex items-center gap-1 rounded border border-border bg-secondary/50 px-1.5 py-0.5 font-mono"
                        key={tx.id}
                      >
                        {tx.transactionReference} · {tx.status}
                      </span>
                    ))}
                </div>
              ) : null}

              {canRecord || canRefund ? (
                <details className="finance-account-operations">
                  <summary>
                    <span className="finance-operation-summary-copy">
                      <strong>Payment & refund actions</strong>
                      <span>Open only when you need to record an audited action for this {copy.reference}.</span>
                    </span>
                    <span className="finance-operation-summary-action">Manage</span>
                  </summary>

                  <div className="finance-admin-actions">
                    {canRecord ? (
                      <form action="/api/admin/finance/payments/record" className="finance-payment-form" method="post">
                        <input name="accountId" type="hidden" value={account.id} />
                        <input name="type" type="hidden" value="PAYMENT" />
                        <label className="form-field"><span>Payment amount</span><input min="0.01" name="amount" required step="0.01" type="number" /></label>
                        <label className="form-field"><span>Method</span><select defaultValue="CASH" name="method"><option value="CASH">Cash</option><option value="BKASH">bKash</option><option value="NAGAD">Nagad</option><option value="ROCKET">Rocket</option><option value="BANK_TRANSFER">Bank transfer</option><option value="OTHER">Other</option></select></label>
                        <label className="form-field"><span>Reference</span><input maxLength={160} name="transactionReference" /></label>
                        <label className="form-field"><span>Note</span><input maxLength={500} name="note" /></label>
                        <button className="ui-button ui-button-primary" type="submit">Record verified payment</button>
                      </form>
                    ) : null}

                    {canRefund ? (
                      <form action="/api/admin/finance/payments/record" className="finance-payment-form" method="post">
                        <input name="accountId" type="hidden" value={account.id} />
                        <input name="type" type="hidden" value="REFUND" />
                        <label className="form-field"><span>Refund amount</span><input min="0.01" name="amount" required step="0.01" type="number" /></label>
                        <input name="method" type="hidden" value="OTHER" />
                        <label className="form-field"><span>Reference</span><input maxLength={160} name="transactionReference" /></label>
                        <label className="form-field"><span>Reason/note</span><input maxLength={500} name="note" required /></label>
                        <button className="ui-button ui-button-secondary" type="submit">Record refund</button>
                      </form>
                    ) : null}
                  </div>
                </details>
              ) : null}
            </SectionCard>
          );
        })}

        {!accounts.length ? (
          <SectionCard
            action={currentPage > 1 ? <Link className="ui-button ui-button-secondary" href={pageHref(domain, pageFilters, currentPage - 1)}>Previous page</Link> : undefined}
            title={`${paymentDomainLabel(domain)} payment accounts`}
          >
            <p className="finance-empty-copy">No payment account matches the current filters on this page.</p>
          </SectionCard>
        ) : null}
      </div>

      {currentPage > 1 || hasNextPage ? (
        <nav aria-label={`${paymentDomainLabel(domain)} payment account pages`} className="finance-pagination">
          <span>Page {currentPage} · up to {PAGE_SIZE} accounts per page</span>
          <div>
            {currentPage > 1 ? <Link className="ui-button ui-button-secondary" href={pageHref(domain, pageFilters, currentPage - 1)}>Previous</Link> : null}
            {hasNextPage ? <Link className="ui-button ui-button-secondary" href={pageHref(domain, pageFilters, currentPage + 1)}>Next</Link> : null}
          </div>
        </nav>
      ) : null}
    </div>
  );
}

export async function DepartmentOnlinePaymentsWorkspace({
  domain,
  searchParams,
}: {
  domain: PaymentDomain;
  searchParams: Promise<FinanceSearchParams>;
}) {
  const path = paymentWorkspacePath(domain, "online");
  const session = await domainSession(domain, "gatewayView", path);
  const query = await searchParams;
  const courseFilter = await learningCourseFilter(domain, query.courseId);
  const attempts = courseFilter.referenceIds
    ? await listAdminGatewayAttempts(100, domain, courseFilter.referenceIds)
    : await listAdminGatewayAttempts(100, domain);
  const copy = copyFor(domain);
  const canManage = canFinanceDomainAction(session.user, domain, "gatewayManage");

  return (
    <div className="admin-page department-payment-workspace">
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: copy.breadcrumb }, { label: "Payments" }, { label: "Online payments" }]}
        eyebrow={copy.eyebrow}
        title={`${copy.title} · Online`}
        description={`Gateway attempts are isolated to ${paymentDomainLabel(domain).toLowerCase()} accounts. Provider validation creates the verified finance ledger entry; callbacks never credit an account directly.`}
      />
      {query.success ? <div className="notice-box notice-success"><strong>Success</strong><p>{query.success}</p></div> : null}
      {query.error ? <div className="notice-box notice-danger"><strong>Action required</strong><p>{query.error}</p></div> : null}
      {domain === "LEARNING" ? <SectionCard title="Course filter"><AutoFilterForm className="finance-filter-form department-payment-filter-form"><select defaultValue={courseFilter.selectedCourseId} name="courseId"><option value="">All courses</option>{courseFilter.courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></AutoFilterForm></SectionCard> : null}
      <SectionCard title="Online gateway attempts" description={`${attempts.length} recent ${paymentDomainLabel(domain).toLowerCase()} record${attempts.length === 1 ? "" : "s"}`}>
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Attempt</TableHead>
                <TableHead>Account</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Provider evidence</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {attempts.map((attempt) => (
                <TableRow key={attempt.id}>
                  <TableCell><strong>{attempt.code}</strong><span>{attempt.createdAt.toLocaleString("en-BD", { timeZone: "Asia/Dhaka" })}</span></TableCell>
                  <TableCell><strong>{attempt.account.referenceCode}</strong><span>{attempt.account.description}</span></TableCell>
                  <TableCell>{attempt.user.name}<span>{attempt.user.phone ?? attempt.user.email ?? ""}</span></TableCell>
                  <TableCell><StatusBadge tone={tone(attempt.status)}>{attempt.status.replaceAll("_", " ")}</StatusBadge><span>{attempt.reviewReason ?? attempt.failureReason ?? ""}</span></TableCell>
                  <TableCell className="whitespace-nowrap font-semibold tabular-nums">{formatMoney(attempt.amount, attempt.currency)}</TableCell>
                  <TableCell><strong>{attempt.provider === "BKASH" ? "bKash" : "SSLCOMMERZ"} · {attempt.providerPaymentId ?? attempt.providerTransactionId}</strong><span>{attempt.bankTransactionId ?? attempt.validationId ?? "No validated provider reference yet"}</span></TableCell>
                  <TableCell>
                    {attempt.status !== "SUCCEEDED" && canManage ? (
                      <form action={`/api/admin/finance/gateways/${attempt.id}/revalidate`} method="post">
                        <button className="ui-button ui-button-secondary" type="submit">Revalidate</button>
                      </form>
                    ) : <span>{attempt.transaction?.code ?? (attempt.status === "SUCCEEDED" ? "Verified" : "Read only")}</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {!attempts.length ? <p className="muted-copy">No online payment attempt exists for this department yet.</p> : null}
      </SectionCard>
    </div>
  );
}

export async function DepartmentTransactionsWorkspace({
  domain,
  searchParams,
}: {
  domain: PaymentDomain;
  searchParams: Promise<FinanceSearchParams>;
}) {
  const path = paymentWorkspacePath(domain, "transactions");
  await domainSession(domain, "view", path);
  const query = await searchParams;
  const courseFilter = await learningCourseFilter(domain, query.courseId);
  const transactions = await listFinanceTransactions(
    { from: reportDate(query.from), to: reportDate(query.to, true) },
    300,
    domain,
    courseFilter.referenceIds,
  );
  const copy = copyFor(domain);

  return (
    <div className="admin-page department-payment-workspace">
      <PageHeader
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: copy.breadcrumb }, { label: "Payments" }, { label: "Transactions" }]}
        eyebrow={copy.eyebrow}
        title={`${copy.title} · Transactions`}
        description={`Auditable payment, refund, verification, rejection, and gateway activity for ${paymentDomainLabel(domain).toLowerCase()} accounts only.`}
      />
      <SectionCard title="Date filter">
        <AutoFilterForm className="finance-filter-form department-payment-filter-form">
          <input defaultValue={query.from ?? ""} name="from" type="date" />
          <input defaultValue={query.to ?? ""} name="to" type="date" />
          {domain === "LEARNING" ? <select defaultValue={courseFilter.selectedCourseId} name="courseId"><option value="">All courses</option>{courseFilter.courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select> : null}
        </AutoFilterForm>
      </SectionCard>
      <SectionCard title={`${paymentDomainLabel(domain)} transactions`} description={`${transactions.length} record${transactions.length === 1 ? "" : "s"}`}>
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Receipt</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Verified by</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((transaction) => (
                <TableRow key={transaction.id}>
                  <TableCell><Link className="invoice-receipt-link font-mono text-xs font-semibold" href={`/admin/finance/receipts/${transaction.id}`}>{transaction.code}</Link><span>{transaction.createdAt.toLocaleString("en-BD", { timeZone: "Asia/Dhaka" })}</span></TableCell>
                  <TableCell><strong>{transaction.account.referenceCode}</strong><span>{transaction.account.description}</span></TableCell>
                  <TableCell>{transaction.account.user?.name ?? "—"}<span>{transaction.account.user?.phone ?? transaction.account.user?.email ?? ""}</span></TableCell>
                  <TableCell>{paymentStatusLabel(transaction.type)}<span>{transaction.method ? paymentStatusLabel(transaction.method) : transaction.gatewayAttemptId ? "Online gateway" : "—"}</span></TableCell>
                  <TableCell><StatusBadge tone={tone(transaction.status)}>{paymentStatusLabel(transaction.status)}</StatusBadge></TableCell>
                  <TableCell className="whitespace-nowrap font-semibold tabular-nums">{formatMoney(transaction.amount, transaction.account.currency)}</TableCell>
                  <TableCell>{transaction.verifiedBy?.name ?? "Pending"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {!transactions.length ? <p className="muted-copy">No transaction matches this department and date range.</p> : null}
      </SectionCard>
    </div>
  );
}
