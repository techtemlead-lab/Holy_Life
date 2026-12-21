param(
    [string] $VpsHost = "",
    [int] $SshPort = 22,
    [string] $Domain = "",
    [string] $KeyPath = ""
)

$ErrorActionPreference = "Stop"

function Resolve-DeployKey([string] $Preferred) {
    if (-not [string]::IsNullOrWhiteSpace($Preferred)) { return $Preferred }
    foreach ($candidate in @(
        "$HOME\.ssh\holy_life_client_production_ed25519",
        "$HOME\.ssh\holy_life_ops_ed25519",
        "$HOME\.ssh\holy_life_deploy_ed25519"
    )) {
        if (Test-Path -LiteralPath $candidate -PathType Leaf) { return $candidate }
    }
    throw "Deploy SSH key was not found. Pass -KeyPath or run CONFIGURE_CLIENT_PRODUCTION.ps1 first."
}

function ConvertFrom-SecureStringToPlain([Security.SecureString] $Value) {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}

if ([string]::IsNullOrWhiteSpace($VpsHost)) { $VpsHost = (Read-Host "Client VPS public IP").Trim() }
if ([string]::IsNullOrWhiteSpace($Domain)) { $Domain = (Read-Host "Client production domain").Trim() }
if ([string]::IsNullOrWhiteSpace($VpsHost) -or [string]::IsNullOrWhiteSpace($Domain)) {
    throw "VPS host and domain are required."
}
$KeyPath = Resolve-DeployKey $KeyPath
if (-not (Test-Path -LiteralPath $KeyPath -PathType Leaf)) {
    throw "Deploy SSH key was not found: $KeyPath"
}

$SmtpHost = (Read-Host "SMTP host (default: smtp.gmail.com)").Trim()
if ([string]::IsNullOrWhiteSpace($SmtpHost)) { $SmtpHost = "smtp.gmail.com" }

$PortInput = (Read-Host "SMTP port (default: 587)").Trim()
$SmtpPort = if ([string]::IsNullOrWhiteSpace($PortInput)) { "587" } else { "$(([int]$PortInput))" }

$SecureInput = (Read-Host "Use direct TLS / SMTP_SECURE (true/false, default: false)").Trim().ToLowerInvariant()
if ([string]::IsNullOrWhiteSpace($SecureInput)) { $SecureInput = "false" }
if ($SecureInput -notin @("true", "false")) { throw "SMTP_SECURE must be true or false." }

$SmtpUser = (Read-Host "SMTP username / login email").Trim()
if ([string]::IsNullOrWhiteSpace($SmtpUser)) { throw "SMTP username is required." }

$SecureSmtpPassword = Read-Host "SMTP password or app password" -AsSecureString
$SmtpPassword = ConvertFrom-SecureStringToPlain $SecureSmtpPassword
if ([string]::IsNullOrWhiteSpace($SmtpPassword)) { throw "SMTP password is required." }

$FromName = (Read-Host "SMTP sender name (default: Holy Life)").Trim()
if ([string]::IsNullOrWhiteSpace($FromName)) { $FromName = "Holy Life" }

$FromEmail = (Read-Host "SMTP from email (default: $SmtpUser)").Trim()
if ([string]::IsNullOrWhiteSpace($FromEmail)) { $FromEmail = $SmtpUser }

$ReplyTo = (Read-Host "SMTP reply-to email (default: $FromEmail)").Trim()
if ([string]::IsNullOrWhiteSpace($ReplyTo)) { $ReplyTo = $FromEmail }

$Payload = @{
    AUTH_DELIVERY_MODE = "smtp"
    SMTP_HOST = $SmtpHost
    SMTP_PORT = $SmtpPort
    SMTP_SECURE = $SecureInput
    SMTP_USER = $SmtpUser
    SMTP_PASSWORD = $SmtpPassword
    SMTP_FROM_NAME = $FromName
    SMTP_FROM_EMAIL = $FromEmail
    SMTP_REPLY_TO = $ReplyTo
} | ConvertTo-Json -Compress

$RemotePython = @'
import json, os, sys, tempfile
from pathlib import Path

path = Path("/opt/holy-life/.env.production")
if not path.is_file():
    raise SystemExit("Missing /opt/holy-life/.env.production")
updates = json.load(sys.stdin)
lines = path.read_text(encoding="utf-8").splitlines()
seen = set()
out = []
for line in lines:
    if not line or line.lstrip().startswith("#") or "=" not in line:
        out.append(line)
        continue
    key = line.split("=", 1)[0]
    if key in updates:
        value = str(updates[key]).replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n").replace("\r", "\\r")
        out.append(f'{key}="{value}"')
        seen.add(key)
    else:
        out.append(line)
for key, raw in updates.items():
    if key in seen:
        continue
    value = str(raw).replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n").replace("\r", "\\r")
    out.append(f'{key}="{value}"')
fd, temp_name = tempfile.mkstemp(prefix="holy-life-env-", dir=str(path.parent), text=True)
os.close(fd)
temp = Path(temp_name)
try:
    temp.write_text("\n".join(out) + "\n", encoding="utf-8")
    os.chmod(temp, 0o600)
    os.replace(temp, path)
finally:
    if temp.exists():
        temp.unlink()
'@

$PythonB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($RemotePython))
$RemoteCommand = "python3 -c `"import base64;exec(base64.b64decode('$PythonB64'))`" && cd /opt/holy-life && docker compose --env-file .env.production -f compose.production.yml up -d --no-deps --force-recreate app"

try {
    $Payload | ssh.exe -i $KeyPath -p $SshPort "holydeploy@$VpsHost" $RemoteCommand
    if ($LASTEXITCODE -ne 0) { throw "Remote SMTP configuration failed." }
}
finally {
    $SmtpPassword = $null
    $Payload = $null
}

Write-Host "Waiting for application health..." -ForegroundColor Cyan
for ($Attempt = 1; $Attempt -le 20; $Attempt++) {
    try {
        $Health = Invoke-RestMethod -Uri "https://$Domain/api/health" -TimeoutSec 10
        if ($Health.status -eq "ok" -and $Health.database -eq "reachable") {
            Write-Host "SMTP configuration applied. Health is OK." -ForegroundColor Green
            exit 0
        }
    }
    catch { }
    Start-Sleep -Seconds 5
}
throw "Application did not return healthy after SMTP configuration."
