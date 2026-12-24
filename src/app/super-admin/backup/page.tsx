import { ButtonLink, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { operationsSnapshot } from "@/lib/operations/queries";

export const dynamic = "force-dynamic";

function ageLabel(date: Date | null | undefined): string {
  if (!date) return "Never reported";
  const hours = Math.max(0, Math.floor((Date.now() - date.getTime()) / 3_600_000));
  if (hours < 1) return "Less than 1 hour ago";
  if (hours < 48) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function runTone(status: string): "success" | "danger" | "warning" | "neutral" {
  if (status === "SUCCEEDED") return "success";
  if (status === "FAILED") return "danger";
  if (status === "RUNNING") return "warning";
  return "neutral";
}

export default async function SuperAdminBackupPage() {
  await requireSuperAdminSession("/super-admin/backup");
  const data = await operationsSnapshot();

  return (
    <div className="admin-page">
      <PageHeader
        breadcrumbs={[{ label: "Super Admin", href: "/super-admin" }, { label: "Backup" }]}
        eyebrow="Owner recovery assurance"
        title="Backup & recovery evidence"
        description="Read-only owner visibility into backup, restore-test, and repository-integrity telemetry. Destructive restore actions remain outside the browser by design."
        actions={<ButtonLink href="/admin/operations/backups" icon="file" variant="secondary">Open operational view</ButtonLink>}
      />

      <div className="metric-grid metric-grid-four">
        <MetricCard icon="file" label="Latest backup" value={ageLabel(data.latestBackup?.finishedAt)} helper={data.latestBackup?.snapshotId ? `Snapshot ${data.latestBackup.snapshotId.slice(0, 12)}` : "No telemetry yet"} tone={data.latestBackup ? "success" : "warning"} />
        <MetricCard icon="activity" label="Restore verification" value={ageLabel(data.latestRestoreTest?.finishedAt)} helper="Isolated verification" tone={data.latestRestoreTest ? "success" : "warning"} />
        <MetricCard icon="shield" label="Repository check" value={ageLabel(data.latestRepositoryCheck?.finishedAt)} helper="Integrity evidence" tone={data.latestRepositoryCheck ? "success" : "warning"} />
        <MetricCard icon="reports" label="30-day failures" value={String(data.recentFailures)} helper="Operational jobs" tone={data.recentFailures ? "warning" : "success"} />
      </div>

      <SectionCard title="Safety boundary" description="Recovery is deliberately not exposed as a one-click web action.">
        <div className="settings-list">
          <div><span><strong>Telemetry only</strong><small>The panel stores bounded status, release, snapshot, and timing evidence—not backup data or encryption keys.</small></span><StatusBadge tone="success">Safe</StatusBadge></div>
          <div><span><strong>Restore execution</strong><small>Requires explicit terminal-side destructive confirmation and isolated verification.</small></span><StatusBadge tone="warning">Restricted</StatusBadge></div>
          <div><span><strong>Owner visibility</strong><small>Super Admin can review all recovery evidence without weakening the operational boundary.</small></span><StatusBadge tone="info">Read only</StatusBadge></div>
          <div><span><strong>File backup policy</strong><small>Uploaded clinical, product, and course media stored in PostgreSQL (<code>StoredMediaAsset</code>, <code>DoctorProfileImage</code>, <code>ProductImage</code>, <code>WellnessTransformationImage</code>, <code>AssignmentSubmissionFile</code>) are included atomically in every daily encrypted dump; any optional host directory at <code>UPLOAD_BACKUP_DIR</code> is bundled into the same Restic snapshot.</small></span><StatusBadge tone="success">Covered</StatusBadge></div>
        </div>
      </SectionCard>

      <SectionCard title="Recent operational runs">
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Started</TableHead><TableHead>Kind</TableHead><TableHead>Status</TableHead><TableHead>Host / release</TableHead><TableHead>Summary</TableHead></TableRow></TableHeader>
            <TableBody>
              {data.recentRuns.map((run) => (
                <TableRow key={run.id}>
                  <TableCell><strong>{run.startedAt.toLocaleDateString("en-BD")}</strong><span>{run.startedAt.toLocaleTimeString("en-BD")}</span></TableCell>
                  <TableCell>{run.kind}</TableCell>
                  <TableCell><StatusBadge tone={runTone(run.status)}>{run.status}</StatusBadge></TableCell>
                  <TableCell><strong>{run.host ?? "—"}</strong><span>{run.release?.slice(0, 12) ?? ""}</span></TableCell>
                  <TableCell><strong>{run.summary ?? "—"}</strong><span>{run.snapshotId ? `Snapshot ${run.snapshotId.slice(0, 16)}` : ""}</span></TableCell>
                </TableRow>
              ))}
              {!data.recentRuns.length ? <TableRow className="hover:bg-transparent"><TableCell colSpan={5}>No backup telemetry has been reported yet.</TableCell></TableRow> : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
