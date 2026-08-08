param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2",

    [Parameter(Mandatory = $false)]
    [string]$Repository = "techtemlead-lab/Holy_Life"
)

$ErrorActionPreference = "Stop"
$WorkflowName = "Holy Life CI and Demo Deployment"
$Phase8Commit = "eab65ca474b6a30ff5ff6e3d9faf05e652a7e862"

function Assert-ExitCode {
    param([Parameter(Mandatory = $true)][string]$Message)

    if ($LASTEXITCODE -ne 0) {
        throw "$Message (exit $LASTEXITCODE)"
    }
}

function Get-HttpStatus {
    param([Parameter(Mandatory = $true)][string]$Url)

    $Status = & curl.exe `
        --silent `
        --show-error `
        --output NUL `
        --write-out "%{http_code}" `
        --max-time 25 `
        $Url

    if ($LASTEXITCODE -ne 0) {
        throw "HTTP verification failed for $Url"
    }

    return [int]$Status
}

Set-Location $ProjectPath

$Branch = (git branch --show-current).Trim()
Assert-ExitCode "Could not read the current Git branch"
if ($Branch -ne "main") {
    throw "Phase 9 must run from main. Current branch: $Branch"
}

$CurrentHead = (git rev-parse HEAD).Trim()
Assert-ExitCode "Could not read the current Git commit"
$RemoteHead = (git rev-parse origin/main).Trim()
Assert-ExitCode "Could not read origin/main"

if ($CurrentHead -ne $Phase8Commit -or $RemoteHead -ne $Phase8Commit) {
    throw @"
Phase 9 baseline changed before commit.

Expected:
$Phase8Commit

Local:
$CurrentHead

origin/main:
$RemoteHead
"@
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "HOLY LIFE PHASE 9 LOCAL/MANUAL FINANCE CI/CD" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

gh auth status --hostname github.com
Assert-ExitCode "GitHub CLI is not authenticated"

& "$ProjectPath\VALIDATE_PHASE9_WINDOWS.ps1" -ProjectPath $ProjectPath

git diff --check
Assert-ExitCode "git diff whitespace validation failed"

$Phase8Tag = git tag -l "phase-8-complete"
Assert-ExitCode "Could not read Git tags"

if (-not $Phase8Tag) {
    git tag -a phase-8-complete $Phase8Commit -m "Phase 8 unified public user dashboard complete"
    Assert-ExitCode "Phase 8 tag creation failed"
    git push origin phase-8-complete
    Assert-ExitCode "Phase 8 tag push failed"
}

Write-Host ""
Write-Host "=== COMMIT AND PUSH PHASE 9 ===" -ForegroundColor Cyan

git add -A
Assert-ExitCode "git add failed"

$Staged = git diff --cached --name-only
Assert-ExitCode "Could not inspect staged files"

if (-not $Staged) {
    throw "No Phase 9 files are staged."
}

git commit -m "feat: add Phase 9 local finance notifications and reporting"
Assert-ExitCode "Phase 9 commit failed"

$Commit = (git rev-parse HEAD).Trim()
Assert-ExitCode "Could not read the Phase 9 commit"

git push origin main
Assert-ExitCode "Phase 9 push failed"

Write-Host "Pushed commit: $Commit" -ForegroundColor Green

Write-Host ""
Write-Host "=== WAIT FOR GITHUB ACTIONS ===" -ForegroundColor Cyan

$RunId = $null

for ($Attempt = 1; $Attempt -le 60; $Attempt++) {
    $RunsJson = gh run list `
        --repo $Repository `
        --branch main `
        --commit $Commit `
        --limit 5 `
        --json databaseId,workflowName,status,conclusion,headSha `
        2>$null

    if ($LASTEXITCODE -eq 0 -and $RunsJson) {
        $Runs = @($RunsJson | ConvertFrom-Json)
        $Run = $Runs |
            Where-Object {
                $_.workflowName -eq $WorkflowName -and
                $_.headSha -eq $Commit
            } |
            Select-Object -First 1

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

    gh run view $RunId --repo $Repository --log-failed 2>&1 |
        Out-File -LiteralPath $FailureLog -Encoding utf8

    throw "Phase 9 CI/CD failed. Failed log saved to: $FailureLog"
}

Write-Host ""
Write-Host "=== VERIFY LIVE HEALTH ===" -ForegroundColor Cyan

$Health = $null

for ($Attempt = 1; $Attempt -le 30; $Attempt++) {
    try {
        $Health = Invoke-RestMethod `
            -Uri "https://holylife.techteamlead.com/api/health" `
            -TimeoutSec 15

        if ($Health.status -eq "ok" -and $Health.database -eq "reachable") {
            break
        }
    }
    catch {
        $Health = $null
    }

    Start-Sleep -Seconds 5
}

if (-not $Health -or $Health.status -ne "ok" -or $Health.database -ne "reachable") {
    throw "Live health did not confirm database reachability."
}

Write-Host ""
Write-Host "=== VERIFY PHASE 9 ROUTES ===" -ForegroundColor Cyan

$AllowedProtectedStatuses = @(200, 302, 303, 307, 308)
$Routes = @(
    "https://holylife.techteamlead.com/dashboard/payments",
    "https://holylife.techteamlead.com/admin/finance/payments",
    "https://holylife.techteamlead.com/admin/finance/transactions",
    "https://holylife.techteamlead.com/admin/reports",
    "https://holylife.techteamlead.com/admin/notifications"
)

$RouteReport = @()

foreach ($Route in $Routes) {
    $Status = Get-HttpStatus $Route
    if ($Status -notin $AllowedProtectedStatuses) {
        throw "$Route returned HTTP $Status."
    }
    $RouteReport += "$Route (HTTP $Status)"
}

$ReportPath = Join-Path `
    $HOME `
    ("Downloads\Holy-Life-Phase9-Deployment-Report-{0}.txt" -f (Get-Date -Format "yyyyMMdd-HHmmss"))

@"
Holy Life Phase 9 deployed
Mode: LOCAL_MANUAL_ONLY
Commit: $Commit
GitHub Actions run: $RunId
Health: $($Health.status)
Database: $($Health.database)

Routes:
$($RouteReport -join "`r`n")

External payment gateway: disabled
External email: disabled
External SMS: disabled
External push: disabled
"@ | Set-Content -LiteralPath $ReportPath -Encoding UTF8

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "PHASE 9 LOCAL/MANUAL FINANCE DEPLOYED SUCCESSFULLY" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "Commit:  $Commit"
Write-Host "Run ID:  $RunId"
Write-Host "Finance: https://holylife.techteamlead.com/admin/finance/payments"
Write-Host "Reports: https://holylife.techteamlead.com/admin/reports"
Write-Host "Health:  https://holylife.techteamlead.com/api/health"
Write-Host "Report:  $ReportPath"
