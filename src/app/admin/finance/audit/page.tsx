import { redirect } from "next/navigation";
import { Check, ShieldCheck, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import { listFinanceAuditLogs } from "@/lib/finance/clinic-service";

export const dynamic = "force-dynamic";

const ROLE_MATRIX = [
  { capability: "View personal wallet & earnings", admin: true, accountant: false, receptionist: false, doctor: true },
  { capability: "Edit doctor visit-type fees", admin: true, accountant: true, receptionist: false, doctor: true },
  { capability: "Collect Cash / POS / MFS counter bills", admin: true, accountant: true, receptionist: true, doctor: false },
  { capability: "Add clinic charges (Reg / Serial / Lab)", admin: true, accountant: true, receptionist: true, doctor: false },
  { capability: "Open & close daily cash register", admin: true, accountant: true, receptionist: true, doctor: false },
  { capability: "Apply discounts / coupons / waivers", admin: true, accountant: true, receptionist: false, doctor: false },
  { capability: "Void transactions / charges / expenses", admin: true, accountant: true, receptionist: false, doctor: false },
  { capability: "Manage doctor commissions & payouts", admin: true, accountant: true, receptionist: false, doctor: false },
  { capability: "Approve & process cancellation refunds", admin: true, accountant: true, receptionist: false, doctor: false },
  { capability: "Record clinic expenses & verify cash", admin: true, accountant: true, receptionist: false, doctor: false },
  { capability: "Export CSV / Excel / PDF financial reports", admin: true, accountant: true, receptionist: false, doctor: false },
  { capability: "Hard-delete financial transactions", admin: false, accountant: false, receptionist: false, doctor: false },
];

export default async function FinanceAuditPage() {
  const session = await requireAdminSession("/admin/finance/audit");
  const canView =
    hasPermission(session.user, "system.audit.audit-log.view") ||
    hasPermission(session.user, "system.finance.payment.view");
  if (!canView) redirect("/admin?error=permission-denied");

  const logs = await listFinanceAuditLogs(120);

  return (
    <div className="admin-page space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Finance", href: "/admin/finance" },
          { label: "Audit log" },
        ]}
        eyebrow="7. Security, RBAC & Audit Trail"
        title="Transaction audit log & role permissions"
        description="Financial records are immutable — deletions are disabled in favor of VOIDED status with mandatory reasons. Every billing, discount, void, payout, expense, and refund event is logged."
      />

      <SectionCard
        title="Role-based finance permission matrix"
        description="Clear separation of duties between Admin, Accountant, Receptionist, and Doctor."
      >
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Capability</TableHead>
                <TableHead className="text-center">Admin / Finance Mgr</TableHead>
                <TableHead className="text-center">Accountant</TableHead>
                <TableHead className="text-center">Receptionist</TableHead>
                <TableHead className="text-center">Doctor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ROLE_MATRIX.map((row) => (
                <TableRow key={row.capability}>
                  <TableCell className="font-medium">{row.capability}</TableCell>
                  {[row.admin, row.accountant, row.receptionist, row.doctor].map((allowed, i) => (
                    <TableCell className="text-center" key={i}>
                      {allowed ? (
                        <span className="inline-flex size-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                          <Check className="size-3.5" />
                        </span>
                      ) : (
                        <span className="inline-flex size-6 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                          <X className="size-3.5" />
                        </span>
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SectionCard>

      <SectionCard
        title="Immutable finance transaction audit log"
        description={`Showing latest ${logs.length} financial audit events`}
      >
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Timestamp</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="whitespace-nowrap text-xs">
                    {log.createdAt.toLocaleString("en-BD", { timeZone: "Asia/Dhaka" })}
                  </TableCell>
                  <TableCell>
                    <strong>{log.actor?.name ?? "System"}</strong>
                    <span>{log.actor?.email ?? ""}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={log.targetType.includes("Void") ? "destructive" : log.action === "CREATE" ? "success" : "info"}>
                      {log.action}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <strong className="inline-flex items-center gap-1">
                      <ShieldCheck className="size-3.5 text-teal-600" />
                      {log.targetType}
                    </strong>
                    {log.targetId ? <span className="font-mono text-[10px]">{log.targetId}</span> : null}
                  </TableCell>
                  <TableCell className="max-w-[340px] truncate font-mono text-[11px] text-muted-foreground">
                    {log.metadata ? JSON.stringify(log.metadata) : "—"}
                  </TableCell>
                </TableRow>
              ))}
              {!logs.length ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell className="py-6 text-center text-muted-foreground" colSpan={5}>
                    No finance audit events recorded yet.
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
