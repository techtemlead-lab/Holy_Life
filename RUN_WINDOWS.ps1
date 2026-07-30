$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw "Docker Desktop is required."
}
docker compose version | Out-Null
& "$PSScriptRoot\scripts\Ensure-Env.ps1"

Write-Host "Building and starting Holy Life Phase 0+1+2..."
docker compose up --build -d --remove-orphans

$containerId = (docker compose ps -q app).Trim()
if (-not $containerId) {
    docker compose logs --tail=200
    throw "App container was not created."
}

for ($attempt = 0; $attempt -lt 120; $attempt++) {
    $status = (docker inspect --format='{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' $containerId 2>$null).Trim()
    if ($status -eq "healthy") {
        $values = @{}
        Get-Content ".env" | ForEach-Object {
            if ($_ -match "^([^#=]+)=(.*)$") { $values[$matches[1]] = $matches[2] }
        }
        Write-Host ""
        Write-Host "Holy Life is ready: http://localhost:3000"
        Write-Host "Health check:       http://localhost:3000/api/health"
        Write-Host ""
        Write-Host "Development Super Admin"
        Write-Host "  Email:    $($values['INITIAL_SUPER_ADMIN_EMAIL'])"
        Write-Host "  Password: $($values['INITIAL_SUPER_ADMIN_PASSWORD'])"
        Write-Host ""
        Write-Host "Development Member"
        Write-Host "  Email:    $($values['INITIAL_MEMBER_EMAIL'])"
        Write-Host "  Password: $($values['INITIAL_MEMBER_PASSWORD'])"
        Write-Host ""
        Write-Host "Keep .env private and replace these credentials before production."
        Write-Host "Verification/reset codes: docker compose logs -f app"
        Write-Host "Stop later with: .\STOP_WINDOWS.ps1"
        exit 0
    }
    if ($status -in @("unhealthy", "exited")) { break }
    Start-Sleep -Seconds 2
}

docker compose logs --tail=300
throw "Holy Life did not become healthy."
