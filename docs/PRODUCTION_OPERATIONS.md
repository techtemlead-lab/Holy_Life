# Holy Life Production Operations

## Backup policy

A custom-format PostgreSQL dump and the minimum release recovery bundle are encrypted by restic and stored in an S3-compatible off-site repository such as Cloudflare R2. Default retention is seven daily, four weekly, and six monthly snapshots. A weekly automated restore creates an isolated temporary database, restores the latest snapshot, verifies Prisma migrations and the Phase 4 CMS tables, then deletes the temporary database.

## Monitoring

A systemd timer checks every five minutes:

- public health endpoint;
- application and PostgreSQL containers;
- disk and memory thresholds;
- CPU load;
- TLS certificate expiry;
- backup freshness;
- restore-test freshness.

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
- production dependency audit.

## Systemd schedule

- `holy-life-offsite-backup.timer`: daily at 02:15 Asia/Dhaka.
- `holy-life-restore-test.timer`: Sunday at 03:30 Asia/Dhaka.
- `holy-life-monitor.timer`: every five minutes.
- `holy-life-diagnostics.timer`: daily at 04:10 Asia/Dhaka.
