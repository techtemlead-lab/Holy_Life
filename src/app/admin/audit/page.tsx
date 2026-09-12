import Link from "next/link";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireGlobalPermission } from "@/lib/auth/authorization";
import { hasGlobalPermission } from "@/lib/auth/session";
import { auditSummary, listAuditEvents, listAuthenticationEvents, securityOverview } from "@/lib/audit/queries";
import { AUDIT_ACTIONS, AUDIT_DEPARTMENTS, auditFilters } from "@/lib/audit/validation";

export const dynamic = "force-dynamic";

function eventTone(action: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (action === "ACCOUNT_LOCKED" || action === "LOGIN_FAILED" || action === "DELETE") return "danger";
  if (action === "VIEW_SENSITIVE_DATA" || action.includes("PERMISSION") || action.includes("ROLE")) return "warning";
  if (action === "LOGIN" || action === "VERIFY") return "success";
  return "neutral";
}


function metadataText(metadata: unknown, key: string): string | null {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  const value = (metadata as Record<string, unknown>)[key];
  return typeof value === "string" ? value : null;
}

function operationTone(status: string): "success" | "danger" | "warning" {
  if (status === "SUCCEEDED") return "success";
  if (status === "FAILED") return "danger";
  return "warning";
}

function operationLabel(kind: string): string {
  if (kind === "BACKUP") return "Off-site backup";
  if (kind === "RESTORE_TEST") return "Restore verification";
  return "Repository integrity";
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{
    from?: string;
    to?: string;
    action?: string;
    department?: string;
    search?: string;
  }>;
}) {
  const session = await requireGlobalPermission("system.audit.audit-log.view", "/admin/audit");
  const query = await searchParams;
  const filters = auditFilters(query);
  const [summary, events, security, authenticationEvents] = await Promise.all([
    auditSummary(filters),
    listAuditEvents(filters, 200),
    securityOverview(),
    listAuthenticationEvents(50),
  ]);

  const exportQuery = new URLSearchParams();
  for (const key of ["from", "to", "action", "department", "search"] as const) {
    if (query[key]) exportQuery.set(key, query[key]!);
  }

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="Security & accountability"
        title="Audit trail"
        description="Read-only actor, target, authentication, authorization, and sensitive-data access history."
        actions={hasGlobalPermission(session.user, "system.audit.audit-log.export") ? (
          <Link className="ui-button ui-button-secondary" href={`/api/admin/audit/export.csv?${exportQuery.toString()}`}>
            Export CSV
          </Link>
        ) : undefined}
      />

      <SectionCard title="Audit filters">
        <AutoFilterForm className="finance-filter-form">
          <label className="form-field"><span>From</span><input defaultValue={query.from ?? ""} name="from" type="date" /></label>
          <label className="form-field"><span>To</span><input defaultValue={query.to ?? ""} name="to" type="date" /></label>
          <label className="form-field">
            <span>Department</span>
            <select defaultValue={query.department ?? ""} name="department">
              <option value="">All departments</option>
              {AUDIT_DEPARTMENTS.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="form-field">
            <span>Action</span>
            <select defaultValue={query.action ?? ""} name="action">
              <option value="">All actions</option>
              {AUDIT_ACTIONS.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="form-field"><span>Actor / target</span><input defaultValue={query.search ?? ""} maxLength={120} name="search" placeholder="Name, email, target type or ID" /></label>
        </AutoFilterForm>
      </SectionCard>

      <div className="metric-grid metric-grid-four">
        <MetricCard icon="shield" label="Audit events" value={String(summary.total)} helper="Selected range" />
        <MetricCard icon="lock" label="Sensitive-data views" value={String(summary.sensitiveViews)} helper="Clinical and protected reads" tone="warning" />
        <MetricCard icon="profile" label="Authentication events" value={String(summary.loginEvents)} helper="Login, logout, lockout" tone="success" />
        <MetricCard icon="permission" label="Authorization changes" value={String(summary.permissionChanges)} helper="Roles and permissions" tone="commerce" />
      </div>


      <SectionCard
        title="Security monitoring"
        description="Live authentication, lockout, sensitive-access, and session signals from the last 24 hours."
      >
        <div className="metric-grid metric-grid-four">
          <MetricCard icon="shield" label="Failed sign-ins" value={String(security.failedLogins24h)} helper="Last 24 hours" tone="warning" />
          <MetricCard icon="lock" label="Lockouts" value={String(security.accountLocks24h)} helper="Last 24 hours" tone="warning" />
          <MetricCard icon="profile" label="Active sessions" value={String(security.activeSessions)} helper="Not revoked and not expired" tone="success" />
          <MetricCard icon="permission" label="Sensitive-data views" value={String(security.sensitiveViews24h)} helper="Last 24 hours" tone="commerce" />
        </div>
      </SectionCard>

      <SectionCard
        title="Backup & restore readiness"
        description="Latest server-reported off-site backup, isolated restore test, and repository-integrity evidence."
      >
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Control</th><th>Status</th><th>Finished</th><th>Release / snapshot</th><th>Summary</th></tr>
            </thead>
            <tbody>
              {security.backupRuns.map(({ kind, run }) => (
                <tr key={kind}>
                  <td><strong>{operationLabel(kind)}</strong></td>
                  <td>{run ? <StatusBadge tone={operationTone(run.status)}>{run.status}</StatusBadge> : <StatusBadge tone="warning">NO EVIDENCE</StatusBadge>}</td>
                  <td>{run?.finishedAt ? run.finishedAt.toLocaleString("en-BD") : "—"}</td>
                  <td><strong>{run?.release?.slice(0, 12) ?? "—"}</strong><span>{run?.snapshotId?.slice(0, 16) ?? ""}</span></td>
                  <td>{run?.summary ?? "No operational run has been reported yet."}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard
        title="Authentication activity"
        description="Recent successful sign-ins, failed sign-ins, logouts, and lockout events. Login identifiers are stored only as keyed hashes."
      >
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Time</th><th>Event</th><th>Actor</th><th>Surface</th><th>Source</th></tr>
            </thead>
            <tbody>
              {authenticationEvents.map((event) => (
                <tr key={event.id}>
                  <td><strong>{event.createdAt.toLocaleDateString("en-BD")}</strong><span>{event.createdAt.toLocaleTimeString("en-BD")}</span></td>
                  <td><StatusBadge tone={eventTone(event.action)}>{event.action}</StatusBadge></td>
                  <td><strong>{event.actor?.name ?? "Anonymous / unresolved"}</strong><span>{event.actor?.email ?? ""}</span></td>
                  <td>{metadataText(event.metadata, "surface") ?? "—"}</td>
                  <td><strong>{event.ipAddress ?? "—"}</strong><span>{event.userAgent ? event.userAgent.slice(0, 72) : ""}</span></td>
                </tr>
              ))}
              {!authenticationEvents.length ? <tr><td colSpan={5}>No authentication events have been recorded yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Recent audit events" description={`Showing up to 200 events. ${summary.total} matched the selected filters.`}>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Time</th><th>Action</th><th>Actor</th><th>Department</th><th>Target</th><th>Source</th></tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id}>
                  <td><strong>{event.createdAt.toLocaleDateString("en-BD")}</strong><span>{event.createdAt.toLocaleTimeString("en-BD")}</span></td>
                  <td><StatusBadge tone={eventTone(event.action)}>{event.action}</StatusBadge></td>
                  <td><strong>{event.actor?.name ?? "System / anonymous"}</strong><span>{event.actor?.email ?? ""}</span></td>
                  <td>{event.department ?? "SYSTEM"}</td>
                  <td><strong>{event.targetType}</strong><span>{event.targetId ?? "—"}</span></td>
                  <td><strong>{event.ipAddress ?? "—"}</strong><span>{event.userAgent ? event.userAgent.slice(0, 72) : ""}</span></td>
                </tr>
              ))}
              {!events.length ? <tr><td colSpan={6}>No audit events matched the selected filters.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
