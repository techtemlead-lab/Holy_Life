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
