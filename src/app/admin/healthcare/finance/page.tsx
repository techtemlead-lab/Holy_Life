import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, FileText, ReceiptText, Send, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requireAdminSession } from "@/lib/auth/authorization";
import { hasPermission, isDoctorUser } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { FINANCE_FEE_TYPES, PAYOUT_METHODS } from "@/lib/finance/clinic-rules";
import { getDoctorWalletLedger } from "@/lib/finance/clinic-service";

export const dynamic = "force-dynamic";

export default async function DoctorFinanceWalletPage({
  searchParams,
}: {
  searchParams: Promise<{ doctorId?: string; status?: string; success?: string; error?: string }>;
}) {
  const session = await requireAdminSession("/admin/healthcare/finance");
  const canManageAll =
    hasPermission(session.user, "system.finance.payout.manage") ||
    hasPermission(session.user, "system.finance.commission.manage");
  const canOwnWallet =
    isDoctorUser(session.user) ||
    hasPermission(session.user, "system.finance.doctor-wallet.view") ||
    hasPermission(session.user, "healthcare.doctors.schedule.manage");
  if (!canOwnWallet && !canManageAll) redirect("/admin?error=permission-denied");

  const query = await searchParams;
  const ownDoctor = await db.doctorProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true, name: true },
  });

  const allDoctors = canManageAll
    ? await db.doctorProfile.findMany({
        where: { status: { not: "ARCHIVED" } },
        select: { id: true, name: true, code: true },
        orderBy: { name: "asc" },
      })
    : [];

  const targetDoctorId =
    canManageAll && query.doctorId
      ? query.doctorId
      : ownDoctor?.id ?? allDoctors[0]?.id ?? null;

  if (!targetDoctorId) {
    return (
      <div className="admin-page space-y-6">
        <PageHeader
          eyebrow="Doctor Finance & Wallet"
          title="My earnings & wallet"
          description="No active doctor profile is linked to this account yet. Ask an administrator to link your user account to a DoctorProfile."
        />
      </div>
    );
  }

  const isViewingOwnDoctor = Boolean(ownDoctor && ownDoctor.id === targetDoctorId);
  const wallet = await getDoctorWalletLedger(targetDoctorId);
  const summary = wallet.summary;
  const feeProfile = wallet.feeProfile;
  const statusFilter = query.status?.toUpperCase() || "ALL";
  const visibleTransactions =
    statusFilter === "ALL"
      ? wallet.transactions
      : wallet.transactions.filter((t) => t.accountStatus === statusFilter);

  const exportHref = `/api/admin/finance/doctor-statement.csv${canManageAll && query.doctorId ? `?doctorId=${encodeURIComponent(query.doctorId)}` : ""}`;
  const currentPath = `/admin/healthcare/finance${canManageAll && query.doctorId ? `?doctorId=${encodeURIComponent(query.doctorId)}` : ""}`;

  return (
    <div className="admin-page space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Dashboard", href: "/admin" },
          { label: "Finance & wallet" },
        ]}
        eyebrow="Doctor Finance, Fees & Wallet"
        title={summary ? `${summary.doctorName} — Finance & Wallet` : "Doctor finance & wallet"}
        description="Track total earned income, clinic commission split, pending withdrawable balance, payout requests, consultation receipts, and visit-type fees."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link className="ui-button ui-button-secondary !text-xs" href={exportHref}>
              <Download className="mr-1.5 size-3.5" />
              Export CSV
            </Link>
            {canManageAll && allDoctors.length > 1 ? (
              <div className="flex flex-wrap gap-1.5">
                {allDoctors.slice(0, 4).map((d) => (
                  <Link
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${d.id === targetDoctorId ? "border-teal-600 bg-teal-600 text-white" : "border-border bg-card"}`}
                    href={`/admin/healthcare/finance?doctorId=${d.id}`}
                    key={d.id}
                  >
                    {d.name}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        }
      />

      {query.success ? <div className="form-alert success">{query.success}</div> : null}
      {query.error ? <div className="form-alert error">{query.error}</div> : null}

      {summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card className="p-4">
            <span className="text-xs text-muted-foreground">Gross Collected</span>
            <strong className="mt-1 block text-lg font-bold tabular-nums">{formatMoney(summary.collectedAmount)}</strong>
            <small className="text-[11px] text-muted-foreground">{summary.appointmentCount} visits</small>
          </Card>
          <Card className="p-4">
            <span className="text-xs text-muted-foreground">Clinic Commission</span>
            <strong className="mt-1 block text-lg font-bold tabular-nums text-teal-700">{formatMoney(summary.clinicCommission)}</strong>
            <small className="text-[11px] text-muted-foreground">
              {summary.ruleType === "PERCENTAGE" ? `${summary.clinicShareValue}% split` : `Fixed BDT ${summary.clinicShareValue}/visit`}
            </small>
          </Card>
          <Card className="border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
            <span className="text-xs text-emerald-800 dark:text-emerald-300">Total Net Income</span>
            <strong className="mt-1 block text-lg font-bold tabular-nums text-emerald-900 dark:text-emerald-200">{formatMoney(summary.doctorEarning)}</strong>
          </Card>
          <Card className="p-4">
            <span className="text-xs text-muted-foreground">Withdrawn Amount</span>
            <strong className="mt-1 block text-lg font-bold tabular-nums">{formatMoney(summary.withdrawnAmount)}</strong>
            <small className="text-[11px] text-muted-foreground">
              {summary.processingPayoutAmount > 0 ? `+${formatMoney(summary.processingPayoutAmount)} pending` : "Settled payouts"}
            </small>
          </Card>
          <Card className="border-amber-200 bg-amber-50/40 p-4 dark:border-amber-900 dark:bg-amber-950/20">
            <span className="flex items-center gap-1 text-xs text-amber-800 dark:text-amber-300">
              <Wallet className="size-3.5" /> Pending Balance
            </span>
            <strong className="mt-1 block text-lg font-bold tabular-nums text-amber-900 dark:text-amber-200">{formatMoney(summary.pendingBalance)}</strong>
            <small className="text-[11px] text-amber-700">Available for payout</small>
          </Card>
        </div>
      ) : null}

      {/* Request Payout / Withdrawal (Doctor Self-Service) */}
      {isViewingOwnDoctor && summary ? (
        <SectionCard
          title="Request payout / withdrawal"
          description="Submit a withdrawal request from your available wallet balance. Finance & Accounts will transfer via Bank or MFS and update your receipt."
        >
          {summary.pendingBalance > 0 ? (
            <form action="/api/admin/finance/doctor-payout-request" className="grid grid-cols-1 gap-3 md:grid-cols-4" method="post">
              <label className="form-field">
                <span>Amount (BDT)</span>
                <input
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-xs tabular-nums"
                  defaultValue={summary.pendingBalance.toFixed(2)}
                  max={summary.pendingBalance.toFixed(2)}
                  min="1"
                  name="amount"
                  required
                  step="0.01"
                  type="number"
                />
              </label>
              <label className="form-field">
                <span>Method</span>
                <select className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" name="method">
                  {PAYOUT_METHODS.map((m) => (
                    <option key={m.key} value={m.key}>{m.label}</option>
                  ))}
                </select>
              </label>
              <label className="form-field md:col-span-2">
                <span>Bank / MFS account details</span>
                <input
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                  name="accountDetails"
                  placeholder="e.g., bKash 017XXXXXXXX or Bank A/C number"
                  required
                />
              </label>
              <label className="form-field md:col-span-3">
                <span>Note (optional)</span>
                <input
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                  name="note"
                  placeholder="Optional reference or payout note"
                />
              </label>
              <div className="flex items-end">
                <button className="ui-button ui-button-primary !h-9 w-full !text-xs" type="submit">
                  <Send className="mr-1.5 size-3.5" />
                  Request payout
                </button>
              </div>
            </form>
          ) : (
            <p className="text-xs text-muted-foreground">
              Your available pending wallet balance is currently {formatMoney(0)}. New verified consultation payments will appear here automatically after clinic commission split.
            </p>
          )}
        </SectionCard>
      ) : null}

      {/* Visit-Type Fee Setup */}
      {feeProfile ? (
        <SectionCard
          title="My visit-type fee structure"
          description="Set separate consultation fees for New Visit, Follow-up, Report Showing, Online/Video Consultation, and Emergency visits."
        >
          <form action="/api/admin/finance/fees" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6" method="post">
            <input name="doctorId" type="hidden" value={feeProfile.id} />
            <input name="returnTo" type="hidden" value={currentPath} />
            {FINANCE_FEE_TYPES.map((ft) => (
              <label className="form-field" key={ft.key}>
                <span>{ft.label}</span>
                <input
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-xs tabular-nums"
                  defaultValue={feeProfile.fees[ft.key]}
                  min="0"
                  name={`fee_${ft.key}`}
                  step="0.01"
                  type="number"
                />
              </label>
            ))}
            <div className="flex items-end">
              <button className="ui-button ui-button-primary !h-9 w-full !text-xs" type="submit">
                Save my fees
              </button>
            </div>
          </form>
        </SectionCard>
      ) : null}

      {/* Consultation Earnings Ledger */}
      <SectionCard
        title="Consultation earnings & transaction history"
        description={`${visibleTransactions.length} appointment(s) with payment status, commission split, and invoice receipts.`}
      >
        <div className="mb-4 flex flex-wrap gap-2">
          {["ALL", "PAID", "PARTIAL", "UNPAID", "PENDING_VERIFICATION", "REFUNDED"].map((statusKey) => {
            const sp = new URLSearchParams();
            if (canManageAll && query.doctorId) sp.set("doctorId", query.doctorId);
            if (statusKey !== "ALL") sp.set("status", statusKey);
            const qs = sp.toString();
            const href = qs ? `/admin/healthcare/finance?${qs}` : "/admin/healthcare/finance";
            const active = statusFilter === statusKey;
            return (
              <Link
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${active ? "border-teal-600 bg-teal-600 text-white" : "border-border bg-secondary/40 text-foreground"}`}
                href={href}
                key={statusKey}
              >
                {statusKey === "PENDING_VERIFICATION" ? "Pending" : statusKey.charAt(0) + statusKey.slice(1).toLowerCase()}
              </Link>
            );
          })}
        </div>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Appointment</th>
                <th>Patient</th>
                <th>Payment</th>
                <th>Gross Fee</th>
                <th>Clinic Share</th>
                <th>My Earning</th>
                <th>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {visibleTransactions.map((t) => (
                <tr key={t.id}>
                  <td>
                    <strong className="font-mono">{t.code}</strong>
                    <span>{t.appointmentDate.toISOString().slice(0, 10)} · {t.consultationMode}</span>
                  </td>
                  <td><strong>{t.patientName}</strong><span>{t.patientPhone}</span></td>
                  <td>
                    <Badge variant={t.accountStatus === "PAID" ? "success" : t.accountStatus === "PARTIAL" ? "warning" : "outline"}>
                      {t.accountStatus}
                    </Badge>
                  </td>
                  <td className="tabular-nums">{formatMoney(t.grossAmount)}</td>
                  <td className="tabular-nums text-muted-foreground">{formatMoney(t.clinicCommission)}</td>
                  <td className="tabular-nums font-bold text-emerald-700">{formatMoney(t.doctorEarning)}</td>
                  <td>
                    {t.accountId ? (
                      <div className="flex items-center gap-1.5">
                        <Link className="inline-flex h-7 items-center gap-1 rounded border border-border px-2 text-[11px] font-medium hover:bg-secondary" href={`/admin/finance/invoices/${t.accountId}`}>
                          <ReceiptText className="size-3" /> View
                        </Link>
                        <Link className="inline-flex h-7 items-center gap-1 rounded border border-teal-200 bg-teal-50 px-2 text-[11px] font-semibold text-teal-800" href={`/api/admin/finance/invoices/${t.accountId}/pdf`}>
                          <FileText className="size-3" /> PDF
                        </Link>
                      </div>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">Auto on confirm</span>
                    )}
                  </td>
                </tr>
              ))}
              {!visibleTransactions.length ? (
                <tr><td className="py-6 text-center text-muted-foreground" colSpan={7}>No consultations match this filter.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Payout History */}
      <SectionCard title="Payout & withdrawal history" description="Bank / MFS settlements and pending withdrawal requests.">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Method &amp; Account</th>
                <th>Amount</th>
                <th>Transfer Date</th>
                <th>Transaction ID</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {wallet.payouts.map((p) => (
                <tr key={p.id}>
                  <td className="font-mono font-semibold">{p.code}</td>
                  <td><strong>{p.method}</strong><span>{p.accountDetails}</span></td>
                  <td className="tabular-nums font-semibold">{formatMoney(p.amount, p.currency)}</td>
                  <td>{p.transferDate ? p.transferDate.toISOString().slice(0, 10) : "Pending"}</td>
                  <td className="font-mono text-xs">{p.transactionRef ?? "—"}</td>
                  <td>
                    <Badge variant={p.status === "PAID" ? "success" : p.status === "CANCELLED" ? "destructive" : "warning"}>
                      {p.status}
                    </Badge>
                  </td>
                </tr>
              ))}
              {!wallet.payouts.length ? (
                <tr><td className="py-6 text-center text-muted-foreground" colSpan={6}>No payouts settled yet.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
