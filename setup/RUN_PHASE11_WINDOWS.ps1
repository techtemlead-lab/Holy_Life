param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2",

    [Parameter(Mandatory = $false)]
    [string]$Repository = "techtemlead-lab/Holy_Life"
)

$ErrorActionPreference = "Stop"
$WorkflowName = "Holy Life CI and Demo Deployment"
$Phase10Commit = "e5735f4927ce6370442552b497ff8e7f9cc572a1"

function Assert-ExitCode {
    param([Parameter(Mandatory = $true)][string]$Message)
    if ($LASTEXITCODE -ne 0) { throw "$Message (exit $LASTEXITCODE)" }
}

function Get-HttpStatus {
    param(
        [Parameter(Mandatory = $true)][string]$Url,
        [string]$Method = "GET"
    )
    $Status = & curl.exe --silent --show-error --output NUL --write-out "%{http_code}" --max-time 25 -X $Method $Url
    if ($LASTEXITCODE -ne 0) { throw "HTTP verification failed for $Url" }
    return [int]$Status
}

Set-Location $ProjectPath

$Branch = (git branch --show-current).Trim()
Assert-ExitCode "Could not read the current Git branch"
if ($Branch -ne "main") { throw "Phase 11 must run from main. Current branch: $Branch" }

git fetch origin main
Assert-ExitCode "Could not fetch origin/main"

$CurrentHead = (git rev-parse HEAD).Trim()
Assert-ExitCode "Could not read current Git commit"
$RemoteHead = (git rev-parse origin/main).Trim()
Assert-ExitCode "Could not read origin/main"
if ($CurrentHead -ne $Phase10Commit -or $RemoteHead -ne $Phase10Commit) {
    throw @"
Phase 11 baseline changed before commit.
Expected: $Phase10Commit
Local: $CurrentHead
origin/main: $RemoteHead
"@
}

$Phase10TagCommit = (git rev-list -n 1 phase-10-complete 2>$null).Trim()
if ($LASTEXITCODE -ne 0 -or $Phase10TagCommit -ne $Phase10Commit) {
    throw "phase-10-complete must exist and point to $Phase10Commit before Phase 11 can be committed."
}

$WorkingTree = git status --porcelain
Assert-ExitCode "Could not inspect the working tree"
if (-not $WorkingTree) {
    throw "No Phase 11 changes are present. Apply the replace patch first."
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "HOLY LIFE PHASE 11 ONLINE PAYMENT GATEWAY CI/CD" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

gh auth status --hostname github.com
Assert-ExitCode "GitHub CLI is not authenticated"

& "$ProjectPath\VALIDATE_PHASE11_WINDOWS.ps1" -ProjectPath $ProjectPath

git diff --check
Assert-ExitCode "git diff whitespace validation failed"

Write-Host ""
Write-Host "=== COMMIT AND PUSH PHASE 11 ===" -ForegroundColor Cyan

git add -A
Assert-ExitCode "git add failed"
$Staged = git diff --cached --name-only
Assert-ExitCode "Could not inspect staged files"
if (-not $Staged) { throw "No Phase 11 files are staged." }

git commit -m "feat: add Phase 11 online payment gateway automation"
Assert-ExitCode "Phase 11 commit failed"
$Commit = (git rev-parse HEAD).Trim()
Assert-ExitCode "Could not read Phase 11 commit"

git push origin main
Assert-ExitCode "Phase 11 push failed"
Write-Host "Pushed commit: $Commit" -ForegroundColor Green

Write-Host ""
Write-Host "=== WAIT FOR GITHUB ACTIONS ===" -ForegroundColor Cyan
$RunId = $null
for ($Attempt = 1; $Attempt -le 60; $Attempt++) {
    $RunsJson = gh run list --repo $Repository --branch main --commit $Commit --limit 5 --json databaseId,workflowName,status,conclusion,headSha 2>$null
    if ($LASTEXITCODE -eq 0 -and $RunsJson) {
        $Runs = @($RunsJson | ConvertFrom-Json)
        $Run = $Runs | Where-Object { $_.workflowName -eq $WorkflowName -and $_.headSha -eq $Commit } | Select-Object -First 1
        if ($Run) { $RunId = [string]$Run.databaseId; break }
    }
    Start-Sleep -Seconds 3
}
if (-not $RunId) { throw "GitHub Actions run was not discovered for commit $Commit." }
Write-Host "GitHub Actions run ID: $RunId"

gh run watch $RunId --repo $Repository --exit-status
if ($LASTEXITCODE -ne 0) {
    $FailureLog = Join-Path $HOME "Downloads\Holy-Life-Phase11-GitHub-Actions-Failed-Log.txt"
    gh run view $RunId --repo $Repository --log-failed 2>&1 | Out-File -LiteralPath $FailureLog -Encoding utf8
    throw "Phase 11 CI/CD failed after Git state advanced. Do not reset; fix forward. Failed log saved to: $FailureLog"
}

Write-Host ""
Write-Host "=== VERIFY LIVE HEALTH ===" -ForegroundColor Cyan
$Health = $null
for ($Attempt = 1; $Attempt -le 30; $Attempt++) {
    try {
        $Health = Invoke-RestMethod -Uri "https://holylife.techteamlead.com/api/health" -TimeoutSec 15
        if ($Health.status -eq "ok" -and $Health.database -eq "reachable") { break }
    } catch { $Health = $null }
    Start-Sleep -Seconds 5
}
if (-not $Health -or $Health.status -ne "ok" -or $Health.database -ne "reachable") {
    throw "Live health did not confirm database reachability."
}

Write-Host ""
Write-Host "=== VERIFY PHASE 11 ROUTES ===" -ForegroundColor Cyan
$AllowedProtectedStatuses = @(200, 302, 303, 307, 308)
$Routes = @(
    "https://holylife.techteamlead.com/admin/finance/gateways",
    "https://holylife.techteamlead.com/dashboard/payments",
    "https://holylife.techteamlead.com/payment/gateway/result"
)
$RouteReport = @()
foreach ($Route in $Routes) {
    $Status = Get-HttpStatus $Route
    if ($Status -notin $AllowedProtectedStatuses) { throw "$Route returned HTTP $Status." }
    $RouteReport += "$Route (HTTP $Status)"
}

$ReconcileStatus = Get-HttpStatus "https://holylife.techteamlead.com/api/internal/payments/reconcile" "POST"
if ($ReconcileStatus -ne 401) {
    throw "Unauthenticated payment reconciliation returned HTTP $ReconcileStatus instead of 401."
}

$IpnStatus = Get-HttpStatus "https://holylife.techteamlead.com/api/payments/gateway/sslcommerz/ipn" "POST"
if ($IpnStatus -notin @(400, 401, 503)) {
    throw "Empty SSLCOMMERZ IPN probe returned unexpected HTTP $IpnStatus."
}

$ReportPath = Join-Path $HOME ("Downloads\Holy-Life-Phase11-Deployment-Report-{0}.txt" -f (Get-Date -Format "yyyyMMdd-HHmmss"))
@"
Holy Life Phase 11 deployed
Provider integration: SSLCOMMERZ
Provider mode on demo: disabled by default until credentials are configured
Financial source of truth: Phase 9 PaymentAccount/PaymentTransaction ledger
Commit: $Commit
GitHub Actions run: $RunId
Health: $($Health.status)
Database: $($Health.database)
Unauthenticated reconciliation guard: HTTP $ReconcileStatus
Empty IPN probe: HTTP $IpnStatus

Routes:
$($RouteReport -join "`r`n")

SSLCOMMERZ credentials were NOT enabled by this deployment.
Run setup\CONFIGURE_SSLCOMMERZ_WINDOWS.ps1 separately with real sandbox credentials before payment acceptance QA.
"@ | Set-Content -LiteralPath $ReportPath -Encoding UTF8

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "PHASE 11 ONLINE PAYMENT GATEWAY DEPLOYED SUCCESSFULLY" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "Commit: $Commit"
Write-Host "Run ID: $RunId"
Write-Host "Gateway admin: https://holylife.techteamlead.com/admin/finance/gateways"
Write-Host "User payments: https://holylife.techteamlead.com/dashboard/payments"
Write-Host "Health: https://holylife.techteamlead.com/api/health"
Write-Host "Report: $ReportPath"
Write-Host "Provider activation remains disabled until setup\CONFIGURE_SSLCOMMERZ_WINDOWS.ps1 is run." -ForegroundColor Yellow
