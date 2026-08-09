# Phase 14 — Final Production Readiness & Launch

## Purpose

Phase 14 turns the deployed Holy Life platform into a measurable launch process. It does **not** silently mark earlier acceptance work as complete.

Current baseline entering Phase 14:

- Phase 11 payment gateway code: deployed; SSLCOMMERZ sandbox acceptance pending.
- Phase 12 clinical/prescription code: deployed; browser acceptance pending.
- Phase 13 analytics/audit/backup code: deployed; browser acceptance pending.
- Phase 13 operations mode: local-only.
- Phase 13 disk-pressure incident: resolved; production monitor recovered.

## Launch readiness page

Route:

`/admin/launch-readiness`

The page is fail-closed. It combines:

### Automated configuration checks

- APP_URL must use HTTPS.
- verified-contact enforcement must remain enabled.
- production auth verification/reset delivery must use a configured webhook.
- SSLCOMMERZ must be configured and in live mode before final launch.
- external messaging is surfaced as a warning when disabled.
- operations reporting must be configured.

### Public-content checks

- starter support email/phone values block launch.
- published Privacy and Terms pages must exist.
- the starter legal-review placeholder must be removed before launch.

The application cannot determine whether legal language is legally sufficient. The Primary Super Admin must record the legal-review acceptance only after the responsible legal/client owner has approved the production text.

### Disaster-recovery checks

Final launch requires recent telemetry for:

- encrypted off-site backup;
- isolated restore verification;
- backup repository integrity.

Local-only mode remains supported for development/staging, but is intentionally treated as a production launch blocker.

### Manual acceptance gates

Only the Primary Super Admin can change manual launch acceptance:

1. Phase 11 payment sandbox acceptance.
2. Phase 12 clinical browser acceptance.
3. Phase 13 analytics/audit/backup browser acceptance.
4. Public website content acceptance.
5. Privacy/terms legal review.
6. Rollback readiness review.
7. Primary owner launch sign-off.

Every change writes an audit event. Notes are stored with the launch acceptance setting, but the audit metadata records only the gate/status and whether a note was supplied.

## Production smoke gate

`deploy/smoke-test.sh` now runs after the application health check and before a release is accepted.

The gate verifies:

- `/api/health` returns `status=ok` and `database=reachable`;
- homepage is reachable;
- CSP, HSTS, anti-sniffing, frame protection, and referrer policy headers exist;
- `X-Powered-By` remains disabled;
- `/robots.txt` advertises the production sitemap and disallows admin crawling;
- `/sitemap.xml` is valid enough to contain a sitemap URL set;
- `/manifest.webmanifest` contains Holy Life metadata;
- unknown routes return HTTP 404;
- login is no-store;
- unauthenticated `/admin` redirects to login.

A failed smoke gate triggers the existing application rollback path.

## Security headers

Phase 14 adds a deployment-compatible CSP and HSTS policy through `next.config.ts`.

The policy keeps inline script/style compatibility required by the current Next.js application while denying:

- arbitrary default origins;
- object embedding;
- framing;
- non-self form submission.

Remote CMS/product/doctor images remain possible through HTTPS image sources.

A future strict nonce-based CSP can be introduced when the application is ready to accept the dynamic-rendering implications.

## SEO / public metadata

Phase 14 adds:

- metadata base;
- brand icon metadata;
- Open Graph/Twitter summary metadata;
- `robots.ts`;
- `sitemap.ts`;
- `manifest.ts`;
- dedicated 404 UX.

Private dashboards, admin pages, auth pages, checkout/payment pages, preview routes, and APIs are excluded from crawler access.

## Migration safety gate

`scripts/migration-safety-scan.py` rejects unreviewed migration SQL containing high-risk destructive operations such as:

- DROP TABLE;
- DROP COLUMN;
- DROP TYPE;
- TRUNCATE;
- DELETE FROM;
- ALTER COLUMN ... TYPE.

An intentionally destructive migration requires the explicit marker:

`HOLY_LIFE_ALLOW_DESTRUCTIVE_MIGRATION`

The marker is not approval by itself. A reviewed rollout/rollback/data-backup plan is still required.

## Docker release-image retention

The Phase 13 disk incident showed that tagged immutable images were accumulating even though dangling images were pruned.

Phase 14 replaces global dangling-image cleanup with Holy-Life-scoped release retention:

- keep current application image;
- keep previous application rollback image;
- keep current migrator image;
- keep previous migrator image;
- remove older tags only from the Holy Life app/migrator repositories;
- never prune volumes, backups, logs, build cache, or other project images.

Cleanup is skipped when release state does not match the running application.

## Rollback hardening

Manual rollback now requires:

`CONFIRM_ROLLBACK=YES_ROLLBACK_HOLY_LIFE`

Automatic rollback from a failed deploy uses an internal deployment-failure confirmation value.

After a successful rollback, `current.env` and `previous.env` are swapped so release state matches the running application.

Database migrations are **not** reversed automatically. Production migrations must remain forward-compatible with the retained previous application release.

## GitHub Actions maintenance

Phase 14:

- upgrades `actions/cache` to the Node 24 `v5` runtime;
- upgrades `actions/upload-artifact` to the Node 24 `v6` runtime;
- keeps the known-safe immutable Trivy `0.69.3` release consistently;
- normalizes Trivy cache ownership before the cache post-step;
- runs destructive migration scanning in normal and scheduled security workflows.

## Launch decision

Phase 14 code/deployment completion and business launch approval are separate states.

Do **not** create final completion/launch tags solely because Phase 14 CI is green.

Launch approval requires the `/admin/launch-readiness` page to show:

`READY FOR LAUNCH`

and the Primary Super Admin must understand the remaining operational warnings, if any.
