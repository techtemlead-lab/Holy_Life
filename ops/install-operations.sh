#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/opt/holy-life}"
OPS_ENV="${OPS_ENV:-/etc/holy-life/ops.env}"
[[ $EUID -eq 0 ]] || { echo "Run as root." >&2; exit 77; }
[[ -d "$APP_DIR/ops" ]] || { echo "Missing $APP_DIR/ops." >&2; exit 2; }
[[ -s "$OPS_ENV" ]] || { echo "Missing $OPS_ENV." >&2; exit 2; }
chmod 600 "$OPS_ENV"

install -d -m 700 /var/lib/holy-life-ops /var/cache/holy-life-restic "$APP_DIR/diagnostics"
chmod +x "$APP_DIR"/ops/backup/*.sh "$APP_DIR"/ops/monitor/* "$APP_DIR"/ops/logs/*.sh "$APP_DIR"/ops/messaging/*.sh "$APP_DIR"/ops/payments/*.sh "$APP_DIR"/ops/operations/*.sh "$APP_DIR"/ops/operations/*.py

for unit in holy-life-offsite-backup.service holy-life-offsite-backup.timer \
            holy-life-restore-test.service holy-life-restore-test.timer \
            holy-life-monitor.service holy-life-monitor.timer \
            holy-life-diagnostics.service holy-life-diagnostics.timer \
            holy-life-messaging-dispatch.service holy-life-messaging-dispatch.timer \
            holy-life-payment-reconcile.service holy-life-payment-reconcile.timer \
            holy-life-restic-check.service holy-life-restic-check.timer; do
  install -m 644 "$APP_DIR/ops/systemd/$unit" "/etc/systemd/system/$unit"
done

systemctl daemon-reload
systemctl enable --now holy-life-offsite-backup.timer holy-life-restore-test.timer holy-life-monitor.timer holy-life-diagnostics.timer holy-life-messaging-dispatch.timer holy-life-payment-reconcile.timer holy-life-restic-check.timer
systemctl start holy-life-monitor.service || true
systemctl list-timers 'holy-life-*' --all --no-pager
