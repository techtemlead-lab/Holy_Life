param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2",

    [Parameter(Mandatory = $false)]
    [string]$Repository = "techtemlead-lab/Holy_Life"
)

$ErrorActionPreference = "Stop"
$WorkflowName = "Holy Life CI and Demo Deployment"
$Phase9Commit = "6b703a7da365cf25e61ae37258bfbeafc29abb7d"

function Assert-ExitCode {
    param([Parameter(Mandatory = $true)][string]$Message)
    if ($LASTEXITCODE -ne 0) { throw "$Message (exit $LASTEXITCODE)" }
}

function Get-HttpStatus {
    param([Parameter(Mandatory = $true)][string]$Url)
    $Status = & curl.exe --silent --show-error --output NUL --write-out "%{http_code}" --max-time 25 $Url
    if ($LASTEXITCODE -ne 0) { throw "HTTP verification failed for $Url" }
    return [int]$Status
}

Set-Location $ProjectPath

$Branch = (git branch --show-current).Trim()
Assert-ExitCode "Could not read the current Git branch"
if ($Branch -ne "main") { throw "Phase 10 must run from main. Current branch: $Branch" }

$CurrentHead = (git rev-parse HEAD).Trim()
Assert-ExitCode "Could not read current Git commit"
$RemoteHead = (git rev-parse origin/main).Trim()
Assert-ExitCode "Could not read origin/main"
if ($CurrentHead -ne $Phase9Commit -or $RemoteHead -ne $Phase9Commit) {
    throw @"
Phase 10 baseline changed before commit.
Expected: $Phase9Commit
Local: $CurrentHead
origin/main: $RemoteHead
"@
}

$Phase9TagCommit = (git rev-list -n 1 phase-9-complete 2>$null).Trim()
if ($LASTEXITCODE -ne 0 -or $Phase9TagCommit -ne $Phase9Commit) {
    throw "phase-9-complete must exist and point to $Phase9Commit before Phase 10 can be committed."
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "HOLY LIFE PHASE 10 MESSAGING AUTOMATION CI/CD" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

gh auth status --hostname github.com
Assert-ExitCode "GitHub CLI is not authenticated"

& "$ProjectPath\VALIDATE_PHASE10_WINDOWS.ps1" -ProjectPath $ProjectPath

git diff --check
Assert-ExitCode "git diff whitespace validation failed"

Write-Host ""
Write-Host "=== COMMIT AND PUSH PHASE 10 ===" -ForegroundColor Cyan

git add -A
Assert-ExitCode "git add failed"
$Staged = git diff --cached --name-only
Assert-ExitCode "Could not inspect staged files"
if (-not $Staged) { throw "No Phase 10 files are staged." }

git commit -m "feat: add Phase 10 messaging automation"
Assert-ExitCode "Phase 10 commit failed"
$Commit = (git rev-parse HEAD).Trim()
Assert-ExitCode "Could not read Phase 10 commit"

git push origin main
Assert-ExitCode "Phase 10 push failed"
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
    $FailureLog = Join-Path $HOME "Downloads\Holy-Life-Phase10-GitHub-Actions-Failed-Log.txt"
    gh run view $RunId --repo $Repository --log-failed 2>&1 | Out-File -LiteralPath $FailureLog -Encoding utf8
    throw "Phase 10 CI/CD failed. Failed log saved to: $FailureLog"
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
Write-Host "=== VERIFY PHASE 10 ROUTES ===" -ForegroundColor Cyan
$AllowedProtectedStatuses = @(200, 302, 303, 307, 308)
$Routes = @(
    "https://holylife.techteamlead.com/admin/messages",
    "https://holylife.techteamlead.com/dashboard/notifications"
)
$RouteReport = @()
foreach ($Route in $Routes) {
    $Status = Get-HttpStatus $Route
    if ($Status -notin $AllowedProtectedStatuses) { throw "$Route returned HTTP $Status." }
    $RouteReport += "$Route (HTTP $Status)"
}

$DispatchStatus = & curl.exe --silent --show-error --output NUL --write-out "%{http_code}" --max-time 25 -X POST "https://holylife.techteamlead.com/api/internal/messaging/dispatch"
if ($LASTEXITCODE -ne 0) { throw "Messaging dispatcher auth verification failed." }
if ([int]$DispatchStatus -ne 401) { throw "Unauthenticated messaging dispatch returned HTTP $DispatchStatus instead of 401." }

$ReportPath = Join-Path $HOME ("Downloads\Holy-Life-Phase10-Deployment-Report-{0}.txt" -f (Get-Date -Format "yyyyMMdd-HHmmss"))
@"
Holy Life Phase 10 deployed
Architecture: DB_OUTBOX_SIGNED_WEBHOOK
External provider mode on demo: disabled by default
Commit: $Commit
GitHub Actions run: $RunId
Health: $($Health.status)
Database: $($Health.database)
Unauthenticated dispatcher guard: HTTP $DispatchStatus

Routes:
$($RouteReport -join "`r`n")

Provider configuration is intentionally not enabled automatically.
Marketing requires explicit user opt-in.
"@ | Set-Content -LiteralPath $ReportPath -Encoding UTF8

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "PHASE 10 MESSAGING AUTOMATION DEPLOYED SUCCESSFULLY" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "Commit: $Commit"
Write-Host "Run ID: $RunId"
Write-Host "Communications: https://holylife.techteamlead.com/admin/messages"
Write-Host "User preferences: https://holylife.techteamlead.com/dashboard/notifications"
Write-Host "Health: https://holylife.techteamlead.com/api/health"
Write-Host "Report: $ReportPath"
