import { randomUUID } from "node:crypto";
import Link from "next/link";
import { GatewayPayModal } from "@/components/appointments/appointment-pay-modal";
import { DocumentModalTrigger } from "@/components/finance/document-modal-trigger";
import { MemberStatStrip } from "@/components/dashboard/member-ui";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatPaymentReferenceCode } from "@/lib/clinical/vitals-classification";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { getManualPaymentAccounts } from "@/lib/finance/manual-accounts";
import { listUserPaymentAccounts } from "@/lib/finance/queries";
import {
  gatewayDisplayLabelFromTx,
  isUncompletedExternalGatewayTx,
  paymentStatusLabel,
} from "@/lib/finance/status";
import { availablePaymentGatewayProviders } from "@/lib/payments/gateway/config";
import { listActiveRuntimeGateways } from "@/lib/payments/gateway/runtime";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const dateFormatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function tone(status: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "PAID" || status === "VERIFIED") return "success";
  if (status === "FAILED" || status === "REJECTED") return "danger";
  if (status === "PARTIAL" || status === "PENDING_VERIFICATION" || status === "PENDING") return "warning";
  if (status === "REFUNDED") return "info";
  return "neutral";
}

export default async function UnifiedPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string; pay?: string; status?: string }>;
}) {
  const session = await requireAuthenticatedSession("/dashboard/payments");
  const query = await searchParams;
  const activeStatusFilter = ["UNPAID", "PAID", "FAILED", "CANCELLED"].includes(
    (query.status ?? "").toUpperCase(),
  )
    ? (query.status ?? "").toUpperCase()
    : "";
  const [accounts, activeGateways, defaultAddress, manualAccounts] = await Promise.all([
    listUserPaymentAccounts(session.user.id),
    listActiveRuntimeGateways(),
    db.commerceAddress.findFirst({
      where: { userId: session.user.id },
      orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
      select: { addressLine1: true, city: true, district: true, postalCode: true },
    }),
    getManualPaymentAccounts(),
  ]);

  const appointmentIds = accounts
    .filter((account) => account.domain === "HEALTHCARE" && account.referenceType === "Appointment")
    .map((account) => account.referenceId);
  const commerceOrderIds = accounts
    .filter((account) => account.domain === "COMMERCE" && account.referenceType === "CommerceOrder")
    .map((account) => account.referenceId);
  const learningEnrollmentIds = accounts
    .filter((account) => account.domain === "LEARNING" && account.referenceType === "CourseEnrollment")
    .map((account) => account.referenceId);

  const [appointmentRows, cancelledOrders, superAdminApprovedEnrollments] = await Promise.all([
    appointmentIds.length
      ? db.appointment.findMany({
          where: { id: { in: appointmentIds } },
          select: { id: true, doctorId: true, status: true },
        })
      : Promise.resolve([]),
    commerceOrderIds.length
      ? db.commerceOrder.findMany({
          where: { id: { in: commerceOrderIds }, status: "CANCELLED" },
          select: { id: true },
        })
      : Promise.resolve([]),
    learningEnrollmentIds.length
      ? db.courseEnrollment.findMany({
          where: { id: { in: learningEnrollmentIds }, superAdminApprovedAt: { not: null } },
          select: { id: true, superAdminApprovalReason: true },
        })
      : Promise.resolve([]),
  ]);
  const superAdminApprovalByEnrollmentId = new Map(
    superAdminApprovedEnrollments.map((row) => [
      row.id,
      row.superAdminApprovalReason ?? "Approved by Super Admin",
    ]),
  );
  const cancelledAppointmentIds = new Set(
    appointmentRows.filter((row) => row.status === "CANCELLED").map((row) => row.id),
  );
  const cancelledOrderIds = new Set(cancelledOrders.map((row) => row.id));
  const doctorIdByAppointmentId = new Map(
    appointmentRows.map((row) => [row.id, row.doctorId]),
  );
  const uniqueDoctorIds = [...new Set(appointmentRows.map((row) => row.doctorId))];
  const doctorGatewayPairs = await Promise.all(
    uniqueDoctorIds.map(
      async (doctorProfileId) =>
        [doctorProfileId, await listActiveRuntimeGateways({ doctorProfileId })] as const,
    ),
  );
  const gatewaysByDoctorId = new Map(doctorGatewayPairs);

  const resolveGatewaysForAccount = (account: (typeof accounts)[number]) => {
    if (account.domain === "HEALTHCARE" && account.referenceType === "Appointment") {
      const doctorId = doctorIdByAppointmentId.get(account.referenceId);
      if (doctorId) {
        return gatewaysByDoctorId.get(doctorId) ?? activeGateways;
      }
    }
    return activeGateways;
  };

  const onlineProviders = availablePaymentGatewayProviders();
  const defaultBilling = {
    addressLine1: defaultAddress?.addressLine1 ?? "Holy Life Clinic Reception",
    city: defaultAddress?.city ?? "Dhaka",
    district: defaultAddress?.district ?? "Dhaka",
    postalCode: defaultAddress?.postalCode ?? "1000",
  };
  const onlineGatewayAvailable = onlineProviders.length > 0 || activeGateways.length > 0;
  const onlineIdentityReady = Boolean(
    session.user.email &&
      session.user.emailVerifiedAt &&
      session.user.phone &&
      session.user.phoneVerifiedAt,
  );
  const requestKeyNonce = randomUUID().slice(0, 8);

  const isAccountCancelled = (account: (typeof accounts)[number]) =>
    (account.domain === "HEALTHCARE" &&
      account.referenceType === "Appointment" &&
      cancelledAppointmentIds.has(account.referenceId)) ||
    (account.domain === "COMMERCE" &&
      account.referenceType === "CommerceOrder" &&
      cancelledOrderIds.has(account.referenceId));

  const isSuperAdminApprovedCourse = (account: (typeof accounts)[number]) =>
    account.domain === "LEARNING" &&
    account.referenceType === "CourseEnrollment" &&
    superAdminApprovalByEnrollmentId.has(account.referenceId);

  const totalPaid = accounts.reduce((sum, account) => sum + account.balance.netPaid, 0);
  const totalOutstanding = accounts
    .filter((account) => !isAccountCancelled(account) && !isSuperAdminApprovedCourse(account))
    .reduce((sum, account) => sum + account.balance.outstanding, 0);

  const getAccountPaymentMeta = (account: (typeof accounts)[number]) => {
    const isCancelled = isAccountCancelled(account);
    const isSuperAdminApproved = isSuperAdminApprovedCourse(account);
    const approvalReason = isSuperAdminApproved
      ? superAdminApprovalByEnrollmentId.get(account.referenceId) ?? "Approved by Super Admin"
      : null;
    const genuinePending = account.transactions
      .filter((tx) => tx.type === "PAYMENT" && tx.status === "PENDING" && !isUncompletedExternalGatewayTx(tx))
      .reduce((sum, tx) => sum + Number(tx.amount), 0);
    const availableToPay = Math.max(
      0,
      Math.round((account.balance.outstanding - genuinePending) * 100) / 100,
    );
    const verifiedReceiptTx =
      account.transactions.find((tx) => tx.type === "PAYMENT" && tx.status === "VERIFIED") ?? null;
    const canShowReceipt = account.balance.netPaid > 0 && Boolean(verifiedReceiptTx);
    const canPayRow =
      !isCancelled &&
      !isSuperAdminApproved &&
      account.balance.outstanding > 0 &&
      account.balance.status !== "REFUNDED" &&
      availableToPay > 0;
        const displayRef = formatPaymentReferenceCode(account.domain, account.referenceCode);
    const displayDomain = account.domain === "COMMERCE" ? "Shop" : paymentStatusLabel(account.domain);
    return {
      isCancelled,
      isSuperAdminApproved,
      approvalReason,
      genuinePending,
      availableToPay,
      canPayRow,
      verifiedReceiptTx,
      canShowReceipt,
      displayRef,
      displayDomain,
    };
  };

  const filteredAccounts = accounts.filter((account) => {
    if (!activeStatusFilter) return true;
    const cancelled = isAccountCancelled(account);
    if (activeStatusFilter === "CANCELLED") return cancelled;
    if (activeStatusFilter === "PAID") return account.balance.status === "PAID";
    if (activeStatusFilter === "FAILED") return account.balance.status === "FAILED";
    if (activeStatusFilter === "UNPAID") {
      return !cancelled && ["UNPAID", "PARTIAL", "PENDING_VERIFICATION", "PENDING"].includes(account.balance.status);
    }
    return true;
  });

  const selectedAccount = query.pay
    ? accounts.find((account) => {
        if (account.id !== query.pay) return false;
        const meta = getAccountPaymentMeta(account);
        return meta.canPayRow;
      }) ?? null
    : null;
  const selectedAccountMeta = selectedAccount ? getAccountPaymentMeta(selectedAccount) : null;

  return (
    <div className="dashboard-page member-page-stack">
      <PageHeader
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Payments" }]}
        eyebrow="Unified finance"
        title="Payments & receipts"
        description={
          onlineGatewayAvailable
            ? `Review payment status and invoices across your accounts, or pay online via ${(activeGateways.length ? activeGateways.map((gw) => gw.name) : onlineProviders.map((provider) => (provider === "BKASH" ? "bKash" : "SSLCOMMERZ"))).join(", ")}.`
            : "Review your payment status and invoices across appointments, courses, and orders."
        }
      />
      <MemberStatStrip
        ariaLabel="Unified payments summary"
        items={[
          { label: "Bills & payments", value: String(accounts.length), helper: "Healthcare, courses & shop", icon: "file", tone: "neutral" },
          { label: "Verified paid", value: formatMoney(totalPaid, accounts[0]?.currency ?? "BDT"), helper: "Confirmed receipts", icon: "check", tone: "success" },
          { label: "Outstanding due", value: formatMoney(totalOutstanding, accounts[0]?.currency ?? "BDT"), helper: totalOutstanding > 0 ? "Excludes cancelled orders" : "All settled", icon: "activity", tone: totalOutstanding > 0 ? "warning" : "neutral" },
        ]}
      />

      {query.success ? <div className="notice-box notice-success"><strong>Success</strong><p>{query.success}</p></div> : null}
      {query.error ? <div className="notice-box notice-danger"><strong>Action required</strong><p>{query.error}</p></div> : null}

      {selectedAccount && selectedAccountMeta ? (
        <GatewayPayModal
          accountId={selectedAccount.id}
          activeGateways={resolveGatewaysForAccount(selectedAccount)}
          amountDue={selectedAccount.balance.amountDue}
          currency={selectedAccount.currency}
          defaultBilling={defaultBilling}
          defaultOpen
          hideTrigger
          initiateAction="/api/payments/gateway/initiate"
          key={selectedAccount.id}
          manualAccounts={manualAccounts}
          modalTitle={`Pay ${selectedAccount.referenceCode}`}
          netPaid={selectedAccount.balance.netPaid}
          onlineIdentityReady={onlineIdentityReady}
          onlineProviders={onlineProviders}
          outstanding={selectedAccount.balance.outstanding}
          pendingTotal={selectedAccountMeta.genuinePending}
          referenceCode={selectedAccount.referenceCode}
          requestKeyPrefix={`dashboard:${selectedAccount.id}:${requestKeyNonce}:auto`}
          returnTo="/dashboard/payments"
          subtitle={selectedAccount.description}
        />
      ) : null}

      {accounts.length ? (
        <SectionCard
          description={`${filteredAccounts.length} of ${accounts.length} bill${accounts.length === 1 ? "" : "s"} shown.`}
          title="Bills & receipts"
          action={
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: "", label: "All" },
                { key: "UNPAID", label: "Unpaid" },
                { key: "PAID", label: "Paid" },
                { key: "FAILED", label: "Failed" },
                { key: "CANCELLED", label: "Cancelled" },
              ].map((tab) => {
                const active = activeStatusFilter === tab.key;
                return (
                  <Link
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-semibold transition",
                      active
                        ? "border-emerald-700 bg-emerald-700 !text-white"
                        : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground",
                    )}
                    href={tab.key ? `/dashboard/payments?status=${tab.key}` : "/dashboard/payments"}
                    key={tab.key || "all"}
                    style={active ? { color: "#ffffff" } : undefined}
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </div>
          }
        >
          <div className="data-table-wrap hidden md:block">
            <Table className="data-table">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Bill &amp; reference</TableHead>
                  <TableHead>Due / Paid</TableHead>
                  <TableHead>Payment status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAccounts.map((account) => {
                  const latestTx = account.transactions[0] ?? null;
                  const meta = getAccountPaymentMeta(account);
                  return (
                    <TableRow key={account.id}>
                      <TableCell>
                        <strong>{meta.displayDomain} · {meta.displayRef}</strong>
                        <span>{account.description}</span>
                      </TableCell>
                      <TableCell>
                        <strong>{formatMoney(account.balance.amountDue, account.currency)}</strong>
                        <span>
                          Paid {formatMoney(account.balance.netPaid, account.currency)}
                          {!meta.isCancelled && account.balance.outstanding > 0 ? ` · Due ${formatMoney(account.balance.outstanding, account.currency)}` : ""}
                        </span>
                      </TableCell>
                      <TableCell>
                        {meta.isCancelled ? (
                          <StatusBadge tone="danger">Cancelled</StatusBadge>
                        ) : meta.isSuperAdminApproved ? (
                          <StatusBadge tone="success">Approved by Super Admin</StatusBadge>
                        ) : (
                          <StatusBadge tone={tone(account.balance.status)}>{paymentStatusLabel(account.balance.status)}</StatusBadge>
                        )}
                        {meta.isSuperAdminApproved && meta.approvalReason ? (
                          <span>{meta.approvalReason}</span>
                        ) : latestTx ? (
                          <span>
                            {dateFormatter.format(latestTx.createdAt)} ·{" "}
                            {gatewayDisplayLabelFromTx(latestTx) ??
                              (latestTx.method ? paymentStatusLabel(latestTx.method) : "Recorded")}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-2">
                          {meta.canPayRow ? (
                            <GatewayPayModal
                              accountId={account.id}
                              activeGateways={resolveGatewaysForAccount(account)}
                              amountDue={account.balance.amountDue}
                              currency={account.currency}
                              defaultBilling={defaultBilling}
                              initiateAction="/api/payments/gateway/initiate"
                              manualAccounts={manualAccounts}
                              modalTitle={`Pay ${meta.displayRef}`}
                              netPaid={account.balance.netPaid}
                              onlineIdentityReady={onlineIdentityReady}
                              onlineProviders={onlineProviders}
                              outstanding={account.balance.outstanding}
                              pendingTotal={meta.genuinePending}
                              referenceCode={meta.displayRef}
                              requestKeyPrefix={`dashboard:${account.id}:${requestKeyNonce}`}
                              returnTo="/dashboard/payments"
                              subtitle={account.description}
                            />
                          ) : null}
                          <DocumentModalTrigger
                            accountId={account.id}
                            fullPageHref={`/dashboard/payments/${account.id}/invoice`}
                            kind="invoice"
                            label="Invoice"
                            variant="secondary"
                          />
                          {meta.canShowReceipt && meta.verifiedReceiptTx ? (
                            <DocumentModalTrigger
                              accountId={account.id}
                              fullPageHref={`/dashboard/payments/${account.id}/receipts/${meta.verifiedReceiptTx.id}`}
                              kind="receipt"
                              label="Receipt"
                              transactionId={meta.verifiedReceiptTx.id}
                              variant="secondary"
                            />
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <div className="grid gap-3 md:hidden">
            {filteredAccounts.map((account) => {
              const meta = getAccountPaymentMeta(account);
              return (
                <Card className="space-y-3 p-4" key={`mobile-${account.id}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <strong className="block truncate text-sm font-semibold text-foreground">
                        {paymentStatusLabel(account.domain)} · {meta.displayRef}
                      </strong>
                      <span className="block truncate text-xs text-muted-foreground">{account.description}</span>
                    </div>
                    {meta.isCancelled ? (
                      <StatusBadge tone="danger">Cancelled</StatusBadge>
                    ) : meta.isSuperAdminApproved ? (
                      <StatusBadge tone="success">Approved by Super Admin</StatusBadge>
                    ) : (
                      <StatusBadge tone={tone(account.balance.status)}>{paymentStatusLabel(account.balance.status)}</StatusBadge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                    <span>Due: <strong className="text-foreground">{formatMoney(account.balance.amountDue, account.currency)}</strong></span>
                    <span>Paid: <strong className="text-foreground">{formatMoney(account.balance.netPaid, account.currency)}</strong></span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {meta.canPayRow ? (
                      <GatewayPayModal
                        accountId={account.id}
                        activeGateways={resolveGatewaysForAccount(account)}
                        amountDue={account.balance.amountDue}
                        currency={account.currency}
                        defaultBilling={defaultBilling}
                        initiateAction="/api/payments/gateway/initiate"
                        modalTitle={`Pay ${meta.displayRef}`}
                        manualAccounts={manualAccounts}
                        netPaid={account.balance.netPaid}
                        onlineIdentityReady={onlineIdentityReady}
                        onlineProviders={onlineProviders}
                        outstanding={account.balance.outstanding}
                        pendingTotal={meta.genuinePending}
                        referenceCode={meta.displayRef}
                        requestKeyPrefix={`dashboard:${account.id}:${requestKeyNonce}:m`}
                        returnTo="/dashboard/payments"
                        subtitle={account.description}
                      />
                    ) : null}
                    <DocumentModalTrigger
                      accountId={account.id}
                      fullPageHref={`/dashboard/payments/${account.id}/invoice`}
                      kind="invoice"
                      label="Invoice"
                      variant="secondary"
                    />
                    {meta.canShowReceipt && meta.verifiedReceiptTx ? (
                      <DocumentModalTrigger
                        accountId={account.id}
                        fullPageHref={`/dashboard/payments/${account.id}/receipts/${meta.verifiedReceiptTx.id}`}
                        kind="receipt"
                        label="Receipt"
                        transactionId={meta.verifiedReceiptTx.id}
                        variant="secondary"
                      />
                    ) : null}
                  </div>
                </Card>
              );
            })}
          </div>
        </SectionCard>
      ) : (
        <SectionCard title="Bills & payments">
          <EmptyState icon="file" title="No payment bills yet" description="Bills and receipts appear after an appointment, paid wellness program, order, or paid course enrollment." />
        </SectionCard>
      )}
    </div>
  );
}
