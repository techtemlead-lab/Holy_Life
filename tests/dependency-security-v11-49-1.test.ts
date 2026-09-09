import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const packageJson = JSON.parse(readFileSync("package.json", "utf8")) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

test("V11.49.1 pins Next.js to the patched stable release", () => {
  assert.equal(packageJson.dependencies?.next, "16.3.4");
});

test("V11.49.1 keeps the Next.js ESLint config aligned with the runtime", () => {
  assert.equal(packageJson.devDependencies?.["eslint-config-next"], "16.3.4");
});

test("V11.49.1 patches Nodemailer without changing Prisma", () => {
  assert.equal(packageJson.dependencies?.nodemailer, "9.1.1");
  assert.equal(packageJson.devDependencies?.prisma, "7.9.1");
  assert.equal(packageJson.dependencies?.["@prisma/client"], "7.9.1");
});
