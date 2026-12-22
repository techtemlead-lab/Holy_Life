import { redirect } from "next/navigation";
import { Check, ShieldCheck, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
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
          <table className="data-table">
            <thead>
              <tr>
                <th>Capability</th>
                <th className="text-center">Admin / Finance Mgr</th>
                <th className="text-center">Accountant</th>
                <th className="text-center">Receptionist</th>
                <th className="text-center">Doctor</th>
              </tr>
            </thead>
            <tbody>
              {ROLE_MATRIX.map((row) => (
                <tr key={row.capability}>
                  <td className="font-medium">{row.capability}</td>
                  {[row.admin, row.accountant, row.receptionist, row.doctor].map((allowed, i) => (
                    <td className="text-center" key={i}>
                      {allowed ? (
                        <span className="inline-flex size-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                          <Check className="size-3.5" />
                        </span>
                      ) : (
                        <span className="inline-flex size-6 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                          <X className="size-3.5" />
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard
        title="Immutable finance transaction audit log"
        description={`Showing latest ${logs.length} financial audit events`}
      >
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Target</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="whitespace-nowrap text-xs">
                    {log.createdAt.toLocaleString("en-BD", { timeZone: "Asia/Dhaka" })}
                  </td>
                  <td>
                    <strong>{log.actor?.name ?? "System"}</strong>
                    <span>{log.actor?.email ?? ""}</span>
                  </td>
                  <td>
                    <Badge variant={log.targetType.includes("Void") ? "destructive" : log.action === "CREATE" ? "success" : "info"}>
                      {log.action}
                    </Badge>
                  </td>
                  <td>
                    <strong className="inline-flex items-center gap-1">
                      <ShieldCheck className="size-3.5 text-teal-600" />
                      {log.targetType}
                    </strong>
                    {log.targetId ? <span className="font-mono text-[10px]">{log.targetId}</span> : null}
                  </td>
                  <td className="max-w-[340px] truncate font-mono text-[11px] text-muted-foreground">
                    {log.metadata ? JSON.stringify(log.metadata) : "—"}
                  </td>
                </tr>
              ))}
              {!logs.length ? (
                <tr>
                  <td className="py-6 text-center text-muted-foreground" colSpan={5}>
                    No finance audit events recorded yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
