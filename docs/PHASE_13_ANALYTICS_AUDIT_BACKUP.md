# Phase 13 — Reports, Analytics, Audit & Backup Hardening

Phase 13 builds on deployed Phase 12 commit `02f1dfdb19de4f8a7f59a0c61a27df11156f0840`.

## Scope

### Platform analytics
- Cross-module KPI view for healthcare, commerce, learning, finance, and audit activity.
- Date filters use Asia/Dhaka day boundaries and are limited to 366 days.
- Revenue uses verified Phase 9 payment ledger transactions, not mutable order/payment display state.
- Cross-module analytics requires the permission through an `ALL` data-scope role (or Primary Super Admin); CSV export has a separate global-scope permission.
- Top-product metrics exclude cancelled/refunded orders.

### Audit explorer
- Read-only audit trail with date, department, action, actor, and target filters.
- Sensitive-data views and authorization changes are surfaced as dedicated KPIs.
- Audit viewing/export is global operational evidence and therefore requires an `ALL` data-scope permission grant (or Primary Super Admin); export remains a separate permission.
- Raw metadata is intentionally not rendered/exported by the explorer because historical metadata may contain sensitive identifiers.

### Backup and recovery assurance
The existing Phase 4 encrypted restic backup architecture remains authoritative. Phase 13 hardens it instead of introducing a second backup system.

Phase 13 also preserves the previously selected operations mode. If `/etc/holy-life/ops.env` explicitly has both `CHECK_OFFSITE_BACKUP=false` and `CHECK_RESTORE_TEST=false`, the installation remains **local-only**: off-site backup, restore-test, and repository-check timers stay disabled, and monitoring does not require their success markers. If off-site mode is enabled, restic repository credentials remain mandatory and the repository integrity gate remains mandatory.

- `pg_dump -Fc` custom-format database archive.
- `pg_restore --list` archive-structure verification before upload.
- SHA-256 recorded in the backup manifest and rechecked before restore/restore-test.
- Daily encrypted off-site snapshots.
- Retention: at least 2 latest, 7 daily, 4 weekly, 6 monthly, 2 yearly.
- Weekly isolated restore test.
- Weekly restic repository check with a rotating 10% data subset.
- Monitor considers stale backup, restore-test, and repository-check markers failures.
- Operational job outcomes can be reported into `OperationalRun` through a bearer-authenticated endpoint that the VPS reporter calls over the loopback application listener by default.
- Operational telemetry excludes credentials and database contents.

## Restore boundary

`ops/backup/restore-latest.sh` remains destructive and terminal-only. It refuses execution unless:

```text
CONFIRM_RESTORE=YES_RESTORE_HOLY_LIFE
```

The admin backup page is intentionally read-only. Phase 13 does not expose a browser restore button.

## Operations reporting

`OPERATIONS_REPORT_SECRET` must match in:

- `/opt/holy-life/.env.production`
- `/etc/holy-life/ops.env`

`setup/CONFIGURE_PHASE13_OPERATIONS_WINDOWS.ps1` generates and synchronizes this secret on the VPS without writing it to the repository.

The operations scripts send status to the application over the VPS loopback interface:

```text
http://127.0.0.1:<APP_BIND_PORT>/api/internal/operations/report
```

The endpoint uses constant-time bearer-secret comparison and bounded payload validation.

## Recovery objectives

Initial operating objectives:

- Backup cadence/RPO target: <= 24 hours.
- Restore-test cadence: <= 7 days.
- Repository-integrity check cadence: <= 7 days.

These are operational targets, not guarantees. Actual recovery time depends on database size, network throughput, object-storage availability, and VPS capacity.

## Pending earlier acceptance

Phase 13 does not claim the following previously deferred acceptance work is complete:

- Phase 11 SSLCOMMERZ sandbox payment acceptance.
- Phase 12 clinical browser acceptance.

Those remain explicit project QA backlog items.
