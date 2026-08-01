# Holy Life Disaster Recovery Runbook

## Recovery objective

The recovery package rebuilds a clean Ubuntu 24.04 VPS, restores the latest encrypted off-site database snapshot, restores the saved production environment and immutable image references, starts the exact saved release, and verifies `/api/health`.

## Prerequisites

- off-site object storage remains reachable;
- the restic repository password and S3-compatible credentials are stored in an encrypted vault;
- GitHub package access remains available;
- a new VPS and its initial administrator login are available;
- the DNS provider account is available for final A-record cutover.

## Terminal recovery

Run `setup/RECOVER_NEW_VPS_WINDOWS.ps1`. The script generates a new deployment key, bootstraps Docker and the reverse proxy, downloads the encrypted recovery data, restores the database, starts the immutable app image, reinstalls operations timers, and checks public health.

## DNS cutover

The script reports when the production A record does not yet point to the new VPS. DNS cannot be changed without provider-specific API access. Change only the intended host record; do not replace unrelated mail or subdomain records.

## Required recurring evidence

- daily backup success marker;
- weekly restore-test success marker;
- security scan artifacts retained in GitHub Actions;
- latest diagnostics report;
- current and previous immutable image references.

## Recovery test cadence

Perform a full new-VPS rehearsal at least quarterly and before major client handover. The automated weekly restore test verifies data integrity but does not replace a full infrastructure rehearsal.
