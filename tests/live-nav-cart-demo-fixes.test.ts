import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("cart page allows guests without forcing a redirect to login", () => {
  const cartPage = read("src/app/cart/page.tsx");

  assert.match(cartPage, /getCurrentSession\(/);
  assert.doesNotMatch(cartPage, /requireAuthenticatedSession/);
  assert.match(cartPage, /href="\/shop"/);
  assert.match(cartPage, /href="\/login\?returnTo=\/cart"/);
  assert.match(cartPage, /<CartView\b/);
});

test("getWebsiteNavigation falls back when header has only Home or footer is empty", () => {
  const queries = read("src/lib/cms/queries.ts");

  assert.match(queries, /const DEFAULT_PUBLIC_NAVIGATION/);
  assert.match(queries, /header:\s*header\.length\s*>\s*1\s*\?\s*header\s*:\s*DEFAULT_PUBLIC_NAVIGATION\.header/);
  assert.match(queries, /footer:\s*footer\.length\s*>\s*0\s*\?\s*footer\s*:\s*DEFAULT_PUBLIC_NAVIGATION\.footer/);
});

test("restore public navigation migration is additive and clears PUBLIC_SITE hidden list", () => {
  const migration = read(
    "prisma/migrations/20260915120000_restore_public_navigation_visibility/migration.sql",
  );

  assert.match(migration, /'navigation\.visibility\.v1'/);
  assert.match(migration, /"PUBLIC_SITE":\[\]/);
  assert.match(migration, /UPDATE "WebsitePage"/);
  assert.doesNotMatch(migration, /\b(DROP\s+TABLE|DROP\s+COLUMN|DROP\s+TYPE|TRUNCATE|DELETE\s+FROM)\b/i);
});
