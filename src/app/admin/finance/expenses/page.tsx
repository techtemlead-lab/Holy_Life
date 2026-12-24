import { redirect } from "next/navigation";
import { Ban, CheckCircle2, Wallet } from "lucide-react";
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
import {
  COUNTER_PAYMENT_METHODS,
  EXPENSE_CATEGORIES,
  expenseCategoryLabel,
} from "@/lib/finance/clinic-rules";
import {
  computeLiveCashPosition,
  listClinicExpenses,
  listDailyCashRegisters,
} from "@/lib/finance/clinic-service";

export const dynamic = "force-dynamic";

export default async function FinanceExpensesAndCashPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  const session = await requireAdminSession("/admin/finance/expenses");
  const canView =
    hasPermission(session.user, "system.finance.expense.manage") ||
    hasPermission(session.user, "system.finance.cash-register.manage") ||
    hasPermission(session.user, "system.finance.payment.view");
  if (!canView) redirect("/admin?error=permission-denied");

  const query = await searchParams;
  const canExpense = hasPermission(session.user, "system.finance.expense.manage");
  const canCash = hasPermission(session.user, "system.finance.cash-register.manage");
  const canVerify =
    hasPermission(session.user, "system.finance.payment.verify") || canExpense;
  const canVoid = hasPermission(session.user, "system.finance.transaction.void");

  const [liveCash, registers, expenses] = await Promise.all([
    computeLiveCashPosition(),
    listDailyCashRegisters(25),
    listClinicExpenses({ take: 100 }),
  ]);

  const activeTotalExpense = expenses
    .filter((e) => !e.isVoided)
    .reduce((sum, e) => sum + Number(e.amount), 0);
  const openRegister = registers.find((r) => r.status === "OPEN") ?? null;

  return (
    <div className="admin-page space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Finance", href: "/admin/finance" },
          { label: "Expenses & cash" },
        ]}
        eyebrow="5. Expense Tracking & Daily Cash Register"
        title="Daily counter closing & clinic expenses"
        description="Track reception cashier collections, closing cash counts, variances & handovers alongside category-wise rent, salary, utility, marketing, and software expenses."
      />

      {query.success ? <div className="form-alert success">{query.success}</div> : null}
      {query.error ? <div className="form-alert error">{query.error}</div> : null}

      {/* Live Today's Cash Position */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="p-4">
          <span className="text-xs text-muted-foreground">Today Cash Collected</span>
          <strong className="mt-1 block text-lg font-bold tabular-nums text-emerald-700">{formatMoney(liveCash.systemCashCollected)}</strong>
          <small className="text-[11px] text-muted-foreground">{liveCash.dateStr}</small>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-muted-foreground">Today POS / Card</span>
          <strong className="mt-1 block text-lg font-bold tabular-nums">{formatMoney(liveCash.systemPosCollected)}</strong>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-muted-foreground">Today MFS / Online</span>
          <strong className="mt-1 block text-lg font-bold tabular-nums">{formatMoney(liveCash.systemMfsCollected)}</strong>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-muted-foreground">Today Cash Expenses</span>
          <strong className="mt-1 block text-lg font-bold tabular-nums text-rose-700">{formatMoney(liveCash.cashExpenses)}</strong>
        </Card>
        <Card className="p-4">
          <span className="text-xs text-muted-foreground">Today Cash Refunds</span>
          <strong className="mt-1 block text-lg font-bold tabular-nums text-amber-700">{formatMoney(liveCash.cashRefunds)}</strong>
        </Card>
      </div>

      {/* Section 1: Daily Cash Register */}
      <SectionCard
        title="Daily cash register (counter closing)"
        description="Open shift with float cash, close with physical counted cash, record handover recipient, and have Accountant/Admin verify."
      >
        {canCash ? (
          <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {!openRegister ? (
              <form action="/api/admin/finance/cash-register" className="space-y-3 rounded-xl border border-border bg-secondary/20 p-4" method="post">
                <input name="intent" type="hidden" value="open" />
                <strong className="flex items-center gap-2 text-sm font-semibold">
                  <Wallet className="size-4 text-teal-600" />
                  Open today&apos;s cash register
                </strong>
                <div className="grid grid-cols-2 gap-3">
                  <label className="form-field">
                    <span>Date</span>
                    <input className="h-9 rounded-md border border-input bg-background px-2 text-xs" defaultValue={liveCash.dateStr} name="registerDate" type="date" />
                  </label>
                  <label className="form-field">
                    <span>Opening float (BDT)</span>
                    <input className="h-9 rounded-md border border-input bg-background px-2 text-xs tabular-nums" defaultValue="0" min="0" name="openingCash" step="0.01" type="number" />
                  </label>
                </div>
                <button className="ui-button ui-button-primary !h-9 !text-xs" type="submit">
                  Open shift register
                </button>
              </form>
            ) : (
              <form action="/api/admin/finance/cash-register" className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900 dark:bg-emerald-950/20 md:col-span-2" method="post">
                <input name="intent" type="hidden" value="close" />
                <input name="registerId" type="hidden" value={openRegister.id} />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                    Active shift: {openRegister.code} ({openRegister.registerDate.toISOString().slice(0, 10)})
                  </strong>
                  <Badge variant="success">OPEN · Opening {formatMoney(openRegister.openingCash)}</Badge>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                  <label className="form-field">
                    <span>Counted closing cash (BDT)</span>
                    <input className="h-9 rounded-md border border-input bg-background px-2 text-xs tabular-nums" min="0" name="countedClosingCash" required step="0.01" type="number" />
                  </label>
                  <label className="form-field">
                    <span>Handover to (name)</span>
                    <input className="h-9 rounded-md border border-input bg-background px-2 text-xs" name="handoverTo" placeholder="e.g., Accounts Manager" required />
                  </label>
                  <label className="form-field md:col-span-2">
                    <span>Handover note</span>
                    <input className="h-9 rounded-md border border-input bg-background px-2 text-xs" name="handoverNote" placeholder="Envelope note or variance explanation" />
                  </label>
                </div>
                <button className="ui-button ui-button-primary !h-9 !text-xs" type="submit">
                  Close register &amp; record handover
                </button>
              </form>
            )}
          </div>
        ) : null}

        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Register</TableHead>
                <TableHead>Cashier</TableHead>
                <TableHead>Opening / Expected</TableHead>
                <TableHead>Counted / Variance</TableHead>
                <TableHead>Handover</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Verify</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {registers.map((reg) => (
                <TableRow key={reg.id}>
                  <TableCell><strong>{reg.code}</strong><span>{reg.registerDate.toISOString().slice(0, 10)}</span></TableCell>
                  <TableCell>{reg.cashier.name}</TableCell>
                  <TableCell className="tabular-nums">
                    <strong>Exp: {formatMoney(reg.expectedClosingCash)}</strong>
                    <span>Open: {formatMoney(reg.openingCash)} · Cash+: {formatMoney(reg.systemCashCollected)}</span>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    <strong>{reg.countedClosingCash != null ? formatMoney(reg.countedClosingCash) : "—"}</strong>
                    <span className={Number(reg.variance) !== 0 ? "text-rose-700 font-semibold" : "text-emerald-700"}>
                      Var: {formatMoney(reg.variance)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <strong>{reg.handoverTo ?? "—"}</strong>
                    <span>{reg.handoverNote ?? ""}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={reg.status === "VERIFIED" ? "success" : reg.status === "CLOSED" ? "info" : "warning"}>
                      {reg.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {canVerify && reg.status === "CLOSED" ? (
                      <form action="/api/admin/finance/cash-register" method="post">
                        <input name="intent" type="hidden" value="verify" />
                        <input name="registerId" type="hidden" value={reg.id} />
                        <button className="inline-flex h-7 items-center gap-1 rounded bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700" type="submit">
                          <CheckCircle2 className="size-3" /> Verify
                        </button>
                      </form>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">{reg.verifiedBy?.name ?? "—"}</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {!registers.length ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell className="py-6 text-center text-muted-foreground" colSpan={7}>
                    No cash register shifts recorded yet.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>

      {/* Section 2: Expense Entry & List */}
      <SectionCard
        title="Clinic & chamber expense tracking"
        description={`Total active expenses: ${formatMoney(activeTotalExpense)}. Voiding preserves audit trail.`}
      >
        {canExpense ? (
          <form action="/api/admin/finance/expenses" className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-border bg-secondary/20 p-4 md:grid-cols-4" method="post">
            <label className="form-field">
              <span>Category</span>
              <select className="h-9 rounded-md border border-input bg-background px-2 text-xs" name="category" required>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>{c.label}</option>
                ))}
              </select>
            </label>
            <label className="form-field md:col-span-2">
              <span>Expense title</span>
              <input className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" name="title" placeholder="e.g., Chamber Rent December / Receptionist Salary" required />
            </label>
            <label className="form-field">
              <span>Amount (BDT)</span>
              <input className="h-9 rounded-md border border-input bg-background px-2.5 text-xs tabular-nums" min="0.01" name="amount" required step="0.01" type="number" />
            </label>
            <label className="form-field">
              <span>Method</span>
              <select className="h-9 rounded-md border border-input bg-background px-2 text-xs" defaultValue="CASH" name="paymentMethod">
                {COUNTER_PAYMENT_METHODS.map((m) => (
                  <option key={m.key} value={m.key}>{m.label}</option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>Expense date</span>
              <input className="h-9 rounded-md border border-input bg-background px-2 text-xs" defaultValue={liveCash.dateStr} name="expenseDate" type="date" />
            </label>
            <label className="form-field">
              <span>Vendor / Payee</span>
              <input className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" name="vendor" placeholder="Optional payee" />
            </label>
            <label className="form-field">
              <span>Voucher / Ref No</span>
              <input className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" name="referenceNo" placeholder="Optional receipt #" />
            </label>
            <label className="form-field md:col-span-3">
              <span>Note</span>
              <input className="h-9 rounded-md border border-input bg-background px-2.5 text-xs" name="note" placeholder="Optional description" />
            </label>
            <div className="flex items-end">
              <button className="ui-button ui-button-primary !h-9 w-full !text-xs" type="submit">
                Record expense
              </button>
            </div>
          </form>
        ) : null}

        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Code &amp; Date</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Title &amp; Vendor</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status / Void</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {expenses.map((e) => (
                <TableRow key={e.id}>
                  <TableCell><strong>{e.code}</strong><span>{e.expenseDate.toISOString().slice(0, 10)}</span></TableCell>
                  <TableCell><Badge variant="outline">{expenseCategoryLabel(e.category)}</Badge></TableCell>
                  <TableCell>
                    <strong className={e.isVoided ? "line-through text-muted-foreground" : ""}>{e.title}</strong>
                    <span>{e.vendor ?? e.referenceNo ?? "—"}</span>
                  </TableCell>
                  <TableCell>{e.paymentMethod}</TableCell>
                  <TableCell className={`tabular-nums font-semibold ${e.isVoided ? "line-through text-muted-foreground" : ""}`}>
                    {formatMoney(e.amount, e.currency)}
                  </TableCell>
                  <TableCell>
                    {e.isVoided ? (
                      <div>
                        <Badge variant="secondary">VOIDED</Badge>
                        <span className="mt-0.5 block text-[10.5px] text-rose-700">{e.voidReason}</span>
                      </div>
                    ) : canVoid ? (
                      <form action="/api/admin/finance/billing/void" className="flex items-center gap-1" method="post">
                        <input name="targetType" type="hidden" value="EXPENSE" />
                        <input name="targetId" type="hidden" value={e.id} />
                        <input name="returnTo" type="hidden" value="/admin/finance/expenses" />
                        <input className="h-7 w-24 rounded border border-input bg-background px-1.5 text-[10.5px]" name="reason" placeholder="Reason" required />
                        <button className="inline-flex h-7 items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 text-[10.5px] font-semibold text-rose-700" type="submit">
                          <Ban className="size-3" /> Void
                        </button>
                      </form>
                    ) : (
                      <Badge variant="success">ACTIVE</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {!expenses.length ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell className="py-6 text-center text-muted-foreground" colSpan={6}>
                    No clinic expenses logged yet.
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
