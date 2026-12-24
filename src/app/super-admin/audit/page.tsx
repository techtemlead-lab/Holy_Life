import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

const formatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const securityActions = new Set([
  "LOGIN",
  "LOGOUT",
  "REGISTER",
  "VERIFY",
  "PASSWORD_CHANGE",
  "SESSION_REVOKE",
  "STATUS_CHANGE",
  "ACCOUNT_LOCKED",
]);

export default async function AuditPage() {
  await requireSuperAdminSession();
  const events = await db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { actor: { select: { name: true, email: true, phone: true } } },
  });

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Super Admin", href: "/super-admin" }, { label: "Audit logs" }]}
        description="Recent authentication, status, session, and system activity recorded by the platform."
        eyebrow="Owner visibility"
        title="Audit logs"
      />
      <SectionCard title="Recent events" description="The newest 200 events are shown. Sensitive metadata is intentionally summarized.">
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent"><TableHead>Time</TableHead><TableHead>Actor</TableHead><TableHead>Action</TableHead><TableHead>Target</TableHead><TableHead>Source</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {events.map((event) => (
                <TableRow key={event.id}>
                  <TableCell><strong>{formatter.format(event.createdAt)}</strong><span>{event.department ?? "SYSTEM"}</span></TableCell>
                  <TableCell><strong>{event.actor?.name ?? "System / anonymous"}</strong><span>{event.actor?.email ?? event.actor?.phone ?? "No account"}</span></TableCell>
                  <TableCell><StatusBadge tone={securityActions.has(event.action) ? "info" : "neutral"}>{event.action.replaceAll("_", " ")}</StatusBadge></TableCell>
                  <TableCell><strong>{event.targetType}</strong><span>{event.targetId ?? "No target ID"}</span></TableCell>
                  <TableCell><strong>{event.ipAddress ?? "Not recorded"}</strong><span>Proxy trust: {process.env.TRUST_PROXY === "true" ? "enabled" : "disabled"}</span></TableCell>
                </TableRow>
              ))}
              {events.length === 0 ? <TableRow className="hover:bg-transparent"><TableCell colSpan={5}><span>No audit events recorded yet.</span></TableCell></TableRow> : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </>
  );
}
