# Deployment performance policy

The workflow separates build time from remote deployment time.

Expected warm-cache targets:

- Quality checks: about 45–90 seconds
- Application image build/publish: about 45–120 seconds
- Migrator publish: skipped when Prisma/seed inputs are unchanged
- Remote app-only deployment: about 30–120 seconds
- Total main-push pipeline: usually about 3–5 minutes

Cold deployments can take longer because the VPS must download and extract every base and dependency layer for PostgreSQL, the Next.js application, and the migration image.

Optimizations applied:

1. The production Next.js build runs once, inside the application Docker build.
2. Application and migrator publishing run in parallel.
3. Docker actions use Node 24 compatible major versions.
4. The migrator uses a content-addressed tag and is not rebuilt for normal UI/application changes.
5. The VPS does not pull PostgreSQL on every release.
6. App and migrator pulls are quiet and parallel.
7. Database backup and Prisma migration are skipped when migration inputs are unchanged.
8. Seed runs only on the first successful deployment.
9. Health checks and pre-deploy backup compression are tuned for faster safe releases.
10. Deployment output reports exact pull, migration/runtime, and total remote timing.

A strict 1–2 minute end-to-end pipeline cannot be guaranteed over a slow registry-to-VPS network. The supported target is 1–2 minutes for the remote app-only deployment and 3–5 minutes for the complete CI/build/deploy pipeline after caches are warm.
