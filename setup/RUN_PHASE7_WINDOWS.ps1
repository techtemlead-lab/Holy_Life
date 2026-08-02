param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2",

    [Parameter(Mandatory = $false)]
    [string]$Repository = "techtemlead-lab/Holy_Life"
)

$ErrorActionPreference = "Stop"

function Assert-ExitCode {
    param([Parameter(Mandatory = $true)][string]$Message)

    if ($LASTEXITCODE -ne 0) {
        throw "$Message (exit $LASTEXITCODE)"
    }
}

Set-Location $ProjectPath

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "HOLY LIFE PHASE 7 COURSE + LEARNING CI/CD" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

gh auth status --hostname github.com
Assert-ExitCode "GitHub CLI is not authenticated"

& "$ProjectPath\VALIDATE_PHASE7_WINDOWS.ps1" `
    -ProjectPath $ProjectPath

git diff --check
Assert-ExitCode "git diff whitespace validation failed"

$Phase6Tag = git tag -l "phase-6-complete"
Assert-ExitCode "Could not read Git tags"

if (-not $Phase6Tag) {
    git tag `
        -a phase-6-complete `
        ea373c72321617fc4e51b6f23afef08cb6eaf725 `
        -m "Phase 6 e-commerce complete"
    Assert-ExitCode "Phase 6 tag creation failed"

    git push origin phase-6-complete
    Assert-ExitCode "Phase 6 tag push failed"
}

Write-Host ""
Write-Host "=== COMMIT AND PUSH PHASE 7 ===" -ForegroundColor Cyan

git add -A
Assert-ExitCode "git add failed"

$Staged = git diff --cached --name-only
Assert-ExitCode "Could not inspect staged files"

if (-not $Staged) {
    throw "No Phase 7 files are staged."
}

git commit -m "feat: add Phase 7 course and learning management"
Assert-ExitCode "Phase 7 commit failed"

$Commit = (git rev-parse HEAD).Trim()
Assert-ExitCode "Could not read the Phase 7 commit"

git push origin main
Assert-ExitCode "Phase 7 push failed"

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
        $Runs = $RunsJson | ConvertFrom-Json
        $Run = $Runs |
            Where-Object {
                $_.workflowName -eq "Holy Life CI and Demo Deployment" -and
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

    throw "Phase 7 CI/CD failed. Failed log saved to: $FailureLog"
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
Write-Host "=== VERIFY PUBLIC COURSES ===" -ForegroundColor Cyan

$Courses = Invoke-WebRequest `
    -Uri "https://holylife.techteamlead.com/courses" `
    -UseBasicParsing `
    -TimeoutSec 25

if ($Courses.StatusCode -ne 200) {
    throw "Live courses returned HTTP $($Courses.StatusCode)."
}

$Admin = Invoke-WebRequest `
    -Uri "https://holylife.techteamlead.com/admin/learning/courses" `
    -UseBasicParsing `
    -MaximumRedirection 0 `
    -SkipHttpErrorCheck `
    -TimeoutSec 25

if ($Admin.StatusCode -notin @(200, 302, 303, 307, 308)) {
    throw "Learning admin route returned HTTP $($Admin.StatusCode)."
}

$ReportPath = Join-Path `
    $HOME `
    ("Downloads\Holy-Life-Phase7-Deployment-Report-{0}.txt" -f `
        (Get-Date -Format "yyyyMMdd-HHmmss"))

$Report = @"
Holy Life Phase 7 deployed
Commit: $Commit
GitHub Actions run: $RunId
Courses: https://holylife.techteamlead.com/courses
Student dashboard: https://holylife.techteamlead.com/dashboard/learning/courses
Admin: https://holylife.techteamlead.com/admin/learning/courses
Health: $($Health.status)
Database: $($Health.database)
"@

$Report | Set-Content `
    -LiteralPath $ReportPath `
    -Encoding UTF8

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "PHASE 7 COURSE + LEARNING DEPLOYED SUCCESSFULLY" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "Commit:  $Commit"
Write-Host "Courses: https://holylife.techteamlead.com/courses"
Write-Host "Admin:   https://holylife.techteamlead.com/admin/learning/courses"
Write-Host "Health:  https://holylife.techteamlead.com/api/health"
Write-Host "Report:  $ReportPath"
