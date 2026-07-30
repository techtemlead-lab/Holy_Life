param(
    [string] $Repository = "techtemlead-lab/Holy_Life",
    [string] $EnvironmentName = "demo",
    [string] $VpsHost = "198.54.121.88",
    [string] $VpsUser = "holydeploy",
    [int] $VpsPort = 22,
    [string] $Domain = "holylife.techteamlead.com"
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$TerraformDirectory = Join-Path $ProjectRoot "infrastructure\terraform\github-environment"

if (-not (Get-Command terraform.exe -ErrorAction SilentlyContinue)) {
    & (Join-Path $PSScriptRoot "01_INSTALL_REQUIRED_TOOLS.ps1")
}
if (-not (Get-Command gh.exe -ErrorAction SilentlyContinue)) {
    throw "GitHub CLI is not installed."
}

gh auth status *> $null
if ($LASTEXITCODE -ne 0) {
    gh auth login --hostname github.com --web --git-protocol https
}

$token = gh auth token
if ([string]::IsNullOrWhiteSpace($token)) {
    throw "GitHub token could not be read from GitHub CLI."
}

$parts = $Repository.Split("/", 2)
if ($parts.Count -ne 2) {
    throw "Repository must use owner/name format."
}

$env:TF_VAR_github_token = $token
Push-Location $TerraformDirectory
try {
    terraform init
    terraform fmt -recursive
    terraform validate
    terraform plan `
        -var "github_owner=$($parts[0])" `
        -var "repository=$($parts[1])" `
        -var "environment_name=$EnvironmentName" `
        -var "vps_host=$VpsHost" `
        -var "vps_user=$VpsUser" `
        -var "vps_ssh_port=$VpsPort" `
        -var "app_domain=$Domain" `
        -out "holy-life-demo.tfplan"

    $apply = Read-Host "Terraform plan is ready. Type APPLY to create/update the GitHub environment"
    if ($apply -ceq "APPLY") {
        terraform apply "holy-life-demo.tfplan"
    }
    else {
        Write-Host "Terraform apply skipped. The plan file remains local and is gitignored." -ForegroundColor Yellow
    }
}
finally {
    Pop-Location
    Remove-Item Env:\TF_VAR_github_token -ErrorAction SilentlyContinue
}
