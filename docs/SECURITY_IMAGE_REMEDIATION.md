# Phase 4 container security remediation

This patch keeps the deployment gate strict. It does not suppress or whitelist critical CVEs.

Changes:

- Moves the build and runtime base to `node:22.23.2-trixie-slim`.
- Installs current Debian security updates during the `os-security` stage.
- Forces Buildx to resolve the current pinned base and rebuild the OS-security stage.
- Removes npm, npx, Corepack, Yarn, and pnpm from runtime images where they are not required.
- Uses direct Prisma/tsx executables in the migrator after npm is removed.
- Uses known-safe Trivy `0.69.3`.
- Scans both app and migrator images and prints each critical report in the Actions log.
- Uploads JSON vulnerability evidence and CycloneDX SBOM even when the gate fails.

The CI gate continues to fail when a fixable CRITICAL vulnerability remains.
