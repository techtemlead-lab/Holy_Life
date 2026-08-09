param(
    [string]$ProjectPath = "G:\Current Project\Development\Holy Life Project\Holy Life Main\holy-life-phase-0-1-2",
    [string]$Repository = "techtemlead-lab/Holy_Life"
)

$ErrorActionPreference = "Stop"
$ExpectedBaseline = "d6d67d0c3fefc568d7dbc3c5816816db8a7c46d6"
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
$Status = git status --porcelain
if ($Status) { throw "Working tree must be clean before running this fix-forward helper." }

& "$ProjectPath\VALIDATE_AUTH_NAV_OWNER_FIX_WINDOWS.ps1" -ProjectPath $ProjectPath

gh auth status --hostname github.com; Assert-Exit "GitHub CLI is not authenticated"

Write-Host ""; Write-Host "=== COMMIT + PUSH AUTH NAVIGATION FIX ===" -ForegroundColor Cyan
git add -A; Assert-Exit "git add failed"
$Staged = git diff --cached --name-only; Assert-Exit "Could not inspect staged changes"
if (-not $Staged) { throw "No auth navigation changes are staged." }
git commit -m "fix: make auth redirects reactive and expose account access"; Assert-Exit "Commit failed"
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
$Exit = $LASTEXITCODE
if ($Exit -ne 0) {
    $FailedLog = gh run view $RunId --repo $Repository --log-failed 2>&1 | Out-String
    if ($FailedLog -match 'Failed to install provider|connection reset by peer|release-assets\.githubusercontent\.com') {
        Write-Host "Transient Terraform/provider download failure detected. Re-running failed jobs once..." -ForegroundColor Yellow
        gh run rerun $RunId --repo $Repository --failed; Assert-Exit "Could not rerun failed CI jobs"
        gh run watch $RunId --repo $Repository --exit-status
        $Exit = $LASTEXITCODE
    }
}
if ($Exit -ne 0) {
    $FailureLog = Join-Path $HOME "Downloads\Holy-Life-Auth-Navigation-CI-Failed.txt"
    gh run view $RunId --repo $Repository --log-failed 2>&1 | Out-File -LiteralPath $FailureLog -Encoding utf8
    throw "CI failed after Git advanced. Do not reset; fix forward. Log: $FailureLog"
}

Write-Host ""; Write-Host "=== UPDATE SUPER ADMIN LOGIN EMAIL ===" -ForegroundColor Cyan
& "$ProjectPath\setup\UPDATE_UAT_OWNER_EMAIL_WINDOWS.ps1" -ProjectPath $ProjectPath

Write-Host ""; Write-Host "=== VERIFY LIVE APP ===" -ForegroundColor Cyan
$Health = Invoke-RestMethod -Uri "$ProductionOrigin/api/health" -TimeoutSec 20
if ($Health.status -ne "ok" -or $Health.database -ne "reachable") { throw "Live health failed." }
foreach ($Path in @("/", "/login", "/register", "/forgot-password")) {
    $Response = Invoke-WebRequest -Uri "$ProductionOrigin$Path" -UseBasicParsing -TimeoutSec 20
    if ($Response.StatusCode -ne 200) { throw "$Path returned HTTP $($Response.StatusCode)." }
}

Write-Host ""; Write-Host "============================================================" -ForegroundColor Green
Write-Host "AUTH NAVIGATION + OWNER EMAIL FIX DEPLOYED" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "Commit: $Commit"
Write-Host "Run ID: $RunId"
Write-Host "Health: status=ok, database=reachable"
Write-Host "Verification sender: Holy Life <techtemlead@gmail.com>"
Write-Host "Super Admin login: shaonk640@gmail.com"
Write-Host "Public site: signed-in users now see My account"
Write-Host "Auth forms: register/login/verify/forgot/reset/invitation now navigate without manual page reload"
Write-Host "Next: use Forgot password with shaonk640@gmail.com if you need to set a fresh Super Admin password." -ForegroundColor Cyan
