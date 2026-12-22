import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("Dockerfile caps CPU/thread/RAM usage and caches Prisma + Next.js build layers", () => {
  const dockerfile = readFileSync("Dockerfile", "utf8");
  assert.match(dockerfile, /RUN npm ci --no-audit --no-fund/);
  assert.match(dockerfile, /ARG BUILD_CPUS=2/);
  assert.match(dockerfile, /ARG BUILD_MAX_OLD_SPACE_MB=2048/);
  assert.match(dockerfile, /ENV NEXT_BUILD_CPUS=\$\{BUILD_CPUS\}/);
  assert.match(dockerfile, /ENV RAYON_NUM_THREADS=\$\{BUILD_CPUS\}/);
  assert.match(dockerfile, /ENV TOKIO_WORKER_THREADS=\$\{BUILD_CPUS\}/);
  assert.match(dockerfile, /ENV UV_THREADPOOL_SIZE=\$\{BUILD_CPUS\}/);
  assert.match(dockerfile, /ENV NODE_OPTIONS="--max-old-space-size=\$\{BUILD_MAX_OLD_SPACE_MB\}"/);
  assert.match(dockerfile, /RUN npm run db:generate[\s\S]*COPY \. \.[\s\S]*--mount=type=cache,target=\/app\/\.next\/cache npm run build/);
});

test(".dockerignore excludes non-runtime folders and host-generated Prisma output", () => {
  const dockerignore = readFileSync(".dockerignore", "utf8");
  for (const entry of ["tests", "src/generated", ".github", "infrastructure", "scripts", "security-reports"]) {
    assert.match(dockerignore, new RegExp(`^${entry.replace("/", "\\/")}$`, "m"));
  }
});

test("next.config.ts and compose.yaml wire configurable low-CPU build settings", () => {
  const nextConfig = readFileSync("next.config.ts", "utf8");
  assert.match(nextConfig, /process\.env\.NEXT_BUILD_CPUS/);
  assert.match(nextConfig, /cpus:\s*configuredBuildCpus/);
  assert.match(nextConfig, /workerThreads:\s*false/);

  const compose = readFileSync("compose.yaml", "utf8");
  assert.match(compose, /BUILD_CPUS:\s*\$\{DOCKER_BUILD_CPUS:-2\}/);
  assert.match(compose, /BUILD_MAX_OLD_SPACE_MB:\s*\$\{DOCKER_BUILD_MEMORY_MB:-2048\}/);

  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { scripts?: Record<string, string> };
  assert.match(pkg.scripts?.["docker:build:low-cpu"] ?? "", /BUILD_CPUS=1/);
});
