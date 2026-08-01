# Holy Life Local-Only Operations Mode

This mode is for an owner who does not want to configure R2/S3, Telegram, SMTP,
or HCP Terraform.

## Enabled

- Existing `holyops` SSH key access
- Fail2ban
- UFW and SSH rate limiting
- Unattended security updates
- auditd
- Persistent journald retention
- Application/database/resource/TLS monitoring every five minutes
- Daily local diagnostics
- Existing CI vulnerability scanning and SBOM generation

## Explicitly skipped

- Off-site database backup
- Automated off-site restore test
- Telegram and SMTP alerts
- HCP Terraform remote state
- Automatic root/password SSH lock

Monitoring failures are written to the systemd journal. Local-only mode does not
protect backups from total VPS loss.
