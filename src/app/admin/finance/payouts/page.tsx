import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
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
import { PAYOUT_METHODS } from "@/lib/finance/clinic-rules";
import { getAllDoctorsFinanceLedger, listDoctorPayouts } from "@/lib/finance/clinic-service";

export const dynamic = "force-dynamic";

export default async function DoctorPayoutsPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  const session = await requireAdminSession("/admin/finance/payouts");
  const canView =
    hasPermission(session.user, "system.finance.commission.manage") ||
    hasPermission(session.user, "system.finance.payout.manage") ||
    hasPermission(session.user, "system.finance.payment.view");
  if (!canView) redirect("/admin?error=permission-denied");

  const query = await searchParams;
  const canCommission = hasPermission(session.user, "system.finance.commission.manage");
  const canPayout = hasPermission(session.user, "system.finance.payout.manage");

  const [ledger, payouts] = await Promise.all([
    getAllDoctorsFinanceLedger(),
    listDoctorPayouts(80),
  ]);

  const totals = ledger.reduce(
    (acc, row) => ({
      collected: acc.collected + row.collectedAmount,
      clinic: acc.clinic + row.clinicCommission,
      doctor: acc.doctor + row.doctorEarning,
      withdrawn: acc.withdrawn + row.withdrawnAmount,
      pending: acc.pending + row.pendingBalance,
    }),
    { collected: 0, clinic: 0, doctor: 0, withdrawn: 0, pending: 0 },
  );

  return (
    <div className="admin-page space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Finance", href: "/admin/finance" },
          { label: "Doctor payouts" },
        ]}
        eyebrow="3. Doctor Earning, Commission & Settlement"
        title="Commission rules & doctor payouts"
        description="Configure doctor-wise clinic revenue splits (% or fixed), monitor payable balances across all wallets, and record Bank/MFS payouts with transaction IDs."
        actions={
          <Link className="ui-button ui-button-secondary" href="/admin/finance/billing">
            Billing &amp; fees
          </Link>
        }
      />

      {query.success ? <div className="form-alert success">{query.success}</div> : null}
      {query.error ? <div className="form-alert error">{query.error}</div> : null}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="p-4">
          <span className="text-xs text-muted-foreground">Gross collected</span>
          <strong className="mt-1 block text-lg font-bold tabular-nums">{formatMoney(totals.collected)}</strong>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-muted-foreground">Clinic commission</span>
          <strong className="mt-1 block text-lg font-bold tabular-nums text-teal-700">{formatMoney(totals.clinic)}</strong>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-muted-foreground">Doctors earned</span>
          <strong className="mt-1 block text-lg font-bold tabular-nums">{formatMoney(totals.doctor)}</strong>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-muted-foreground">Already withdrawn</span>
          <strong className="mt-1 block text-lg font-bold tabular-nums text-emerald-700">{formatMoney(totals.withdrawn)}</strong>
        </Card>
        <Card className="border-amber-200 bg-amber-50/40 p-4 dark:border-amber-900 dark:bg-amber-950/20">
          <span className="text-xs text-amber-800 dark:text-amber-300">Pending payable</span>
          <strong className="mt-1 block text-lg font-bold tabular-nums text-amber-900 dark:text-amber-200">{formatMoney(totals.pending)}</strong>
        </Card>
      </div>

      {/* Commission Split Rules & Doctor Wallet Balances */}
      <SectionCard
        title="Doctor-wise commission rules & wallet ledger"
        description="Set the clinic/platform share per doctor (% percentage or fixed BDT per paid visit). Remaining share goes to the doctor's wallet."
      >
        <div className="data-table-wrap">
          <Table className="data-table min-w-[980px] text-xs">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="py-2.5 pr-3">Doctor</TableHead>
                <TableHead className="px-2 py-2.5">Visits</TableHead>
                <TableHead className="px-2 py-2.5">Collected</TableHead>
                <TableHead className="px-2 py-2.5">Clinic Share</TableHead>
                <TableHead className="px-2 py-2.5">Doctor Earning</TableHead>
                <TableHead className="px-2 py-2.5">Withdrawn</TableHead>
                <TableHead className="px-2 py-2.5">Pending Wallet</TableHead>
                <TableHead className="py-2.5 pl-3">Commission Rule (Clinic Share)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ledger.map((row) => (
                <TableRow key={row.doctorId}>
                  <TableCell className="py-3 pr-3">
                    <Link className="font-semibold text-teal-700 hover:underline" href={`/admin/healthcare/finance?doctorId=${row.doctorId}`}>
                      {row.doctorName}
                    </Link>
                    <span className="block text-[11px] text-muted-foreground">{row.departmentName}</span>
                  </TableCell>
                  <TableCell className="px-2 py-3 tabular-nums">{row.appointmentCount}</TableCell>
                  <TableCell className="px-2 py-3 tabular-nums font-medium">{formatMoney(row.collectedAmount)}</TableCell>
                  <TableCell className="px-2 py-3 tabular-nums text-teal-700">{formatMoney(row.clinicCommission)}</TableCell>
                  <TableCell className="px-2 py-3 tabular-nums font-semibold">{formatMoney(row.doctorEarning)}</TableCell>
                  <TableCell className="px-2 py-3 tabular-nums text-emerald-700">{formatMoney(row.withdrawnAmount)}</TableCell>
                  <TableCell className="px-2 py-3 tabular-nums font-bold text-amber-700">{formatMoney(row.pendingBalance)}</TableCell>
                  <TableCell className="py-2 pl-3">
                    {canCommission ? (
                      <form action="/api/admin/finance/commissions" className="flex flex-wrap items-center gap-1.5" method="post">
                        <input name="doctorId" type="hidden" value={row.doctorId} />
                        <select className="h-8 rounded border border-input bg-background px-1.5 text-[11px]" defaultValue={row.ruleType} name="ruleType">
                          <option value="PERCENTAGE">%</option>
                          <option value="FIXED">Fixed ৳</option>
                        </select>
                        <input
                          aria-label={`${row.doctorName} clinic share`}
                          className="h-8 w-16 rounded border border-input bg-background px-2 text-xs tabular-nums"
                          defaultValue={row.clinicShareValue}
                          min="0"
                          name="clinicShareValue"
                          step="0.01"
                          type="number"
                        />
                        <input
                          aria-label={`${row.doctorName} online clinic share`}
                          className="h-8 w-16 rounded border border-input bg-background px-2 text-xs tabular-nums"
                          defaultValue={row.onlineClinicShareValue ?? ""}
                          min="0"
                          name="onlineClinicShareValue"
                          placeholder="Online"
                          step="0.01"
                          type="number"
                        />
                        <button className="ui-button ui-button-secondary !h-8 !px-2.5 !text-xs" type="submit">
                          Save
                        </button>
                      </form>
                    ) : (
                      <span className="text-muted-foreground">
                        {row.ruleType === "PERCENTAGE" ? `${row.clinicShareValue}%` : `BDT ${row.clinicShareValue}`}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SectionCard>

      {/* Record Doctor Payout / Settlement */}
      {canPayout ? (
        <SectionCard
          title="Record doctor payout / settlement"
          description="Log Bank transfer, bKash, Nagad, Rocket, or Cash handover to settle a doctor's pending wallet balance."
        >
          <form action="/api/admin/finance/payouts" className="grid grid-cols-1 gap-3 md:grid-cols-4" method="post">
            <input name="intent" type="hidden" value="create" />
            <label className="form-field">
              <span>Doctor</span>
              <select className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" name="doctorId" required>
                <option value="">Select doctor...</option>
                {ledger.map((d) => (
                  <option key={d.doctorId} value={d.doctorId}>
                    {d.doctorName} (Pending: {formatMoney(d.pendingBalance)})
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>Amount (BDT)</span>
              <input className="h-9 rounded-md border border-input bg-background px-2.5 text-xs tabular-nums" min="1" name="amount" required step="0.01" type="number" />
            </label>
            <label className="form-field">
              <span>Method</span>
              <select className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" name="method">
                {PAYOUT_METHODS.map((m) => (
                  <option key={m.key} value={m.key}>{m.label}</option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>Status</span>
              <select className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" defaultValue="PAID" name="status">
                <option value="PENDING">Pending</option>
                <option value="PROCESSING">Processing</option>
                <option value="PAID">Paid / Transferred</option>
              </select>
            </label>
            <label className="form-field md:col-span-2">
              <span>Bank / MFS account details</span>
              <input className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" name="accountDetails" placeholder="e.g., DBBL A/C 110.101.XXXX / bKash 017XXXXXXXX" required />
            </label>
            <label className="form-field">
              <span>Transaction ID</span>
              <input className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" name="transactionRef" placeholder="e.g., TRX984210" />
            </label>
            <label className="form-field">
              <span>Transfer date</span>
              <input className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" name="transferDate" type="date" />
            </label>
            <label className="form-field md:col-span-3">
              <span>Settlement note (optional)</span>
              <input className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" name="note" placeholder="Period note or reference" />
            </label>
            <div className="flex items-end">
              <button className="ui-button ui-button-primary !h-9 w-full !text-xs" type="submit">
                Record payout
              </button>
            </div>
          </form>
        </SectionCard>
      ) : null}

      {/* Payout History */}
      <SectionCard title="Payout & settlement history" description={`${payouts.length} payout record(s)`}>
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Code</TableHead>
                <TableHead>Doctor</TableHead>
                <TableHead>Method &amp; Account</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Transfer / TrxID</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Update</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payouts.map((p) => (
                <TableRow key={p.id}>
                  <TableCell><strong>{p.code}</strong><span>{p.createdAt.toLocaleDateString("en-BD")}</span></TableCell>
                  <TableCell><strong>{p.doctor.name}</strong><span>{p.doctor.code}</span></TableCell>
                  <TableCell><strong>{p.method}</strong><span>{p.accountDetails}</span></TableCell>
                  <TableCell className="tabular-nums font-semibold">{formatMoney(p.amount, p.currency)}</TableCell>
                  <TableCell>
                    <strong>{p.transactionRef ?? "—"}</strong>
                    <span>{p.transferDate ? p.transferDate.toISOString().slice(0, 10) : "Pending date"}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={p.status === "PAID" ? "success" : p.status === "CANCELLED" ? "destructive" : "warning"}>
                      {p.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {canPayout && p.status !== "PAID" && p.status !== "CANCELLED" ? (
                      <form action="/api/admin/finance/payouts" className="flex flex-wrap items-center gap-1" method="post">
                        <input name="intent" type="hidden" value="status" />
                        <input name="payoutId" type="hidden" value={p.id} />
                        <input className="h-7 w-24 rounded border border-input bg-background px-1.5 text-[11px]" name="transactionRef" placeholder="TrxID" />
                        <button className="rounded bg-emerald-600 px-2 py-1 text-[10.5px] font-semibold text-white hover:bg-emerald-700" name="status" type="submit" value="PAID">
                          Mark Paid
                        </button>
                        <button className="rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[10.5px] font-semibold text-rose-700" name="status" type="submit" value="CANCELLED">
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">{p.processedBy?.name ?? "Locked"}</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {!payouts.length ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell className="py-6 text-center text-muted-foreground" colSpan={7}>
                    No doctor payouts recorded yet.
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
