#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/opt/holy-life}"
ENV_FILE="$APP_DIR/.env.production"
CURRENT_STATE="$APP_DIR/releases/current.env"
DOTENV_READER="$APP_DIR/deploy/read-dotenv.py"
EXPECTED_RELEASE="${1:?Expected release SHA is required}"

fail() {
  echo "[final-uat] BLOCKED: $*" >&2
  exit 1
}

read_dotenv() {
  python3 "$DOTENV_READER" "$1" "$2" "${3:-}"
}

request_status() {
  local url="$1"
  shift
  curl \
    --silent \
    --show-error \
    --retry 5 \
    --retry-delay 2 \
    --retry-all-errors \
    --max-time 20 \
    --output /dev/null \
    --write-out '%{http_code}' \
    "$@" \
    "$url"
}

[[ "$EXPECTED_RELEASE" =~ ^[0-9a-f]{40}$ ]] || fail "Release SHA must be a full 40-character lowercase Git SHA."

for path in "$ENV_FILE" "$CURRENT_STATE" "$DOTENV_READER" "$APP_DIR/deploy/smoke-test.sh"; do
  [[ -f "$path" ]] || fail "Missing required file: $path"
done

current_release="$(read_dotenv "$CURRENT_STATE" RELEASE_SHA)"
app_url="$(read_dotenv "$ENV_FILE" APP_URL)"
auth_delivery_mode="$(read_dotenv "$ENV_FILE" AUTH_DELIVERY_MODE disabled)"
messaging_mode="$(read_dotenv "$ENV_FILE" MESSAGING_MODE disabled)"
sms_provider="$(read_dotenv "$ENV_FILE" SMS_PROVIDER disabled)"
whatsapp_provider="$(read_dotenv "$ENV_FILE" WHATSAPP_PROVIDER disabled)"
payment_mode="$(read_dotenv "$ENV_FILE" PAYMENT_GATEWAY_MODE disabled)"
sslcommerz_environment="$(read_dotenv "$ENV_FILE" SSLCOMMERZ_ENVIRONMENT sandbox)"
bkash_environment="$(read_dotenv "$ENV_FILE" BKASH_ENVIRONMENT sandbox)"

[[ "$current_release" == "$EXPECTED_RELEASE" ]] || \
  fail "Running release state mismatch: expected $EXPECTED_RELEASE, found $current_release."

app_url="${app_url%/}"
[[ "$app_url" =~ ^https://[^/[:space:]]+$ ]] || fail "APP_URL must be a bare HTTPS production origin."

echo "HOLY LIFE FINAL UAT BASELINE EVIDENCE"
echo "GeneratedAt=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "ReleaseSHA=$current_release"
echo "ApplicationOrigin=$app_url"

echo
echo "[final-uat] Production smoke suite"
"$APP_DIR/deploy/smoke-test.sh"
echo "SmokeSuite=PASS"

echo
echo "[final-uat] Critical public business surfaces"
for route in /shop /courses /blog /our-expertise; do
  status="$(request_status "$app_url$route")"
  [[ "$status" == "200" ]] || fail "$route returned HTTP $status; expected 200."
  echo "$route=HTTP_$status"
done

echo
echo "[final-uat] Access-control probes"
launch_headers="$(mktemp)"
trap 'rm -f "$launch_headers"' EXIT
launch_status="$(curl \
  --silent \
  --show-error \
  --retry 5 \
  --retry-delay 2 \
  --retry-all-errors \
  --max-time 20 \
  --dump-header "$launch_headers" \
  --output /dev/null \
  --write-out '%{http_code}' \
  "$app_url/admin/launch-readiness")"
case "$launch_status" in
  302|303|307|308) ;;
  *) fail "Anonymous launch-readiness access returned HTTP $launch_status; expected an authentication redirect." ;;
esac
grep -qi '^location: .*login' "$launch_headers" || \
  fail "Anonymous launch-readiness access did not redirect to a login surface."
echo "AnonymousLaunchReadiness=HTTP_${launch_status}_PROTECTED"

audit_status="$(request_status "$app_url/api/admin/audit/export.csv")"
case "$audit_status" in
  401|403) ;;
  *) fail "Anonymous audit export returned HTTP $audit_status; expected 401 or 403." ;;
esac
echo "AnonymousAuditExport=HTTP_${audit_status}_PROTECTED"

echo
echo "[final-uat] Required operations timers"
for timer in \
  holy-life-offsite-backup.timer \
  holy-life-restore-test.timer \
  holy-life-restic-check.timer \
  holy-life-monitor.timer \
  holy-life-diagnostics.timer \
  holy-life-messaging-dispatch.timer \
  holy-life-payment-reconcile.timer; do
  systemctl is-enabled --quiet "$timer" || fail "Required timer is not enabled: $timer"
  active="$(systemctl is-active "$timer" 2>/dev/null || true)"
  echo "$timer enabled=enabled active=${active:-unknown}"
done

echo
echo "[final-uat] Backup / restore evidence"
for marker in \
  /var/lib/holy-life-ops/last-backup-success \
  /var/lib/holy-life-ops/last-restore-test-success \
  /var/lib/holy-life-ops/last-repository-check-success; do
  [[ -s "$marker" ]] || fail "Required launch evidence is missing: $marker"
  echo "$(basename "$marker")=$(cat "$marker")"
done

echo
echo "[final-uat] External-provider boundary"
echo "AuthDeliveryMode=$auth_delivery_mode"
echo "MessagingMode=$messaging_mode"
echo "SmsProvider=$sms_provider"
echo "WhatsAppProvider=$whatsapp_provider"
echo "PaymentGatewayMode=$payment_mode"
echo "PaymentGatewayEnvironment=sslcommerz:${sslcommerz_environment},bkash:${bkash_environment}"
echo "ExternalProviderAcceptance=PRIMARY_SUPER_ADMIN_CLIENT_REVIEW_REQUIRED"

echo
echo "AutomatedFinalUAT=PASS"
echo "LaunchReadinessAuthority=/admin/launch-readiness"
echo "LaunchApprovalRecordedByScript=NO"
echo "GoLiveDecision=PRIMARY_SUPER_ADMIN_CLIENT_MANUAL"
echo "EvidenceContainsSecrets=NO"
