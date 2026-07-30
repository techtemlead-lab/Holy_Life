# Holy Life Phase 3 — RBAC, Admin Lifecycle, Terraform, and CI/CD

## Owner policy

- Primary owner: Dr. Kawsar Ahmed
- Initial email: `admin@gmail.com` (change after first login)
- Exactly one protected primary Super Admin is seeded.
- Master Admin and every other admin are blocked from editing, suspending, archiving, or revoking the owner account.

## RBAC model

- Multiple roles per admin
- Role-specific data scopes: `OWN`, `ASSIGNED`, `DEPARTMENT`, `BRANCH`, `ALL`
- Department → module → resource → action permission matrix
- Permission-aware Admin sidebar
- Server-side route authorization
- Session invalidation after role or permission changes
- Archive-only account and custom-role lifecycle
- Audit log for creation, invitation, status, role, permission, archive, and session events

### Recommended healthcare scopes

- Doctor: assigned appointments/patients; own or assigned prescriptions; only the doctor can sign their own prescription.
- Receptionist: department appointment operations and basic patient identity; no clinical history, clinical notes, prescription content, or prescription signing.

## Admin onboarding

- Direct mode: owner creates an active admin with a strong initial password.
- Invitation mode: owner creates a 72-hour, one-time token. Only the SHA-256 hash is stored.
- When webhook delivery is configured, the invitation is delivered automatically. Otherwise the owner-only screen displays the one-time URL for secure sharing.

## Existing Namecheap VPS and Terraform

The current Quasar VPS was created outside Terraform. Phase 3 does not import or destroy it. Terraform manages the GitHub `demo` environment and non-secret deployment variables, while recording the external VPS as a protected infrastructure contract.

A future client deployment can replace the values without changing the application deployment design.

## CI/CD

A push to `main` runs:

1. Prisma client generation
2. ESLint
3. TypeScript check
4. Unit and RBAC tests
5. Next.js production build
6. Terraform formatting and validation
7. App and migrator Docker image builds
8. GHCR publish using immutable commit SHA tags
9. VPS database backup
10. Prisma migration and seed
11. App deployment
12. Health check
13. Automatic rollback on health failure

## Terminal-only setup

Run `setup/SETUP_EVERYTHING.ps1`. It installs/checks Git, GitHub CLI, Terraform, and OpenSSH; authenticates GitHub; generates the deploy key; bootstraps the VPS; creates the deploy user; installs Docker; configures an Nginx or Apache reverse proxy; configures GitHub secrets; validates Terraform; commits directly to `main`; and triggers CI/CD.

The only unavoidable interactions are GitHub authentication/2FA and the first VPS administrator authentication.
