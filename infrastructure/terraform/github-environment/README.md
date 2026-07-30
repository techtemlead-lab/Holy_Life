# Holy Life Terraform learning target

This configuration intentionally does **not** create or destroy the existing Namecheap VPS because the current server was purchased outside Terraform and no verified Namecheap VPS resource provider is used.

It manages the GitHub `demo` deployment environment and non-secret deployment variables, while recording the existing VPS as a protected `terraform_data` contract.

Secrets remain outside Terraform state and are configured by `setup/SETUP_EVERYTHING.ps1` with GitHub CLI.

Commands:

```powershell
$env:TF_VAR_github_token = gh auth token
terraform init
terraform fmt -check -recursive
terraform validate
terraform plan
terraform apply
```

Do not commit `.terraform`, `terraform.tfstate`, `*.tfstate.backup`, or real `*.tfvars` files.
