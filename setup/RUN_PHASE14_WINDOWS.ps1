param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2",

    [Parameter(Mandatory = $false)]
    [string]$Repository = "techtemlead-lab/Holy_Life"
)

$ErrorActionPreference = "Stop"
$WorkflowName = "Holy Life CI and Demo Deployment"
$Phase13DeployedCommit = "914931cd0a82c86a588016c253b6b75209a42e14"
$ProductionOrigin = "https://holylife.techteamlead.com"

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

function Get-ResponseHeaders {
    param([Parameter(Mandatory = $true)][string]$Url)
    $Temp = [System.IO.Path]::GetTempFileName()
    try {
        & curl.exe --silent --show-error --output NUL --dump-header $Temp --max-time 25 $Url
        if ($LASTEXITCODE -ne 0) { throw "Header verification failed for $Url" }
        return [System.IO.File]::ReadAllText($Temp)
    }
    finally {
        Remove-Item -LiteralPath $Temp -Force -ErrorAction SilentlyContinue
    }
}

if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) {
    throw "Project path not found: $ProjectPath"
}
Set-Location -LiteralPath $ProjectPath

$Branch = (git branch --show-current).Trim(); Assert-ExitCode "Could not read branch"
if ($Branch -ne "main") { throw "Phase 14 must run from main. Current branch: $Branch" }

git fetch origin main; Assert-ExitCode "Could not fetch origin/main"
$CurrentHead = (git rev-parse HEAD).Trim(); Assert-ExitCode "Could not read HEAD"
$RemoteHead = (git rev-parse origin/main).Trim(); Assert-ExitCode "Could not read origin/main"

if ($CurrentHead -ne $Phase13DeployedCommit -or $RemoteHead -ne $Phase13DeployedCommit) {
    throw "Phase 14 requires deployed Phase 13 commit $Phase13DeployedCommit. Local=$CurrentHead origin/main=$RemoteHead"
}

$WorkingTree = git status --porcelain; Assert-ExitCode "Could not inspect working tree"
if (-not $WorkingTree) { throw "No Phase 14 changes are present. Apply the replace patch first." }

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "HOLY LIFE PHASE 14 FINAL PRODUCTION READINESS CI/CD" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "Phase 14 deployment is NOT production launch approval." -ForegroundColor Yellow
Write-Host "Phase 11 payment, Phase 12 clinical and Phase 13 browser acceptance gates remain pending until explicitly completed." -ForegroundColor Yellow

gh auth status --hostname github.com; Assert-ExitCode "GitHub CLI is not authenticated"
& "$ProjectPath\VALIDATE_PHASE14_WINDOWS.ps1" -ProjectPath $ProjectPath

git diff --check; Assert-ExitCode "git diff whitespace validation failed"

Write-Host ""
Write-Host "=== COMMIT AND PUSH PHASE 14 ===" -ForegroundColor Cyan
git add -A; Assert-ExitCode "git add failed"
$Staged = git diff --cached --name-only; Assert-ExitCode "Could not inspect staged files"
if (-not $Staged) { throw "No Phase 14 files are staged." }

git commit -m "feat: add Phase 14 production launch readiness"; Assert-ExitCode "Phase 14 commit failed"
$Commit = (git rev-parse HEAD).Trim(); Assert-ExitCode "Could not read Phase 14 commit"
git push origin main; Assert-ExitCode "Phase 14 push failed"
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
    $FailureLog = Join-Path $HOME "Downloads\Holy-Life-Phase14-GitHub-Actions-Failed-Log.txt"
    gh run view $RunId --repo $Repository --log-failed 2>&1 | Out-File -LiteralPath $FailureLog -Encoding utf8
    throw "Phase 14 CI/CD failed after Git state advanced. Do not reset; fix forward. Failed log: $FailureLog"
}

Write-Host ""
Write-Host "=== VERIFY LIVE HEALTH ===" -ForegroundColor Cyan
$Health = Invoke-RestMethod -Uri "$ProductionOrigin/api/health" -TimeoutSec 20
if ($Health.status -ne "ok" -or $Health.database -ne "reachable") {
    throw "Live health did not confirm application/database readiness."
}

Write-Host ""
Write-Host "=== VERIFY PHASE 14 PUBLIC METADATA AND SECURITY ===" -ForegroundColor Cyan
$PublicRoutes = @(
    "$ProductionOrigin/robots.txt",
    "$ProductionOrigin/sitemap.xml",
    "$ProductionOrigin/manifest.webmanifest"
)
$RouteReport = @()
foreach ($Route in $PublicRoutes) {
    $Status = Get-HttpStatus $Route
    if ($Status -ne 200) { throw "$Route returned HTTP $Status; expected 200." }
    $RouteReport += "$Route (HTTP $Status)"
}

$NotFoundStatus = Get-HttpStatus "$ProductionOrigin/__holy-life-phase14-final-not-found__"
if ($NotFoundStatus -ne 404) { throw "Custom not-found smoke returned HTTP $NotFoundStatus; expected 404." }
$RouteReport += "$ProductionOrigin/__holy-life-phase14-final-not-found__ (HTTP $NotFoundStatus)"

$LaunchStatus = Get-HttpStatus "$ProductionOrigin/admin/launch-readiness"
if ($LaunchStatus -notin @(200, 302, 303, 307, 308)) {
    throw "Launch-readiness route returned HTTP $LaunchStatus."
}
$RouteReport += "$ProductionOrigin/admin/launch-readiness (HTTP $LaunchStatus)"

$HomeHeaders = Get-ResponseHeaders "$ProductionOrigin/"
foreach ($RequiredHeader in @(
    "Content-Security-Policy:",
    "Strict-Transport-Security:",
    "X-Content-Type-Options: nosniff",
    "X-Frame-Options: DENY",
    "Referrer-Policy: strict-origin-when-cross-origin"
)) {
    if ($HomeHeaders -notmatch [Regex]::Escape($RequiredHeader)) {
        throw "Production homepage is missing required security header: $RequiredHeader"
    }
}
if ($HomeHeaders -match "(?im)^X-Powered-By:") {
    throw "Production homepage unexpectedly exposes X-Powered-By."
}

$LoginHeaders = Get-ResponseHeaders "$ProductionOrigin/login"
if ($LoginHeaders -notmatch "(?im)^Cache-Control:.*no-store") {
    throw "Production login route is not no-store."
}

$ReportPath = Join-Path $HOME ("Downloads\Holy-Life-Phase14-Deployment-Report-{0}.txt" -f (Get-Date -Format "yyyyMMdd-HHmmss"))
$ReportLines = @(
    "Holy Life Phase 14 deployed",
    "Scope: final production readiness, fail-closed launch gate, SEO/error UX, deployment smoke, rollback/image retention and CI hardening",
    "Commit: $Commit",
    "GitHub Actions run: $RunId",
    "Health: $($Health.status)",
    "Database: $($Health.database)",
    "Launch approval: NOT GRANTED BY DEPLOYMENT",
    "Phase 11 SSLCOMMERZ sandbox/live acceptance: pending until explicitly completed",
    "Phase 12 clinical browser acceptance: pending until explicitly completed",
    "Phase 13 analytics/audit/backup browser acceptance: pending until explicitly completed",
    "Launch readiness dashboard: $ProductionOrigin/admin/launch-readiness",
    "The dashboard is expected to remain LAUNCH BLOCKED until configuration/content/backup/manual acceptance gates pass.",
    "",
    "Routes:",
    ($RouteReport -join "`r`n")
)
$ReportLines -join "`r`n" | Set-Content -LiteralPath $ReportPath -Encoding UTF8

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "PHASE 14 PRODUCTION READINESS DEPLOYED SUCCESSFULLY" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "Commit: $Commit"
Write-Host "Run ID: $RunId"
Write-Host "Health: status=$($Health.status), database=$($Health.database)"
Write-Host "Launch readiness: $ProductionOrigin/admin/launch-readiness"
Write-Host "Report: $ReportPath"
Write-Host "IMPORTANT: Phase 14 deployment does not mean Holy Life is approved for client launch." -ForegroundColor Yellow
