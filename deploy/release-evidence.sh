#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/opt/holy-life}"
ENV_FILE="$APP_DIR/.env.production"
OPS_ENV="${OPS_ENV:-/etc/holy-life/ops.env}"
COMPOSE_FILE="$APP_DIR/compose.production.yml"
DOTENV_READER="$APP_DIR/deploy/read-dotenv.py"
CURRENT_STATE="$APP_DIR/releases/current.env"
EXPECTED_RELEASE="${1:?Expected release SHA is required}"

[[ "$EXPECTED_RELEASE" =~ ^[0-9a-f]{40}$ ]] || {
  echo "[evidence] Expected release must be a full 40-character Git SHA." >&2
  exit 64
}

for path in "$ENV_FILE" "$COMPOSE_FILE" "$DOTENV_READER" "$CURRENT_STATE"; do
  [[ -f "$path" ]] || {
    echo "[evidence] Missing required file: $path" >&2
    exit 1
  }
done

read_dotenv() {
  python3 "$DOTENV_READER" "$1" "$2" "${3:-}"
}

current_release="$(read_dotenv "$CURRENT_STATE" RELEASE_SHA)"
app_image="$(read_dotenv "$CURRENT_STATE" HOLY_LIFE_IMAGE)"
migrator_image="$(read_dotenv "$CURRENT_STATE" HOLY_LIFE_MIGRATOR_IMAGE)"
deployed_at="$(read_dotenv "$CURRENT_STATE" DEPLOYED_AT unknown)"
app_url="$(read_dotenv "$ENV_FILE" APP_URL)"

[[ "$current_release" == "$EXPECTED_RELEASE" ]] || {
  echo "[evidence] Running release state mismatch: expected $EXPECTED_RELEASE, found $current_release" >&2
  exit 1
}

echo "HOLY LIFE CLIENT PRODUCTION RELEASE EVIDENCE"
echo "GeneratedAt=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "Host=$(hostname -f 2>/dev/null || hostname)"
echo "ReleaseSHA=$current_release"
echo "DeployedAt=$deployed_at"
echo "ApplicationImage=$app_image"
echo "MigratorImage=$migrator_image"
echo "ApplicationOrigin=$app_url"
echo "EnvironmentMode=$(stat -c '%a' "$ENV_FILE")"
if [[ -f "$OPS_ENV" ]]; then
  echo "OperationsEnvironmentMode=$(stat -c '%a' "$OPS_ENV")"
else
  echo "OperationsEnvironmentMode=MISSING"
fi

echo
echo "[evidence] Production smoke suite"
"$APP_DIR/deploy/smoke-test.sh"
echo "SmokeSuite=PASS"

echo
echo "[evidence] Docker services"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" ps

echo
echo "[evidence] Operations timers"
for timer in \
  holy-life-offsite-backup.timer \
  holy-life-restore-test.timer \
  holy-life-restic-check.timer \
  holy-life-monitor.timer \
  holy-life-diagnostics.timer \
  holy-life-messaging-dispatch.timer \
  holy-life-payment-reconcile.timer; do
  enabled="$(systemctl is-enabled "$timer" 2>/dev/null || true)"
  active="$(systemctl is-active "$timer" 2>/dev/null || true)"
  echo "$timer enabled=${enabled:-unknown} active=${active:-unknown}"
done

echo
echo "[evidence] Backup and restore markers"
for marker in \
  /var/lib/holy-life-ops/last-backup-success \
  /var/lib/holy-life-ops/last-restore-test-success \
  /var/lib/holy-life-ops/last-repository-check-success; do
  if [[ -s "$marker" ]]; then
    echo "$(basename "$marker")=$(cat "$marker")"
  else
    echo "$(basename "$marker")=MISSING"
  fi
done

echo
echo "[evidence] Host capacity"
df -h /
free -h

echo
echo "[evidence] Release-state checksums"
sha256sum \
  "$APP_DIR/compose.production.yml" \
  "$APP_DIR/deploy/deploy.sh" \
  "$APP_DIR/deploy/rollback.sh" \
  "$APP_DIR/deploy/smoke-test.sh" \
  "$APP_DIR/deploy/production-preflight.sh"

echo
echo "EvidenceContainsSecrets=NO"
echo "DeploymentEqualsLaunchApproval=NO"
echo "ReleaseEvidence=COMPLETE"
