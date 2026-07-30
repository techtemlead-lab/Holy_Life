variable "github_token" {
  description = "GitHub token with repository environment administration permission. Pass with TF_VAR_github_token; never commit it."
  type        = string
  sensitive   = true
}

variable "github_owner" {
  type    = string
  default = "techtemlead-lab"
}

variable "repository" {
  type    = string
  default = "Holy_Life"
}

variable "environment_name" {
  type    = string
  default = "demo"
}

variable "vps_host" {
  type    = string
  default = "198.54.121.88"
}

variable "vps_user" {
  type    = string
  default = "holydeploy"
}

variable "vps_ssh_port" {
  type    = number
  default = 22

  validation {
    condition     = var.vps_ssh_port >= 1 && var.vps_ssh_port <= 65535
    error_message = "SSH port must be between 1 and 65535."
  }
}

variable "app_domain" {
  type    = string
  default = "holylife.techteamlead.com"
}

variable "deploy_path" {
  type    = string
  default = "/opt/holy-life"
}
