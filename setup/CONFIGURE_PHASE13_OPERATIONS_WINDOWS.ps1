param(
    [string] $VpsHost = "198.54.121.88",
    [int] $SshPort = 22,
    [string] $Domain = "holylife.techteamlead.com",
    [string] $OpsKey = "$HOME\.ssh\holy_life_ops_ed25519"
)

$ErrorActionPreference = "Stop"

function Invoke-Checked {
    param([Parameter(Mandatory)] [scriptblock] $Command, [Parameter(Mandatory)] [string] $Message)
    & $Command
    if ($LASTEXITCODE -ne 0) { throw "$Message (exit $LASTEXITCODE)" }
}

if (-not (Test-Path -LiteralPath $OpsKey -PathType Leaf)) {
    throw "Operations SSH key was not found: $OpsKey"
}

$RemoteScript = @'
set -Eeuo pipefail

APP_DIR=/opt/holy-life
ENV_FILE="$APP_DIR/.env.production"
OPS_ENV=/etc/holy-life/ops.env
COMPOSE_FILE="$APP_DIR/compose.production.yml"

[[ -r "$ENV_FILE" ]] || { echo "Missing $ENV_FILE" >&2; exit 2; }
[[ -r "$OPS_ENV" ]] || { echo "Missing $OPS_ENV" >&2; exit 2; }
[[ -x "$APP_DIR/ops/install-operations.sh" ]] || { echo "Phase 13 operations bundle is not deployed." >&2; exit 2; }

sudo python3 - <<'PY'
from pathlib import Path
import secrets
import shlex

app_path = Path("/opt/holy-life/.env.production")
ops_path = Path("/etc/holy-life/ops.env")
report_key = secrets.token_urlsafe(48)

def replace_env(path: Path, key: str, value: str, shell_quote: bool) -> None:
    lines = path.read_text(encoding="utf-8").splitlines()
    replacement = f"{key}={shlex.quote(value) if shell_quote else value}"
    output = []
    seen = False
    for line in lines:
        if line.startswith(f"{key}="):
            output.append(replacement)
            seen = True
        else:
            output.append(line)
    if not seen:
        output.append(replacement)
    path.write_text("\n".join(output) + "\n", encoding="utf-8")

replace_env(app_path, "OPERATIONS_REPORT_SECRET", report_key, False)
replace_env(ops_path, "OPERATIONS_REPORT_SECRET", report_key, True)
replace_env(ops_path, "RESTIC_KEEP_LAST", "2", True)
replace_env(ops_path, "RESTIC_KEEP_YEARLY", "2", True)
replace_env(ops_path, "RESTIC_CHECK_DATA_SUBSET", "10%", True)
replace_env(ops_path, "REPOSITORY_CHECK_MAX_AGE_HOURS", "192", True)
PY

sudo chmod 600 "$ENV_FILE" "$OPS_ENV"
sudo "$APP_DIR/ops/install-operations.sh"

cd "$APP_DIR"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --no-deps --force-recreate --wait app
curl --fail --silent --show-error --max-time 20 "http://127.0.0.1:$(python3 "$APP_DIR/deploy/read-dotenv.py" "$ENV_FILE" APP_BIND_PORT 3100)/api/health" >/dev/null

# Establish the integrity marker and DB telemetry immediately so monitoring does not
# report a false missing-marker alarm while waiting for the first weekly timer run.
sudo systemctl start holy-life-restic-check.service
sudo systemctl is-failed holy-life-restic-check.service >/dev/null 2>&1 && {
  sudo systemctl --no-pager --full status holy-life-restic-check.service || true
  exit 1
}

sudo systemctl is-enabled holy-life-offsite-backup.timer
sudo systemctl is-enabled holy-life-restore-test.timer
sudo systemctl is-enabled holy-life-restic-check.timer

echo PHASE13_OPERATIONS_CONFIGURATION_OK
'@

Write-Host ""
Write-Host "=== CONFIGURE PHASE 13 OPERATIONS TELEMETRY ===" -ForegroundColor Cyan

$RemoteScript | & ssh.exe `
    -i $OpsKey `
    -p $SshPort `
    -o BatchMode=yes `
    -o StrictHostKeyChecking=accept-new `
    "holyops@$VpsHost" `
    "sudo bash -s"
if ($LASTEXITCODE -ne 0) {
    throw "Phase 13 operations configuration failed."
}

$Health = Invoke-RestMethod -Uri "https://$Domain/api/health" -TimeoutSec 20
if ($Health.status -ne "ok" -or $Health.database -ne "reachable") {
    throw "Live health failed after Phase 13 operations configuration."
}

Write-Host "Phase 13 operations reporting secret synchronized and timers enabled." -ForegroundColor Green
