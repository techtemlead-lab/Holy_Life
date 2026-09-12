# Holy Life Production Operations

## Backup policy

A custom-format PostgreSQL dump and the minimum release recovery bundle are encrypted by restic and stored in an S3-compatible off-site repository such as Cloudflare R2.

Default retention is:

- seven daily snapshots;
- four weekly snapshots;
- six monthly snapshots;
- two yearly snapshots;
- at least two recent snapshots.

A weekly automated restore creates an isolated temporary database, restores the latest snapshot, verifies Prisma migration history and critical application tables, verifies the database-backed media tables used by managed media/doctor/product/transformation images, then deletes the temporary database.

A separate repository-integrity timer checks restic metadata and a rotating subset of stored data. These three evidence streams are intentionally independent:

- backup creation;
- restore verification;
- repository integrity.

## Monitoring

A systemd timer checks every five minutes:

- public health endpoint;
- application and PostgreSQL containers;
- disk and memory thresholds;
- CPU load;
- TLS certificate expiry;
- backup freshness;
- restore-test freshness;
- repository-integrity freshness.

Telegram and SMTP alerts are optional and configured through `/etc/holy-life/ops.env`. Alerts are de-duplicated and a recovery notification is sent when health returns.

## Logs

Holy Life containers use the journald driver. Journald stores compressed persistent logs with a 1 GB maximum and 14-day retention. A daily diagnostics snapshot captures service, firewall, Fail2ban, Docker, disk, and timer state.

Useful commands:

```bash
sudo journalctl -t holy-life-monitor -n 200 --no-pager
sudo journalctl CONTAINER_TAG='holy-life-holy-life-app-1' -n 300 --no-pager
sudo systemctl list-timers 'holy-life-*' --all
sudo /opt/holy-life/ops/logs/collect-diagnostics.sh
```

## Security controls

- key-only SSH after a verified `holyops` login;
- root SSH login disabled only after verification;
- Fail2ban for SSH;
- UFW rate-limited SSH and explicit HTTP/HTTPS rules;
- unattended security upgrades;
- safe kernel network settings;
- auditd;
- non-root, read-only application container;
- all Linux capabilities dropped from application/migrator;
- no-new-privileges;
- resource and process limits;
- direct pinned Trivy CLI image scanning;
- custom high-confidence repository secret scanning;
- production dependency audit;
- database-backed login throttling plus per-IP brute-force throttling;
- durable failed-login and lockout audit visibility.

## Systemd schedule

Core operations timers are:

- `holy-life-offsite-backup.timer`: daily encrypted off-site backup;
- `holy-life-restore-test.timer`: weekly isolated restore verification;
- `holy-life-restic-check.timer`: weekly repository-integrity verification;
- `holy-life-monitor.timer`: every five minutes;
- `holy-life-diagnostics.timer`: daily diagnostics;
- `holy-life-messaging-dispatch.timer`: background messaging dispatcher;
- `holy-life-payment-reconcile.timer`: payment reconciliation worker.

Use the timer definitions under `ops/systemd/` as the authoritative scheduling source if a schedule changes.

## Deployment preflight

Client production deployment runs `deploy/production-preflight.sh` before the release is allowed to proceed. The preflight validates immutable image references, required environment contracts, backup configuration, timer enablement, compose resolution, HTTPS origin, secret-file permissions, and deployment disk capacity without printing secret values.

Provider acceptance remains separate. Disabled authentication delivery, messaging, or payment providers are surfaced as warnings because code deployment must not falsely imply provider acceptance.

## Release evidence

After a successful client production deployment, `deploy/release-evidence.sh` runs the production smoke suite and emits a non-secret release evidence record. GitHub Actions stores the record for 90 days.

The evidence report can be handed to an operator or client without exposing:

- `.env.production` contents;
- `/etc/holy-life/ops.env` contents;
- restic credentials;
- provider credentials;
- database data;
- session/authentication secrets;
- SSH private keys.

## Launch readiness

Production deployment and public business launch are separate states.

Operational evidence is one input to `/admin/launch-readiness`; it does not override pending payment/provider/browser/legal acceptance gates. A deployed system can therefore remain correctly marked `LAUNCH BLOCKED`.
