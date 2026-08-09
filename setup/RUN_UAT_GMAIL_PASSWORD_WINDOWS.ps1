param(
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2",
    [string]$Repository = "techtemlead-lab/Holy_Life"
)

$ErrorActionPreference = "Stop"
$ExpectedBaseline = "bdd1d6caefcadb091f531915873b3c2497dd4010"
$WorkflowName = "Holy Life CI and Demo Deployment"
$ProductionOrigin = "https://holylife.techteamlead.com"

function Assert-Exit([string]$Message) { if ($LASTEXITCODE -ne 0) { throw "$Message (exit $LASTEXITCODE)" } }

Set-Location -LiteralPath $ProjectPath
$Branch = (git branch --show-current).Trim(); Assert-Exit "Could not read branch"
if ($Branch -ne "main") { throw "Run from main branch." }
git fetch origin main; Assert-Exit "Could not fetch origin/main"
$Head = (git rev-parse HEAD).Trim(); Assert-Exit "Could not read HEAD"
$Remote = (git rev-parse origin/main).Trim(); Assert-Exit "Could not read origin/main"
if ($Head -ne $ExpectedBaseline -or $Remote -ne $ExpectedBaseline) { throw "Expected baseline $ExpectedBaseline. Local=$Head origin/main=$Remote" }

& "$ProjectPath\VALIDATE_UAT_GMAIL_PASSWORD_WINDOWS.ps1" -ProjectPath $ProjectPath

gh auth status --hostname github.com; Assert-Exit "GitHub CLI is not authenticated"

Write-Host ""; Write-Host "=== COMMIT + PUSH UAT AUTH UPDATE ===" -ForegroundColor Cyan
git add -A; Assert-Exit "git add failed"
$Staged = git diff --cached --name-only; Assert-Exit "Could not inspect staged changes"
if (-not $Staged) { throw "No UAT Gmail/password changes are staged." }
git commit -m "feat: add Gmail auth email and password visibility"; Assert-Exit "Commit failed"
$Commit = (git rev-parse HEAD).Trim(); Assert-Exit "Could not read new commit"
git push origin main; Assert-Exit "Push failed"
Write-Host "Pushed commit: $Commit" -ForegroundColor Green

Write-Host ""; Write-Host "=== WAIT FOR GITHUB ACTIONS ===" -ForegroundColor Cyan
$RunId = $null
for ($Attempt = 1; $Attempt -le 60; $Attempt++) {
    $Json = gh run list --repo $Repository --branch main --commit $Commit --limit 5 --json databaseId,workflowName,headSha 2>$null
    if ($LASTEXITCODE -eq 0 -and $Json) {
        $Runs = @($Json | ConvertFrom-Json)
        $Run = $Runs | Where-Object { $_.workflowName -eq $WorkflowName -and $_.headSha -eq $Commit } | Select-Object -First 1
        if ($Run) { $RunId = [string]$Run.databaseId; break }
    }
    Start-Sleep -Seconds 3
}
if (-not $RunId) { throw "GitHub Actions run was not discovered for $Commit." }
Write-Host "Run ID: $RunId"
gh run watch $RunId --repo $Repository --exit-status
if ($LASTEXITCODE -ne 0) {
    $FailureLog = Join-Path $HOME "Downloads\Holy-Life-UAT-Gmail-Password-CI-Failed.txt"
    gh run view $RunId --repo $Repository --log-failed 2>&1 | Out-File -LiteralPath $FailureLog -Encoding utf8
    throw "CI failed after Git advanced. Do not reset; fix forward. Log: $FailureLog"
}

Write-Host ""; Write-Host "=== CONFIGURE GMAIL + OWNER/SUPPORT INFO ===" -ForegroundColor Cyan
& "$ProjectPath\setup\CONFIGURE_UAT_GMAIL_AND_IDENTITY_WINDOWS.ps1" -ProjectPath $ProjectPath

Write-Host ""; Write-Host "=== VERIFY LIVE APP ===" -ForegroundColor Cyan
$Health = Invoke-RestMethod -Uri "$ProductionOrigin/api/health" -TimeoutSec 20
if ($Health.status -ne "ok" -or $Health.database -ne "reachable") { throw "Live health failed." }
$Register = Invoke-WebRequest -Uri "$ProductionOrigin/register" -UseBasicParsing -TimeoutSec 20
if ($Register.StatusCode -ne 200) { throw "Register page returned HTTP $($Register.StatusCode)." }

Write-Host ""; Write-Host "============================================================" -ForegroundColor Green
Write-Host "UAT GMAIL + PASSWORD UPDATE DEPLOYED" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "Commit: $Commit"
Write-Host "Run ID: $RunId"
Write-Host "Health: status=ok, database=reachable"
Write-Host "Register: $ProductionOrigin/register"
Write-Host "Password: minimum 6 characters + eye show/hide"
Write-Host "Auth sender: Holy Life <techtemlead@gmail.com>"
Write-Host "Next: create a NEW test user with an email and confirm the 6-digit email arrives." -ForegroundColor Cyan
