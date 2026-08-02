param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = (Split-Path -Parent $PSScriptRoot),

    [Parameter(Mandatory = $false)]
    [string]$Repository = "techtemlead-lab/Holy_Life"
)

$ErrorActionPreference = "Stop"
$ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path
Set-Location $ProjectPath

function Assert-ExitCode {
    param([string]$Message)
    if ($LASTEXITCODE -ne 0) {
        throw "$Message (exit $LASTEXITCODE)"
    }
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "HOLY LIFE PHASE 5 DOCTOR + APPOINTMENT CI/CD" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

if (-not (Get-Command git.exe -ErrorAction SilentlyContinue)) {
    throw "git.exe is required."
}
if (-not (Get-Command gh.exe -ErrorAction SilentlyContinue)) {
    throw "gh.exe is required."
}

gh auth status --hostname github.com
Assert-ExitCode "GitHub CLI is not authenticated. Run gh auth login once, then rerun this script"

git status --short
if ($LASTEXITCODE -ne 0) { throw "Unable to read Git status." }

& "$ProjectPath\VALIDATE_PHASE5_WINDOWS.ps1" -ProjectPath $ProjectPath

git diff --check
Assert-ExitCode "git diff whitespace validation failed"

Write-Host ""
Write-Host "=== CREATE PHASE 4 BASELINE TAG WHEN ABSENT ===" -ForegroundColor Cyan
$ExistingTag = git tag --list "phase-4-complete"
if (-not $ExistingTag) {
    $BaselineCommit = git rev-parse HEAD
    git tag -a "phase-4-complete" $BaselineCommit -m "Holy Life Phase 4 complete baseline"
    Assert-ExitCode "Could not create phase-4-complete tag"
    git push origin "phase-4-complete"
    Assert-ExitCode "Could not push phase-4-complete tag"
} else {
    Write-Host "Tag phase-4-complete already exists; keeping it unchanged."
}

Write-Host ""
Write-Host "=== COMMIT AND PUSH PHASE 5 ===" -ForegroundColor Cyan

git add --all
Assert-ExitCode "git add failed"

$Pending = git diff --cached --name-only
if (-not $Pending) {
    throw "No Phase 5 changes are staged. The patch may already be applied."
}

git commit -m "feat: add Phase 5 doctor and appointment operations"
Assert-ExitCode "Phase 5 commit failed"

$Commit = (git rev-parse HEAD).Trim()
git push origin main
Assert-ExitCode "Phase 5 push failed"
Write-Host "Pushed commit: $Commit" -ForegroundColor Green

Write-Host ""
Write-Host "=== WAIT FOR GITHUB ACTIONS ===" -ForegroundColor Cyan
$RunId = $null
for ($Attempt = 1; $Attempt -le 60; $Attempt++) {
    $RunsJson = gh run list --repo $Repository --branch main --commit $Commit --limit 5 --json databaseId,workflowName,status,conclusion,headSha 2>$null
    if ($LASTEXITCODE -eq 0 -and $RunsJson) {
        $Runs = $RunsJson | ConvertFrom-Json
        $Run = $Runs | Where-Object { $_.workflowName -eq "Holy Life CI and Demo Deployment" -and $_.headSha -eq $Commit } | Select-Object -First 1
        if ($Run) {
            $RunId = [string]$Run.databaseId
            break
        }
    }
    Start-Sleep -Seconds 3
}

if (-not $RunId) {
    throw "GitHub Actions run was not discovered for commit $Commit."
}

Write-Host "GitHub Actions run ID: $RunId"
gh run watch $RunId --repo $Repository --exit-status
if ($LASTEXITCODE -ne 0) {
    $FailureLog = Join-Path $HOME "Downloads\Holy-Life-GitHub-Actions-Failed-Log.txt"
    gh run view $RunId --repo $Repository --log-failed 2>&1 | Out-File -LiteralPath $FailureLog -Encoding utf8
    throw "Phase 5 CI/CD failed. Failed log saved to: $FailureLog"
}

Write-Host ""
Write-Host "=== VERIFY LIVE HEALTH ===" -ForegroundColor Cyan
$Health = $null
for ($Attempt = 1; $Attempt -le 30; $Attempt++) {
    try {
        $Health = Invoke-RestMethod -Uri "https://holylife.techteamlead.com/api/health" -TimeoutSec 15
        if ($Health.status -eq "ok" -and $Health.database -eq "reachable") { break }
    } catch {
        $Health = $null
    }
    Start-Sleep -Seconds 5
}

if (-not $Health -or $Health.status -ne "ok" -or $Health.database -ne "reachable") {
    throw "Deployment finished but the live health endpoint did not confirm database reachability."
}

Write-Host ""
Write-Host "=== VERIFY PUBLIC APPOINTMENT PAGE ===" -ForegroundColor Cyan
$AppointmentPage = Invoke-WebRequest -Uri "https://holylife.techteamlead.com/appointment" -UseBasicParsing -TimeoutSec 20
if ($AppointmentPage.StatusCode -ne 200) {
    throw "The live appointment page returned HTTP $($AppointmentPage.StatusCode)."
}

$ReportPath = Join-Path $HOME ("Downloads\Holy-Life-Phase5-Deployment-Report-{0}.txt" -f (Get-Date -Format "yyyyMMdd-HHmmss"))
@"
Holy Life Phase 5 deployment completed
Commit: $Commit
GitHub Actions run: $RunId
Live: https://holylife.techteamlead.com
Appointment: https://holylife.techteamlead.com/appointment
Admin appointments: https://holylife.techteamlead.com/admin/healthcare/appointments
Health status: $($Health.status)
Database: $($Health.database)
"@ | Set-Content -LiteralPath $ReportPath -Encoding UTF8

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "PHASE 5 DOCTOR + APPOINTMENT DEPLOYED SUCCESSFULLY" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "Commit:      $Commit"
Write-Host "Live:        https://holylife.techteamlead.com"
Write-Host "Appointment: https://holylife.techteamlead.com/appointment"
Write-Host "Admin:       https://holylife.techteamlead.com/admin/healthcare/appointments"
Write-Host "Health:      https://holylife.techteamlead.com/api/health"
Write-Host "Report:      $ReportPath"
