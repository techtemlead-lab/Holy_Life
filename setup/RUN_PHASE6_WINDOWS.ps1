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
Write-Host "HOLY LIFE PHASE 6 E-COMMERCE CI/CD" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

if (-not (Get-Command git.exe -ErrorAction SilentlyContinue)) {
    throw "git.exe is required."
}
if (-not (Get-Command gh.exe -ErrorAction SilentlyContinue)) {
    throw "gh.exe is required."
}

gh auth status --hostname github.com
Assert-ExitCode "GitHub CLI is not authenticated"

& "$ProjectPath\VALIDATE_PHASE6_WINDOWS.ps1" -ProjectPath $ProjectPath

git diff --check
Assert-ExitCode "git diff whitespace validation failed"

Write-Host ""
Write-Host "=== CREATE PHASE 5 BASELINE TAG WHEN ABSENT ===" -ForegroundColor Cyan
$ExistingTag = git tag --list "phase-5-complete"
if (-not $ExistingTag) {
    $BaselineCommit = (git rev-parse HEAD).Trim()
    git tag -a "phase-5-complete" $BaselineCommit -m "Holy Life Phase 5 complete baseline"
    Assert-ExitCode "Could not create phase-5-complete tag"
    git push origin "phase-5-complete"
    Assert-ExitCode "Could not push phase-5-complete tag"
}
else {
    Write-Host "Tag phase-5-complete already exists; keeping it unchanged."
}

Write-Host ""
Write-Host "=== COMMIT AND PUSH PHASE 6 ===" -ForegroundColor Cyan

git add --all
Assert-ExitCode "git add failed"

$Pending = git diff --cached --name-only
if (-not $Pending) {
    throw "No Phase 6 changes are staged. The patch may already be applied."
}

git commit -m "feat: add Phase 6 e-commerce operations"
Assert-ExitCode "Phase 6 commit failed"

$Commit = (git rev-parse HEAD).Trim()
git push origin main
Assert-ExitCode "Phase 6 push failed"
Write-Host "Pushed commit: $Commit" -ForegroundColor Green

Write-Host ""
Write-Host "=== WAIT FOR GITHUB ACTIONS ===" -ForegroundColor Cyan
$RunId = $null
for ($Attempt = 1; $Attempt -le 60; $Attempt++) {
    $RunsJson = gh run list --repo $Repository --branch main --commit $Commit --limit 5 --json databaseId,workflowName,status,conclusion,headSha 2>$null
    if ($LASTEXITCODE -eq 0 -and $RunsJson) {
        $Runs = $RunsJson | ConvertFrom-Json
        $Run = $Runs | Where-Object {
            $_.workflowName -eq "Holy Life CI and Demo Deployment" -and $_.headSha -eq $Commit
        } | Select-Object -First 1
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
    throw "Phase 6 CI/CD failed. Failed log saved to: $FailureLog"
}

Write-Host ""
Write-Host "=== VERIFY LIVE HEALTH ===" -ForegroundColor Cyan
$Health = $null
for ($Attempt = 1; $Attempt -le 30; $Attempt++) {
    try {
        $Health = Invoke-RestMethod -Uri "https://holylife.techteamlead.com/api/health" -TimeoutSec 15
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
Write-Host "=== VERIFY PUBLIC SHOP ===" -ForegroundColor Cyan
$Shop = Invoke-WebRequest -Uri "https://holylife.techteamlead.com/shop" -UseBasicParsing -TimeoutSec 25
if ($Shop.StatusCode -ne 200) {
    throw "Live shop returned HTTP $($Shop.StatusCode)."
}
if ($Shop.Content -notmatch "Holy Life Shop") {
    throw "Live shop loaded but the Phase 6 catalog marker was not found."
}

$ReportPath = Join-Path $HOME ("Downloads\Holy-Life-Phase6-Deployment-Report-{0}.txt" -f (Get-Date -Format "yyyyMMdd-HHmmss"))
@"
Holy Life Phase 6 deployment completed
Commit: $Commit
GitHub Actions run: $RunId
Live: https://holylife.techteamlead.com
Shop: https://holylife.techteamlead.com/shop
Cart: https://holylife.techteamlead.com/cart
Orders: https://holylife.techteamlead.com/dashboard/shopping/orders
Admin products: https://holylife.techteamlead.com/admin/commerce/products
Admin orders: https://holylife.techteamlead.com/admin/commerce/orders
Health status: $($Health.status)
Database: $($Health.database)
"@ | Set-Content -LiteralPath $ReportPath -Encoding UTF8

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "PHASE 6 E-COMMERCE DEPLOYED SUCCESSFULLY" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "Commit: $Commit"
Write-Host "Shop:   https://holylife.techteamlead.com/shop"
Write-Host "Cart:   https://holylife.techteamlead.com/cart"
Write-Host "Orders: https://holylife.techteamlead.com/dashboard/shopping/orders"
Write-Host "Admin:  https://holylife.techteamlead.com/admin/commerce/products"
Write-Host "Report: $ReportPath"
