param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2",

    [Parameter(Mandatory = $false)]
    [string]$Repository = "techtemlead-lab/Holy_Life"
)

$ErrorActionPreference = "Stop"
$WorkflowName = "Holy Life CI and Demo Deployment"
$Phase12DeployedCommit = "02f1dfdb19de4f8a7f59a0c61a27df11156f0840"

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
$Branch = (git branch --show-current).Trim(); Assert-ExitCode "Could not read branch"
if ($Branch -ne "main") { throw "Phase 13 must run from main. Current branch: $Branch" }

git fetch origin main; Assert-ExitCode "Could not fetch origin/main"
$CurrentHead = (git rev-parse HEAD).Trim(); Assert-ExitCode "Could not read HEAD"
$RemoteHead = (git rev-parse origin/main).Trim(); Assert-ExitCode "Could not read origin/main"

if ($CurrentHead -ne $Phase12DeployedCommit -or $RemoteHead -ne $Phase12DeployedCommit) {
    throw "Phase 13 requires deployed Phase 12 commit $Phase12DeployedCommit. Local=$CurrentHead origin/main=$RemoteHead"
}

$WorkingTree = git status --porcelain; Assert-ExitCode "Could not inspect working tree"
if (-not $WorkingTree) { throw "No Phase 13 changes are present. Apply the replace patch first." }

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "HOLY LIFE PHASE 13 ANALYTICS, AUDIT & BACKUP CI/CD" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "Phase 11 SSLCOMMERZ sandbox acceptance remains pending." -ForegroundColor Yellow
Write-Host "Phase 12 clinical browser acceptance remains pending." -ForegroundColor Yellow

gh auth status --hostname github.com; Assert-ExitCode "GitHub CLI is not authenticated"
& "$ProjectPath\VALIDATE_PHASE13_WINDOWS.ps1" -ProjectPath $ProjectPath

git diff --check; Assert-ExitCode "git diff whitespace validation failed"

Write-Host ""
Write-Host "=== COMMIT AND PUSH PHASE 13 ===" -ForegroundColor Cyan
git add -A; Assert-ExitCode "git add failed"
$Staged = git diff --cached --name-only; Assert-ExitCode "Could not inspect staged files"
if (-not $Staged) { throw "No Phase 13 files are staged." }

git commit -m "feat: add Phase 13 analytics audit and backup assurance"; Assert-ExitCode "Phase 13 commit failed"
$Commit = (git rev-parse HEAD).Trim(); Assert-ExitCode "Could not read Phase 13 commit"
git push origin main; Assert-ExitCode "Phase 13 push failed"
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
    $FailureLog = Join-Path $HOME "Downloads\Holy-Life-Phase13-GitHub-Actions-Failed-Log.txt"
    gh run view $RunId --repo $Repository --log-failed 2>&1 | Out-File -LiteralPath $FailureLog -Encoding utf8
    throw "Phase 13 CI/CD failed after Git state advanced. Do not reset; fix forward. Failed log: $FailureLog"
}

Write-Host ""
Write-Host "=== CONFIGURE PHASE 13 OPERATIONS ===" -ForegroundColor Cyan
try {
    & "$ProjectPath\setup\CONFIGURE_PHASE13_OPERATIONS_WINDOWS.ps1"
}
catch {
    $OpsFailure = Join-Path $HOME "Downloads\Holy-Life-Phase13-Operations-Configuration-Failed.txt"
    $FailureText = "Phase 13 code/CI/deployment succeeded, but operations secret/timer configuration failed.`r`n" +
        "Commit: $Commit`r`n" +
        "Run ID: $RunId`r`n" +
        "Error: $($_.Exception.Message)`r`n`r`n" +
        "Do not reset Git. Fix the operations configuration forward.`r`n"
    $FailureText | Set-Content -LiteralPath $OpsFailure -Encoding UTF8
    throw "Phase 13 application deployed, but operations configuration is incomplete. Details: $OpsFailure"
}

Write-Host ""
Write-Host "=== VERIFY LIVE HEALTH ===" -ForegroundColor Cyan
$Health = Invoke-RestMethod -Uri "https://holylife.techteamlead.com/api/health" -TimeoutSec 20
if ($Health.status -ne "ok" -or $Health.database -ne "reachable") {
    throw "Live health did not confirm database reachability."
}

Write-Host ""
Write-Host "=== VERIFY PHASE 13 ROUTES ===" -ForegroundColor Cyan
$AllowedProtectedStatuses = @(200, 302, 303, 307, 308)
$Routes = @(
    "https://holylife.techteamlead.com/admin/analytics",
    "https://holylife.techteamlead.com/admin/audit",
    "https://holylife.techteamlead.com/admin/operations/backups"
)
$RouteReport = @()
foreach ($Route in $Routes) {
    $Status = Get-HttpStatus $Route
    if ($Status -notin $AllowedProtectedStatuses) { throw "$Route returned HTTP $Status." }
    $RouteReport += "$Route (HTTP $Status)"
}

$ReportPath = Join-Path $HOME ("Downloads\Holy-Life-Phase13-Deployment-Report-{0}.txt" -f (Get-Date -Format "yyyyMMdd-HHmmss"))
$ReportLines = @(
    "Holy Life Phase 13 deployed",
    "Scope: cross-module analytics, audit explorer/export, backup/restore assurance, operational telemetry",
    "Commit: $Commit",
    "GitHub Actions run: $RunId",
    "Health: $($Health.status)",
    "Database: $($Health.database)",
    "Phase 11 SSLCOMMERZ sandbox acceptance: pending",
    "Phase 12 clinical browser acceptance: pending",
    "",
    "Routes:",
    ($RouteReport -join "`r`n")
)
$ReportLines -join "`r`n" | Set-Content -LiteralPath $ReportPath -Encoding UTF8

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "PHASE 13 ANALYTICS, AUDIT & BACKUP DEPLOYED SUCCESSFULLY" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "Commit: $Commit"
Write-Host "Run ID: $RunId"
Write-Host "Analytics: https://holylife.techteamlead.com/admin/analytics"
Write-Host "Audit: https://holylife.techteamlead.com/admin/audit"
Write-Host "Backup assurance: https://holylife.techteamlead.com/admin/operations/backups"
Write-Host "Report: $ReportPath"
