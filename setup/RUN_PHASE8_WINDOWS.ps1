param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2",

    [Parameter(Mandatory = $false)]
    [string]$Repository = "techtemlead-lab/Holy_Life"
)

$ErrorActionPreference = "Stop"
$WorkflowName = "Holy Life CI and Demo Deployment"
$Phase7Commit = "8f9019e76bf5bddaa45cce5b828a732d27e593ad"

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

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "HOLY LIFE PHASE 8 UNIFIED DASHBOARD CI/CD" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

gh auth status --hostname github.com
Assert-ExitCode "GitHub CLI is not authenticated"

& "$ProjectPath\VALIDATE_PHASE8_WINDOWS.ps1" `
    -ProjectPath $ProjectPath

git diff --check
Assert-ExitCode "git diff whitespace validation failed"

$Phase7Tag = git tag -l "phase-7-complete"
Assert-ExitCode "Could not read Git tags"

if (-not $Phase7Tag) {
    git tag `
        -a phase-7-complete `
        $Phase7Commit `
        -m "Phase 7 course and learning management complete"
    Assert-ExitCode "Phase 7 tag creation failed"

    git push origin phase-7-complete
    Assert-ExitCode "Phase 7 tag push failed"
}

Write-Host ""
Write-Host "=== COMMIT AND PUSH PHASE 8 ===" -ForegroundColor Cyan

git add -A
Assert-ExitCode "git add failed"

$Staged = git diff --cached --name-only
Assert-ExitCode "Could not inspect staged files"

if (-not $Staged) {
    throw "No Phase 8 files are staged."
}

git commit -m "feat: add Phase 8 unified public user dashboard"
Assert-ExitCode "Phase 8 commit failed"

$Commit = (git rev-parse HEAD).Trim()
Assert-ExitCode "Could not read the Phase 8 commit"

git push origin main
Assert-ExitCode "Phase 8 push failed"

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

gh run watch `
    $RunId `
    --repo $Repository `
    --exit-status

if ($LASTEXITCODE -ne 0) {
    $FailureLog = Join-Path `
        $HOME `
        "Downloads\Holy-Life-GitHub-Actions-Failed-Log.txt"

    gh run view `
        $RunId `
        --repo $Repository `
        --log-failed `
        2>&1 |
    Out-File `
        -LiteralPath $FailureLog `
        -Encoding utf8

    throw "Phase 8 CI/CD failed. Failed log saved to: $FailureLog"
}

Write-Host ""
Write-Host "=== VERIFY LIVE HEALTH ===" -ForegroundColor Cyan

$Health = $null

for ($Attempt = 1; $Attempt -le 30; $Attempt++) {
    try {
        $Health = Invoke-RestMethod `
            -Uri "https://holylife.techteamlead.com/api/health" `
            -TimeoutSec 15

        if (
            $Health.status -eq "ok" -and
            $Health.database -eq "reachable"
        ) {
            break
        }
    }
    catch {
        $Health = $null
    }

    Start-Sleep -Seconds 5
}

if (
    -not $Health -or
    $Health.status -ne "ok" -or
    $Health.database -ne "reachable"
) {
    throw "Live health did not confirm database reachability."
}

Write-Host ""
Write-Host "=== VERIFY UNIFIED DASHBOARD ROUTES ===" -ForegroundColor Cyan

$DashboardStatus = Get-HttpStatus `
    "https://holylife.techteamlead.com/dashboard"
$NotificationsStatus = Get-HttpStatus `
    "https://holylife.techteamlead.com/dashboard/notifications"
$LoginStatus = Get-HttpStatus `
    "https://holylife.techteamlead.com/login"

$AllowedProtectedStatuses = @(200, 302, 303, 307, 308)
if ($DashboardStatus -notin $AllowedProtectedStatuses) {
    throw "Dashboard route returned HTTP $DashboardStatus."
}
if ($NotificationsStatus -notin $AllowedProtectedStatuses) {
    throw "Notification route returned HTTP $NotificationsStatus."
}
if ($LoginStatus -ne 200) {
    throw "Login route returned HTTP $LoginStatus."
}

$ReportPath = Join-Path `
    $HOME `
    ("Downloads\Holy-Life-Phase8-Deployment-Report-{0}.txt" -f `
        (Get-Date -Format "yyyyMMdd-HHmmss"))

$Report = @"
Holy Life Phase 8 deployed
Commit: $Commit
GitHub Actions run: $RunId
Dashboard: https://holylife.techteamlead.com/dashboard (HTTP $DashboardStatus)
Notifications: https://holylife.techteamlead.com/dashboard/notifications (HTTP $NotificationsStatus)
Payments: https://holylife.techteamlead.com/dashboard/payments
Saved items: https://holylife.techteamlead.com/dashboard/saved
Profile: https://holylife.techteamlead.com/dashboard/profile
Address book: https://holylife.techteamlead.com/dashboard/profile/addresses
Health: $($Health.status)
Database: $($Health.database)
"@

$Report | Set-Content `
    -LiteralPath $ReportPath `
    -Encoding UTF8

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "PHASE 8 UNIFIED DASHBOARD DEPLOYED SUCCESSFULLY" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "Commit:    $Commit"
Write-Host "Dashboard: https://holylife.techteamlead.com/dashboard"
Write-Host "Health:    https://holylife.techteamlead.com/api/health"
Write-Host "Report:    $ReportPath"
