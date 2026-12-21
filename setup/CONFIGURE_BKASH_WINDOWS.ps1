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

function New-RandomSecret([int] $ByteCount = 48) {
    $Bytes = New-Object byte[] $ByteCount
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($Bytes) }
    finally { $rng.Dispose() }
    return [Convert]::ToBase64String($Bytes).TrimEnd("=").Replace("+", "-").Replace("/", "_")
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
if (-not (Test-Path -LiteralPath $KeyPath -PathType Leaf)) { throw "Deploy SSH key was not found: $KeyPath" }

$Environment = (Read-Host "bKash environment (sandbox/live, default sandbox)").Trim().ToLowerInvariant()
if ([string]::IsNullOrWhiteSpace($Environment)) { $Environment = "sandbox" }
if ($Environment -notin @("sandbox", "live")) { throw "Environment must be sandbox or live." }

$BaseUrl = (Read-Host "bKash base URL (leave blank for standard environment URL)").Trim()
$AppKey = (Read-Host "bKash App Key").Trim()
$Username = (Read-Host "bKash Username").Trim()
if ([string]::IsNullOrWhiteSpace($AppKey) -or [string]::IsNullOrWhiteSpace($Username)) { throw "App Key and Username are required." }

$SecureAppSecret = Read-Host "bKash App Secret" -AsSecureString
$SecurePassword = Read-Host "bKash Password" -AsSecureString
$AppSecret = ConvertFrom-SecureStringToPlain $SecureAppSecret
$MerchantCredential = ConvertFrom-SecureStringToPlain $SecurePassword
if ([string]::IsNullOrWhiteSpace($AppSecret) -or [string]::IsNullOrWhiteSpace($MerchantCredential)) { throw "App Secret and Password are required." }

$PaymentReconcileSecret = New-RandomSecret 48
$BkashIpnSecret = New-RandomSecret 48
$Payload = @{
    PAYMENT_GATEWAY_MODE = "both"
    BKASH_ENVIRONMENT = $Environment
    BKASH_BASE_URL = $BaseUrl
    BKASH_APP_KEY = $AppKey
    BKASH_APP_SECRET = $AppSecret
    BKASH_USERNAME = $Username
    BKASH_PASSWORD = $MerchantCredential
    BKASH_IPN_SECRET = $BkashIpnSecret
    PAYMENT_RECONCILE_SECRET = $PaymentReconcileSecret
    PAYMENT_GATEWAY_AUTO_REFUND = "true"
    PAYMENT_ABANDONED_ORDER_MINUTES = "60"
} | ConvertTo-Json -Compress

$RemotePython = @'
import json, os, sys, tempfile
from pathlib import Path
path = Path("/opt/holy-life/.env.production")
if not path.is_file(): raise SystemExit("Missing /opt/holy-life/.env.production")
updates = json.load(sys.stdin)
lines = path.read_text(encoding="utf-8").splitlines()
seen=set(); out=[]
for line in lines:
    if not line or line.lstrip().startswith("#") or "=" not in line:
        out.append(line); continue
    key=line.split("=",1)[0]
    if key in updates:
        value=str(updates[key]).replace("\\","\\\\").replace('"','\\"').replace("\n","\\n").replace("\r","\\r")
        out.append(f'{key}="{value}"'); seen.add(key)
    else: out.append(line)
for key,raw in updates.items():
    if key in seen: continue
    value=str(raw).replace("\\","\\\\").replace('"','\\"').replace("\n","\\n").replace("\r","\\r")
    out.append(f'{key}="{value}"')
fd,tmp=tempfile.mkstemp(prefix="holy-life-env-",dir=str(path.parent),text=True); os.close(fd)
t=Path(tmp)
try:
    t.write_text("\n".join(out)+"\n",encoding="utf-8"); os.chmod(t,0o600); os.replace(t,path)
finally:
    if t.exists(): t.unlink()
'@

$PythonB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($RemotePython))
$RemoteCommand = "python3 -c `"import base64;exec(base64.b64decode('$PythonB64'))`" && sudo -n /opt/holy-life/ops/install-operations.sh && cd /opt/holy-life && docker compose --env-file .env.production -f compose.production.yml up -d --no-deps --force-recreate app && sudo -n systemctl is-enabled holy-life-payment-reconcile.timer"

try {
    $Payload | ssh.exe -i $KeyPath -p $SshPort "holydeploy@$VpsHost" $RemoteCommand
    if ($LASTEXITCODE -ne 0) { throw "Remote bKash configuration failed." }
}
finally {
    $AppSecret = $null; $MerchantCredential = $null; $PaymentReconcileSecret = $null; $BkashIpnSecret = $null; $Payload = $null
}

Write-Host "Waiting for application health..." -ForegroundColor Cyan
for ($Attempt = 1; $Attempt -le 20; $Attempt++) {
    try {
        $Health = Invoke-RestMethod -Uri "https://$Domain/api/health" -TimeoutSec 10
        if ($Health.status -eq "ok" -and $Health.database -eq "reachable") {
            Write-Host "bKash configuration applied. Health is OK." -ForegroundColor Green
            exit 0
        }
    } catch { }
    Start-Sleep -Seconds 5
}
throw "Application did not return healthy after bKash configuration."
