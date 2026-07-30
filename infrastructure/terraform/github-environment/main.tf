provider "github" {
  token = var.github_token
  owner = var.github_owner
}

resource "github_repository_environment" "demo" {
  repository  = var.repository
  environment = var.environment_name

  prevent_self_review = false
}

locals {
  environment_variables = {
    VPS_HOST      = var.vps_host
    VPS_USER      = var.vps_user
    VPS_SSH_PORT  = tostring(var.vps_ssh_port)
    APP_DOMAIN    = var.app_domain
    DEPLOY_PATH   = var.deploy_path
    APP_BIND_PORT = "3100"
    TIMEZONE      = "Asia/Dhaka"
  }
}

resource "github_actions_environment_variable" "deployment" {
  for_each = local.environment_variables

  repository    = var.repository
  environment   = github_repository_environment.demo.environment
  variable_name = each.key
  value         = each.value
}

resource "terraform_data" "existing_namecheap_vps_contract" {
  input = {
    provider         = "Namecheap"
    plan             = "Quasar"
    operating_system = "Ubuntu 24.04 LTS"
    cpu_cores        = 4
    memory_gb        = 6
    storage_gb       = 120
    host             = var.vps_host
    managed_by       = "External provider dashboard; not destroyed by Terraform"
  }

  lifecycle {
    prevent_destroy = true
  }
}
