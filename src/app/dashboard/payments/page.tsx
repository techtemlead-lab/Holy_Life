import { randomUUID } from "node:crypto";
import { GatewayPayModal } from "@/components/appointments/appointment-pay-modal";
import { DocumentModalTrigger } from "@/components/finance/document-modal-trigger";
import { MemberStatStrip } from "@/components/dashboard/member-ui";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { listUserPaymentAccounts } from "@/lib/finance/queries";
import {
  gatewayDisplayLabelFromTx,
  isUncompletedExternalGatewayTx,
  paymentStatusLabel,
} from "@/lib/finance/status";
import { availablePaymentGatewayProviders } from "@/lib/payments/gateway/config";
import { listActiveRuntimeGateways } from "@/lib/payments/gateway/runtime";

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
  searchParams: Promise<{ success?: string; error?: string; pay?: string }>;
}) {
  const session = await requireAuthenticatedSession("/dashboard/payments");
  const query = await searchParams;
  const [accounts, activeGateways, defaultAddress] = await Promise.all([
    listUserPaymentAccounts(session.user.id),
    listActiveRuntimeGateways(),
    db.commerceAddress.findFirst({
      where: { userId: session.user.id },
      orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
      select: { addressLine1: true, city: true, district: true, postalCode: true },
    }),
  ]);

  const appointmentIds = accounts
    .filter((account) => account.domain === "HEALTHCARE" && account.referenceType === "Appointment")
    .map((account) => account.referenceId);

  const appointmentDoctors = appointmentIds.length
    ? await db.appointment.findMany({
        where: { id: { in: appointmentIds } },
        select: { id: true, doctorId: true },
      })
    : [];
  const doctorIdByAppointmentId = new Map(
    appointmentDoctors.map((row) => [row.id, row.doctorId]),
  );
  const uniqueDoctorIds = [...new Set(appointmentDoctors.map((row) => row.doctorId))];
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

  const totalPaid = accounts.reduce((sum, account) => sum + account.balance.netPaid, 0);
  const totalOutstanding = accounts.reduce((sum, account) => sum + account.balance.outstanding, 0);

  const getAccountPaymentMeta = (account: (typeof accounts)[number]) => {
    const genuinePending = account.transactions
      .filter((tx) => tx.type === "PAYMENT" && tx.status === "PENDING" && !isUncompletedExternalGatewayTx(tx))
      .reduce((sum, tx) => sum + Number(tx.amount), 0);
    const availableToPay = Math.max(
      0,
      Math.round((account.balance.outstanding - genuinePending) * 100) / 100,
    );
    const canPayRow =
      account.balance.outstanding > 0 &&
      account.balance.status !== "REFUNDED" &&
      availableToPay > 0;
    return {
      genuinePending,
      availableToPay,
      canPayRow,
    };
  };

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
          { label: "Payment accounts", value: String(accounts.length), helper: "Healthcare, courses & shop", icon: "file", tone: "neutral" },
          { label: "Verified paid", value: formatMoney(totalPaid, accounts[0]?.currency ?? "BDT"), helper: "Confirmed receipts", icon: "check", tone: "success" },
          { label: "Outstanding due", value: formatMoney(totalOutstanding, accounts[0]?.currency ?? "BDT"), helper: totalOutstanding > 0 ? "Click Pay to choose a gateway" : "All settled", icon: "activity", tone: totalOutstanding > 0 ? "warning" : "neutral" },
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
          description={`${accounts.length} payment account${accounts.length === 1 ? "" : "s"} linked to your Holy Life profile.`}
          title="Payments & invoices"
        >
          <div className="data-table-wrap hidden md:block">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Account &amp; reference</th>
                  <th>Due / Paid</th>
                  <th>Payment status</th>
                  <th>Invoice</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((account) => {
                  const latestTx = account.transactions[0] ?? null;
                  const meta = getAccountPaymentMeta(account);
                  return (
                    <tr key={account.id}>
                      <td>
                        <strong>{paymentStatusLabel(account.domain)} · {account.referenceCode}</strong>
                        <span>{account.description}</span>
                      </td>
                      <td>
                        <strong>{formatMoney(account.balance.amountDue, account.currency)}</strong>
                        <span>
                          Paid {formatMoney(account.balance.netPaid, account.currency)}
                          {account.balance.outstanding > 0 ? ` · Due ${formatMoney(account.balance.outstanding, account.currency)}` : ""}
                        </span>
                      </td>
                      <td>
                        <StatusBadge tone={tone(account.balance.status)}>{paymentStatusLabel(account.balance.status)}</StatusBadge>
                        {latestTx ? (
                          <span>
                            {dateFormatter.format(latestTx.createdAt)} ·{" "}
                            {gatewayDisplayLabelFromTx(latestTx) ??
                              (latestTx.method ? paymentStatusLabel(latestTx.method) : "Recorded")}
                          </span>
                        ) : null}
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-2">
                          {meta.canPayRow ? (
                            <GatewayPayModal
                              accountId={account.id}
                              activeGateways={resolveGatewaysForAccount(account)}
                              amountDue={account.balance.amountDue}
                              currency={account.currency}
                              defaultBilling={defaultBilling}
                              initiateAction="/api/payments/gateway/initiate"
                              modalTitle={`Pay ${account.referenceCode}`}
                              netPaid={account.balance.netPaid}
                              onlineIdentityReady={onlineIdentityReady}
                              onlineProviders={onlineProviders}
                              outstanding={account.balance.outstanding}
                              pendingTotal={meta.genuinePending}
                              referenceCode={account.referenceCode}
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
                          {latestTx ? (
                            <DocumentModalTrigger
                              accountId={account.id}
                              fullPageHref={`/dashboard/payments/${account.id}/receipts/${latestTx.id}`}
                              kind="receipt"
                              label="Receipt"
                              transactionId={latestTx.id}
                              variant="secondary"
                            />
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 md:hidden">
            {accounts.map((account) => {
              const latestTx = account.transactions[0] ?? null;
              const meta = getAccountPaymentMeta(account);
              return (
                <Card className="space-y-3 p-4" key={`mobile-${account.id}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <strong className="block truncate text-sm font-semibold text-foreground">
                        {paymentStatusLabel(account.domain)} · {account.referenceCode}
                      </strong>
                      <span className="block truncate text-xs text-muted-foreground">{account.description}</span>
                    </div>
                    <StatusBadge tone={tone(account.balance.status)}>{paymentStatusLabel(account.balance.status)}</StatusBadge>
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
                        modalTitle={`Pay ${account.referenceCode}`}
                        netPaid={account.balance.netPaid}
                        onlineIdentityReady={onlineIdentityReady}
                        onlineProviders={onlineProviders}
                        outstanding={account.balance.outstanding}
                        pendingTotal={meta.genuinePending}
                        referenceCode={account.referenceCode}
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
                    {latestTx ? (
                      <DocumentModalTrigger
                        accountId={account.id}
                        fullPageHref={`/dashboard/payments/${account.id}/receipts/${latestTx.id}`}
                        kind="receipt"
                        label="Receipt"
                        transactionId={latestTx.id}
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
        <SectionCard title="Payment accounts">
          <EmptyState icon="file" title="No payment account yet" description="Payment accounts appear after an appointment, paid wellness program, order, or paid course enrollment." />
        </SectionCard>
      )}
    </div>
  );
}
