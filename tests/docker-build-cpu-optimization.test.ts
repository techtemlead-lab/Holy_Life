import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("Dockerfile caps CPU/thread/RAM usage and caches Prisma + Next.js build layers", () => {
  const dockerfile = readFileSync("Dockerfile", "utf8");
  assert.match(dockerfile, /RUN npm ci --no-audit --no-fund/);
  assert.match(dockerfile, /ARG BUILD_CPUS=2/);
  assert.match(dockerfile, /ARG BUILD_MAX_OLD_SPACE_MB=2048/);
  assert.match(dockerfile, /ARG SKIP_TYPECHECK=false/);
  assert.match(dockerfile, /ENV NEXT_BUILD_CPUS=\$\{BUILD_CPUS\}/);
  assert.match(dockerfile, /ENV NEXT_SKIP_TYPECHECK=\$\{SKIP_TYPECHECK\}/);
  assert.match(dockerfile, /ENV RAYON_NUM_THREADS=\$\{BUILD_CPUS\}/);
  assert.match(dockerfile, /ENV TOKIO_WORKER_THREADS=\$\{BUILD_CPUS\}/);
  assert.match(dockerfile, /ENV SWC_MINIFY_THREADS=\$\{BUILD_CPUS\}/);
  assert.match(dockerfile, /ENV GOMAXPROCS=\$\{BUILD_CPUS\}/);
  assert.match(dockerfile, /ENV UV_THREADPOOL_SIZE=\$\{BUILD_CPUS\}/);
  assert.match(dockerfile, /ENV NODE_OPTIONS="--max-old-space-size=\$\{BUILD_MAX_OLD_SPACE_MB\}"/);
  assert.match(dockerfile, /RUN npm run db:generate[\s\S]*COPY \. \.[\s\S]*--mount=type=cache,target=\/app\/\.next\/cache npm run build/);
});

test(".dockerignore excludes non-runtime folders and host-generated Prisma output", () => {
  const dockerignore = readFileSync(".dockerignore", "utf8");
  for (const entry of ["tests", "setup", "src/generated", ".github", "infrastructure", "scripts", "security-reports"]) {
    assert.match(dockerignore, new RegExp(`^${entry.replace("/", "\\/")}$`, "m"));
  }
});

test("next.config.ts and compose.yaml wire configurable low-CPU build settings", () => {
  const nextConfig = readFileSync("next.config.ts", "utf8");
  assert.match(nextConfig, /process\.env\.NEXT_BUILD_CPUS/);
  assert.match(nextConfig, /process\.env\.NEXT_SKIP_TYPECHECK/);
  assert.match(nextConfig, /ignoreBuildErrors:\s*true/);
  assert.match(nextConfig, /cpus:\s*configuredBuildCpus/);
  assert.match(nextConfig, /workerThreads:\s*false/);

  const compose = readFileSync("compose.yaml", "utf8");
  assert.match(compose, /BUILD_CPUS:\s*\$\{DOCKER_BUILD_CPUS:-2\}/);
  assert.match(compose, /BUILD_MAX_OLD_SPACE_MB:\s*\$\{DOCKER_BUILD_MEMORY_MB:-2048\}/);
  assert.match(compose, /SKIP_TYPECHECK:\s*\$\{DOCKER_SKIP_TYPECHECK:-true\}/);
  assert.match(compose, /cpus:\s*\$\{DOCKER_APP_CPUS:-1\.5\}/);
  assert.match(compose, /mem_limit:\s*\$\{DOCKER_APP_MEMORY:-1g\}/);

  const ci = readFileSync(".github/workflows/ci-cd.yml", "utf8");
  assert.match(ci, /SKIP_TYPECHECK=true/);

  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { scripts?: Record<string, string> };
  assert.match(pkg.scripts?.["docker:build:low-cpu"] ?? "", /BUILD_CPUS=1/);
  assert.match(pkg.scripts?.["docker:build:low-cpu"] ?? "", /SKIP_TYPECHECK=true/);
  assert.match(pkg.scripts?.["docker:up:low-cpu"] ?? "", /docker:build:low-cpu/);
});
