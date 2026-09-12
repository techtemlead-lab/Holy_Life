# Client Production Delivery

Holy Life client production deployment is intentionally separate from the normal demo deployment.

## Deployment contract

`setup/CONFIGURE_CLIENT_PRODUCTION.ps1` is the terminal-only client installer. It:

1. bootstraps the client's Ubuntu VPS;
2. creates deployment keys and a generated production environment;
3. configures the `client-production` GitHub environment;
4. attempts to configure a required reviewer;
5. installs encrypted off-site backup, restore testing, monitoring, logging, and VPS hardening;
6. triggers the manual production deployment workflow with an exact commit SHA;
7. verifies public health.

The production workflow requires both an exact 40-character tested commit SHA and the literal confirmation `DEPLOY_PRODUCTION`. GitHub environment approval is applied when the repository plan supports it.

## Exact-SHA release gate

Before a client-production release can deploy, the workflow now verifies that the requested SHA already has successful Holy Life CI checks for:

- `quality`;
- `terraform-check`;
- `publish-app`;
- `publish-migrator`;
- `security-image`;
- `deploy-demo`.

An application image merely existing in GHCR is not enough to authorize production deployment.

The production workflow also uses the same pinned Trivy `0.69.3` security scanner as the main CI pipeline.

## Remote production preflight

Before the pre-deployment backup and deploy step, `deploy/production-preflight.sh` verifies without printing secrets:

- the production environment and operations files exist with mode `600`;
- `APP_URL` is a bare HTTPS origin;
- required database/authentication/owner/operations values are present and are not placeholder values;
- verified-contact enforcement and trusted-proxy mode remain enabled;
- the application image is pinned to the requested release SHA;
- the migrator uses its content-addressed immutable tag;
- Docker Compose resolves successfully with the intended immutable images;
- encrypted backup/restore/repository checks are configured for client production;
- required operations/background timers are enabled;
- root-disk usage remains below the emergency deployment threshold.

Missing acceptance evidence or disabled external providers is reported as a warning rather than being falsely treated as complete. Final business launch remains controlled by `/admin/launch-readiness`.

## Backup and deploy

Immediately before deployment, the workflow starts the off-site backup service. The deployment script then:

1. preserves current/previous release state;
2. creates a database backup when Prisma inputs changed;
3. pulls only the immutable release images it needs;
4. applies forward-compatible migrations and the idempotent seed when required;
5. starts the exact application image;
6. checks local health;
7. runs the production smoke suite;
8. automatically rolls the application back if the smoke gate fails.

Database migrations are not automatically reversed. Releases must remain compatible with the retained previous application image.

## Release evidence artifact

After a successful production deployment, `deploy/release-evidence.sh` captures a non-secret evidence report containing:

- release SHA and immutable image references;
- deployment timestamp;
- application origin;
- production smoke result;
- Docker service state;
- required systemd timer state;
- backup/restore/repository marker timestamps;
- host disk/memory summary;
- checksums of critical deployment scripts.

GitHub Actions uploads this report for 90 days as:

`holy-life-production-evidence-<release-sha>`

The report intentionally excludes environment values, backup credentials, database contents, authentication secrets, provider credentials, and SSH keys.

## Launch approval is separate

A successful workflow means the requested release was deployed safely. It does **not** mean the business is ready for public launch.

Final launch approval still requires `/admin/launch-readiness` to show `READY FOR LAUNCH` and the Primary Super Admin to complete the required manual acceptance gates.

See `docs/V11_62_PRODUCTION_HANDOVER.md`, `docs/PHASE_14_PRODUCTION_READINESS.md`, and `docs/DISASTER_RECOVERY.md` before client handover.

## Final UAT baseline evidence

V11.63 adds `deploy/final-uat-evidence.sh` as the last automated acceptance layer after a successful client-production deployment.

The script is intentionally **read-only** with respect to application and database state. It:

- proves that `releases/current.env` still points to the exact requested 40-character release SHA;
- reruns the production smoke suite;
- verifies `/shop`, `/courses`, `/blog`, and `/our-expertise`;
- verifies that anonymous access to `/admin/launch-readiness` is still protected;
- verifies that the audit CSV export rejects anonymous access;
- checks that required operations timers remain enabled;
- requires backup, isolated restore-test, and repository-integrity evidence markers to exist;
- records only provider **mode/environment names**, never provider credentials;
- states explicitly that automated UAT evidence does not record the final launch decision.

GitHub Actions stores this report for 90 days as:

`holy-life-final-uat-evidence-<release-sha>`

The final GO/HOLD decision remains a Primary Super Admin/client action. Before public launch, `/admin/launch-readiness` must show `READY FOR LAUNCH`, all required provider/business acceptance must be reviewed, and the client acceptance record in `docs/V11_63_FINAL_UAT_LAUNCH_CLOSURE.md` must be completed.
