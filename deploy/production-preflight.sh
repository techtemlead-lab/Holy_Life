#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/opt/holy-life}"
ENV_FILE="$APP_DIR/.env.production"
OPS_ENV="${OPS_ENV:-/etc/holy-life/ops.env}"
COMPOSE_FILE="$APP_DIR/compose.production.yml"
DOTENV_READER="$APP_DIR/deploy/read-dotenv.py"

INTENDED_APP_IMAGE="${1:?Application image is required}"
INTENDED_MIGRATOR_IMAGE="${2:?Migrator image is required}"
RELEASE_SHA="${3:?Release SHA is required}"

fail() {
  echo "[preflight] BLOCKED: $*" >&2
  exit 1
}

warn() {
  echo "[preflight] WARNING: $*" >&2
}

need_command() {
  command -v "$1" >/dev/null 2>&1 || fail "Required command is missing: $1"
}

read_env() {
  python3 "$DOTENV_READER" "$ENV_FILE" "$1" "${2:-}"
}

check_secret() {
  local key="$1"
  local value
  value="$(read_env "$key")"
  [[ -n "$value" ]] || fail "$key is empty."
  case "$value" in
    *replace-with*|*generated-by-setup-script*|*change-me*|*changeme*)
      fail "$key still contains a placeholder value."
      ;;
  esac
}

echo "[preflight] Holy Life client-production preflight"
echo "[preflight] Release: $RELEASE_SHA"

[[ "$RELEASE_SHA" =~ ^[0-9a-f]{40}$ ]] || fail "Release SHA must be a full 40-character lowercase Git SHA."
[[ -f "$ENV_FILE" ]] || fail "Missing production environment: $ENV_FILE"
[[ -f "$COMPOSE_FILE" ]] || fail "Missing production compose file: $COMPOSE_FILE"
[[ -f "$DOTENV_READER" ]] || fail "Missing dotenv reader: $DOTENV_READER"
[[ -f "$OPS_ENV" ]] || fail "Missing operations environment: $OPS_ENV"

for command_name in docker curl python3 systemctl stat df; do
  need_command "$command_name"
done

env_mode="$(stat -c '%a' "$ENV_FILE")"
ops_mode="$(stat -c '%a' "$OPS_ENV")"
[[ "$env_mode" == "600" ]] || fail "$ENV_FILE must have mode 600; found $env_mode."
[[ "$ops_mode" == "600" ]] || fail "$OPS_ENV must have mode 600; found $ops_mode."

app_url="$(read_env APP_URL)"
[[ "$app_url" =~ ^https://[^/[:space:]]+/?$ ]] || fail "APP_URL must be a bare HTTPS production origin."

[[ "$(read_env AUTH_REQUIRE_VERIFIED_CONTACT true)" == "true" ]] || fail "AUTH_REQUIRE_VERIFIED_CONTACT must remain true."
[[ "$(read_env TRUST_PROXY true)" == "true" ]] || fail "TRUST_PROXY must remain true behind the production reverse proxy."

for key in \
  POSTGRES_DB \
  POSTGRES_USER \
  POSTGRES_PASSWORD \
  AUTH_SECRET \
  INITIAL_SUPER_ADMIN_EMAIL \
  INITIAL_SUPER_ADMIN_PASSWORD \
  OPERATIONS_REPORT_SECRET; do
  check_secret "$key"
done

[[ "$INTENDED_APP_IMAGE" =~ :${RELEASE_SHA}$ ]] || fail "Application image is not pinned to the requested release SHA."
[[ "$INTENDED_APP_IMAGE" != *":latest" && "$INTENDED_APP_IMAGE" != *":demo-latest" ]] || fail "Application image must be immutable."
[[ "$INTENDED_MIGRATOR_IMAGE" =~ :[0-9a-f]{32}$ ]] || fail "Migrator image must use the content-addressed 32-hex tag."
[[ "$INTENDED_MIGRATOR_IMAGE" != *":latest" && "$INTENDED_MIGRATOR_IMAGE" != *":demo-latest" ]] || fail "Migrator image must be immutable."

HOLY_LIFE_IMAGE="$INTENDED_APP_IMAGE" \
HOLY_LIFE_MIGRATOR_IMAGE="$INTENDED_MIGRATOR_IMAGE" \
  docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" config --quiet

# shellcheck disable=SC1090
set -a
source "$OPS_ENV"
set +a

for flag in CHECK_OFFSITE_BACKUP CHECK_RESTORE_TEST CHECK_REPOSITORY_INTEGRITY; do
  [[ "${!flag:-}" == "true" ]] || fail "$flag must be true for client production."
done

for key in RESTIC_REPOSITORY RESTIC_PASSWORD; do
  [[ -n "${!key:-}" ]] || fail "$key is required for client production."
done
if [[ "$RESTIC_REPOSITORY" == s3:* ]]; then
  [[ -n "${AWS_ACCESS_KEY_ID:-}" ]] || fail "AWS_ACCESS_KEY_ID is required for the configured restic repository."
  [[ -n "${AWS_SECRET_ACCESS_KEY:-}" ]] || fail "AWS_SECRET_ACCESS_KEY is required for the configured restic repository."
fi

for timer in \
  holy-life-offsite-backup.timer \
  holy-life-restore-test.timer \
  holy-life-restic-check.timer \
  holy-life-monitor.timer \
  holy-life-diagnostics.timer \
  holy-life-messaging-dispatch.timer \
  holy-life-payment-reconcile.timer; do
  systemctl is-enabled --quiet "$timer" || fail "Required timer is not enabled: $timer"
done

disk_used="$(df -P / | awk 'NR==2 {gsub(/%/,"",$5); print $5}')"
[[ "$disk_used" =~ ^[0-9]+$ ]] || fail "Could not determine root disk usage."
if (( disk_used >= 90 )); then
  fail "Root disk usage is ${disk_used}%; deployment requires at least 10% free space."
elif (( disk_used >= 85 )); then
  warn "Root disk usage is ${disk_used}%, above the normal monitoring threshold."
fi

for marker in \
  /var/lib/holy-life-ops/last-backup-success \
  /var/lib/holy-life-ops/last-restore-test-success \
  /var/lib/holy-life-ops/last-repository-check-success; do
  if [[ -s "$marker" ]]; then
    echo "[preflight] Evidence $(basename "$marker"): $(cat "$marker")"
  else
    warn "Evidence marker is not present yet: $marker. Deployment may proceed, but final launch approval remains blocked until the launch-readiness gate has current evidence."
  fi
done

auth_delivery="$(read_env AUTH_DELIVERY_MODE disabled)"
messaging_mode="$(read_env MESSAGING_MODE disabled)"
payment_mode="$(read_env PAYMENT_GATEWAY_MODE disabled)"

[[ "$auth_delivery" != "disabled" ]] || warn "AUTH_DELIVERY_MODE is disabled; final launch readiness should remain blocked."
[[ "$messaging_mode" != "disabled" ]] || warn "MESSAGING_MODE is disabled; external messaging remains provider/UAT dependent."
[[ "$payment_mode" != "disabled" ]] || warn "PAYMENT_GATEWAY_MODE is disabled; online payment acceptance remains incomplete."

echo "[preflight] PASS: immutable release, environment, compose, operations timers, backup configuration, and capacity checks passed."
