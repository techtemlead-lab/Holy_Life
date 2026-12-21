import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const packageJson = JSON.parse(readFileSync("package.json", "utf8")) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

test("V11.49.1 pins Next.js to the patched stable release", () => {
  assert.equal(packageJson.dependencies?.next, "16.5.1");
});

test("V11.49.1 keeps the Next.js ESLint config aligned with the runtime", () => {
  assert.equal(packageJson.devDependencies?.["eslint-config-next"], "16.5.1");
});

test("V11.49.1 patches Nodemailer without changing Prisma", () => {
  assert.equal(packageJson.dependencies?.nodemailer, "10.6.7");
  assert.equal(packageJson.devDependencies?.prisma, "7.9.1");
  assert.equal(packageJson.dependencies?.["@prisma/client"], "7.9.1");
});

test("Step 1.1 enforces deterministic npm ci with a committed package-lock.json", () => {
  const lockfile = JSON.parse(readFileSync("package-lock.json", "utf8")) as {
    lockfileVersion?: number;
    packages?: Record<string, { dependencies?: Record<string, string>; devDependencies?: Record<string, string> }>;
  };
  const root = lockfile.packages?.[""];
  assert.ok(lockfile.lockfileVersion && lockfile.lockfileVersion >= 2);
  assert.equal(root?.dependencies?.next, "16.5.1");
  assert.equal(root?.dependencies?.nodemailer, "10.6.7");
  assert.equal(root?.devDependencies?.["eslint-config-next"], "16.5.1");

  const dockerfile = readFileSync("Dockerfile", "utf8");
  assert.match(dockerfile, /COPY package\.json package-lock\.json \.\//);
  assert.match(dockerfile, /RUN npm ci --no-audit --no-fund/);
  assert.doesNotMatch(dockerfile, /npm install/);

  const ciWorkflow = readFileSync(".github/workflows/ci-cd.yml", "utf8");
  assert.match(ciWorkflow, /run:\s*npm ci --no-audit --no-fund --prefer-offline/);
  assert.doesNotMatch(ciWorkflow, /npm install/);
  assert.match(ciWorkflow, /sha256sum Dockerfile package\.json package-lock\.json prisma\.config\.ts/);

  const securityWorkflow = readFileSync(".github/workflows/security-scheduled.yml", "utf8");
  assert.match(securityWorkflow, /npm ci --no-audit --no-fund --prefer-offline/);
  assert.doesNotMatch(securityWorkflow, /npm install/);

  const deployProdWorkflow = readFileSync(".github/workflows/deploy-client-production.yml", "utf8");
  assert.match(deployProdWorkflow, /sha256sum Dockerfile package\.json package-lock\.json prisma\.config\.ts/);
});
