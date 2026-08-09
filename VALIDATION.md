# Validation Report

## Passed in the delivery environment

- TypeScript/TSX syntax transpilation: PASS — 58 files, 0 syntax errors
- `package.json` and `tsconfig.json` JSON parsing: PASS
- Docker Compose YAML structural parsing: PASS
- CSS brace/structure check: PASS
- Ubuntu shell-script syntax (`bash -n`): PASS
- Authentication runtime primitive check: PASS
  - scrypt hash and verify
  - wrong-password rejection
  - opaque-token hash
  - HMAC sensitive-value hash
  - unbiased six-digit code shape
  - email/phone normalization
  - Bangladesh phone validation
  - password policy
- Migration chain included: Phase 0+1 foundation followed by Phase 2 auth/security
- Seed logic is idempotent through Prisma upserts and does not overwrite existing passwords

## Not executable in the delivery environment

- Full `npm install`
- Prisma Client generation
- Prisma migration against a live PostgreSQL container
- ESLint
- TypeScript semantic typecheck
- Node test command through the project-local `tsx` package
- Next.js production build
- Docker image build and health check
- Windows PowerShell execution

The environment could not reach the npm registry and does not provide Docker. The source does not claim those checks passed. `RUN_UBUNTU.sh` and `RUN_WINDOWS.ps1` perform the actual image build, migration, seed, application start, and health check on a machine with Docker and internet access.

## Phase 4 and production hardening validation

- CMS schema/migration/seed static verification
- CMS slug/content/default-page unit tests
- same-origin and RBAC checks on CMS write routes
- shell syntax validation for deploy/operations scripts
- Docker Compose and GitHub Actions YAML parsing
- high-confidence repository secret scan
- production dependency critical audit in CI
- pinned Trivy critical vulnerability gate and CycloneDX SBOM
- encrypted backup followed by isolated restore verification
- post-deployment public health verification


## Phase 5 doctor and appointment validation

- Prisma schema and SQL migration contract checked for departments, doctors, schedules, overrides, patients, appointments, indexes, and foreign keys.
- TypeScript/TSX syntax parse: PASS.
- Internal `@/` source import existence check: PASS.
- Pure appointment scheduling/time/status/data-scope tests: PASS — 14 tests.
- RBAC permission and route coverage static checks: PASS.
- Public/admin write routes include same-origin, authentication, permission, validation, and audit controls.
- Full Prisma generation, ESLint, semantic TypeScript checking, project tests, Next.js image build, Trivy gate, migration, seed, and live deployment run in GitHub Actions after patch application.
- Local full npm validation was not claimed because the artifact environment could not reliably reach the npm registry.


## Phase 6 E-commerce

Phase 6 adds transactional catalog, cart, checkout, stock ledger, order, refund, review and commerce reporting workflows. See `docs/PHASE_6_ECOMMERCE.md`.


## Phase 7 validation
Run `npm run test:learning`. Historical phase-specific validator scripts were removed after the completed milestones; GitHub Actions is the authoritative full-project validation gate.

## Phase 8 validation

The Phase 8 replacement package validates:

- exact Phase 7 commit and normalized baseline hashes;
- Prisma models, enums, migration, and seed integration;
- required authenticated dashboard pages and write routes;
- same-origin protection on every new POST route;
- user ownership filters for addresses, notifications, profile, and saved items;
- notification integration for appointments, orders, enrollments, and certificates;
- TypeScript/TSX syntax and internal import resolution;
- dashboard pure-function tests;
- whitespace and committed-secret checks;
- complete GitHub Actions quality, Docker, Trivy, migration, deployment, and live-route checks.


## Phase 9 validation target

Phase 9 adds local/manual finance only. CI must verify Prisma generation,
migration compatibility, lint, full TypeScript type checking, finance tests,
the complete repository test suite, application/migrator images, Trivy gates,
deployment, and protected live finance/reporting routes.

- Finance ledger mutations use serializable database transactions with retry for serialization conflicts.
- Pre-Phase 9 direct appointment/order payment-status mutation APIs are disabled in favor of the unified ledger.
- Existing commerce manual checkout references are migrated into pending verification transactions.
- Historical partial payment amounts are not fabricated; those accounts require explicit reconciliation.

## Phase 10 validation target

Phase 10 adds provider-neutral external messaging through a PostgreSQL outbox and signed webhook boundary.

CI must verify:

- Prisma generation and Phase 10 migration compatibility;
- strict TypeScript type checking and lint;
- messaging signature, template, validation, and existing repository tests;
- RBAC route coverage for campaigns, templates, deliveries, and retries;
- same-origin checks on user/admin form writes;
- bearer protection on the internal dispatcher;
- timestamped HMAC validation on provider callbacks;
- marketing opt-in and verified-contact rules in the queue service;
- provider-neutral implementation with no vendor SDK dependency;
- application/migrator image builds and Trivy critical-vulnerability gates;
- deployment and protected live communications routes.

## Phase 11 delivery validation

Phase 11 adds the SSLCOMMERZ gateway attempt state machine, server-side session creation, IPN hash verification, independent Order Validation API checks, finance-ledger idempotency, risk/mismatch review, reconciliation, checkout preflight, RBAC, and sandbox/live activation tooling.

Delivery-environment validation is enforced by the current GitHub Actions pipeline. Historical phase-specific validator scripts were removed after milestone completion; GitHub Actions remains the authoritative gate for Prisma Client generation, ESLint, TypeScript, tests, image builds, Trivy, migrations and deployment.

Security invariants include:

- provider mode disabled by default;
- no committed Store ID/Store Password;
- browser fail/cancel callbacks do not mutate trusted payment state;
- signed IPN is still independently validated through the provider API before credit;
- amount/currency/reference/risk mismatches never auto-credit the ledger;
- unique gateway-attempt-to-finance-transaction relation prevents double credit;
- reconciliation endpoint uses timing-safe bearer-secret verification;
- admin revalidation is same-origin, authenticated and permission-gated;
- commerce gateway availability/contact/amount checks happen before order writes;
- Phase 9 finance remains the source of truth.

Phase 11 local delivery checks completed before packaging:

- source snapshot SHA-256 matched the uploaded Phase 10 checksum;
- semantic TypeScript/TSX transpilation: 354 files, 0 syntax errors;
- pure payment-gateway tests: 6 passed, 0 failed;
- high-confidence repository secret scan: PASS;
- Phase 11-touched Bash scripts: `bash -n` PASS;
- `package.json` / `tsconfig.json` parsing: PASS;
- normalized baseline diff whitespace check: PASS.

Full Prisma generation, semantic project typecheck, ESLint, complete test suite, Docker image builds, Trivy scans, migration execution and live deployment remain mandatory GitHub Actions/deployment gates because the delivery sandbox does not contain the project `node_modules` tree.

## Phase 12 delivery validation

Phase 12 adds clinical profiles, encounter records, append-only vitals, versioned prescriptions, authenticated sign-and-lock, immutable signed prescription history, patient-owned dashboard views, print/PDF-ready layouts, and sensitive-data auditing.

Mandatory CI/deployment gates remain Prisma generation, ESLint, semantic TypeScript, the complete test suite, application/migrator image builds, Trivy critical-vulnerability enforcement, migration deployment, and live route checks.

Security invariants include:

- clinical admin reads require the existing clinical-record/prescription permissions;
- mutation routes require same-origin, authenticated session, exact permission and data-scope checks;
- patient dashboard clinical queries are owner-bound through the linked `PatientProfile.userId`;
- signed and voided prescription versions are immutable in the application service;
- corrections create a new revision instead of rewriting signed content;
- only the linked appointment doctor or Primary Super Admin may sign/void a prescription;
- audit metadata never stores diagnosis, medicines, or other clinical text;
- patient views expose only signed prescriptions;
- vitals are append-only through Phase 12 application routes;
- browser print/PDF output does not claim a cryptographic signature;
- over-limit clinical text is rejected instead of silently truncated;
- unexpected infrastructure/database errors are not reflected back to the browser as raw error messages.

Phase 12 local delivery checks before packaging:

- uploaded Phase 11 source SHA-256 matched the supplied checksum;
- changed/new TypeScript/TSX syntax scan: no syntax-class diagnostics;
- clinical pure-function tests: 6 passed, 0 failed;
- high-confidence repository secret scan: PASS;
- invalid UI icon scan: PASS;
- replacement/new import-path scan: PASS except generated Prisma client, which is created by CI;
- normalized whitespace/diff checks: PASS.


## Phase 13 delivery validation

Phase 13 adds cross-module analytics, filtered audit export, operational-run telemetry, and backup/restore assurance on top of the existing Phase 4 encrypted restic stack.

Security and recovery invariants:

- analytics revenue is derived from VERIFIED Phase 9 ledger payments minus VERIFIED refunds, not mutable order/payment-status flags;
- analytics/audit/backup pages and exports use exact RBAC permissions and require an `ALL` data-scope grant (or Primary Super Admin) for global evidence;
- every report export records an `EXPORT` audit event;
- audit exports intentionally omit the `metadata` JSON field;
- operational telemetry uses a dedicated `OPERATIONS_REPORT_SECRET`, constant-time bearer comparison, bounded text/JSON, and a unique idempotent run key;
- operations telemetry stores status evidence only, never database contents, restic passwords, cloud credentials, or application secrets;
- off-site dumps use PostgreSQL custom format and `pg_restore --list` archive checks;
- backup manifests record dump SHA-256 and byte size; restore verification checks the manifest SHA before restoring;
- weekly restore tests use an isolated temporary database and verify critical application tables;
- weekly `restic check --read-data-subset` adds rotating repository data verification;
- destructive restore remains terminal-only behind `CONFIRM_RESTORE=YES_RESTORE_HOLY_LIFE`;
- Phase 13 deployment performs an initial repository check so the new monitor marker is established immediately;
- Git history is never automatically reset after a Phase 13 commit/push; post-commit failures use fix-forward.

Local artifact validation before packaging covers payload/baseline hashes, secret scanning, TypeScript/TSX syntax transpilation, pure analytics/operations tests, Python compilation, Phase 13-touched shell syntax, JSON parsing, import-path checks, and whitespace/diff checks. Full Prisma generation, ESLint, semantic TypeScript, complete repository tests, Next.js/Docker builds, Trivy enforcement, migration and live deployment remain authoritative GitHub Actions/deployment gates.

## Phase 14 delivery validation

Phase 14 adds a fail-closed launch-readiness dashboard, owner acceptance evidence, public SEO metadata, custom 404/global error UX, security/cache headers, migration destructive-safety scanning, production deployment smoke checks, rollback-state hardening, and Holy-Life-only release image retention.

Security and launch invariants:

- deployment success does not set launch acceptance or create completion tags;
- launch readiness is blocked whenever any automated blocker exists or any required manual acceptance gate is pending;
- only Primary Super Admin may write launch acceptance state, and the route is same-origin protected;
- acceptance audit metadata records only gate/status/note presence, not confidential evidence text;
- payment readiness requires configured SSLCOMMERZ live mode; sandbox or disabled mode remains blocked;
- local-only backup mode remains supported operationally but does not satisfy production off-site backup, restore-test, or repository-integrity evidence;
- starter branding/legal placeholders block launch readiness;
- private/authenticated routes are no-store and production responses carry CSP/HSTS/frame/content-type/referrer hardening;
- robots/sitemap/manifest are public metadata only and do not expose private routes;
- destructive Prisma migration tokens fail CI unless the explicit reviewed marker `HOLY_LIFE_ALLOW_DESTRUCTIVE_MIGRATION` is present with a rollout plan;
- deployment smoke failure triggers application rollback before the release is accepted;
- manual rollback requires `CONFIRM_ROLLBACK=YES_ROLLBACK_HOLY_LIFE`, updates current/previous release state, and never claims to reverse database migrations;
- image cleanup is restricted to Holy Life app/migrator repositories and preserves current plus previous rollback releases; no global Docker/volume prune is used;
- Git history is never automatically reset after a Phase 14 commit/push; CI/deploy failures are fix-forward.

Local artifact validation before packaging covers uploaded baseline SHA matching, replacement/payload hashes, destructive-migration scanning, committed-secret scanning, shell/Python/JSON syntax, changed-file import checks, launch pure tests where dependencies permit, unsafe TypeScript bypass checks, raw internal-error exposure checks, whitespace/diff checks, and clean-baseline apply simulation. Full Prisma generation, ESLint, semantic TypeScript, the complete test suite, Next/Docker builds, Trivy enforcement, live migration/deployment and production smoke execution remain authoritative GitHub Actions/deployment gates.

Phase 14 pre-package checks completed in the delivery environment:

- uploaded Phase 13 source SHA-256 matched `6127ea0cf4d60ffae77bbec8fbf2dde18696cd24223d92b28cd7500fff9cfc11`;
- migration destructive-safety scan: 13 migration files, PASS;
- high-confidence committed-secret scan: PASS;
- changed/new TypeScript/TSX local import resolution: PASS (generated Prisma client excluded by design);
- changed/new TypeScript syntax-class scan: PASS;
- launch readiness pure-logic assertions: PASS;
- touched deployment shell scripts: `bash -n` PASS;
- migration scanner Python compilation: PASS;
- unsafe TypeScript bypass scan: PASS;
- launch API raw internal-error exposure check: PASS;
- package/tsconfig JSON parsing: PASS;
- normalized Git whitespace/diff check: PASS.
