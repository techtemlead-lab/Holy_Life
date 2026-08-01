# Terraform Remote State

`setup/MIGRATE_TERRAFORM_STATE_HCP.ps1` migrates the existing local state to an HCP Terraform workspace configured for local execution. The token is accepted through a secure terminal prompt and is not written to the repository. The script creates a local safety backup, creates or reuses the workspace, generates the `cloud.auto.tf` binding, migrates state, lists managed resources, and runs a verification plan.

Generated local state, plans, credentials, and HCP binding files are ignored by Git.
