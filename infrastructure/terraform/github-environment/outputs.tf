output "github_environment" {
  value = github_repository_environment.demo.environment
}

output "deployment_target" {
  value = {
    domain = var.app_domain
    host   = var.vps_host
    user   = var.vps_user
    port   = var.vps_ssh_port
    path   = var.deploy_path
  }
}

output "important_note" {
  value = "This configuration manages the GitHub deployment environment and records the existing VPS contract. It does not create or destroy the Namecheap VPS."
}
