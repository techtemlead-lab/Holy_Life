import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("all primary auth forms use client redirect navigation", () => {
  const pages = [
    "src/app/register/page.tsx",
    "src/app/login/page.tsx",
    "src/app/verify/page.tsx",
    "src/app/forgot-password/page.tsx",
    "src/app/reset-password/page.tsx",
    "src/app/admin-invitation/page.tsx",
  ];
  for (const page of pages) {
    assert.match(read(page), /AuthRedirectForm/);
  }
});

test("public header exposes a session-aware account destination", () => {
  const source = read("src/components/layout/public-shell.tsx");
  assert.match(source, /getCurrentSession/);
  assert.match(source, /My account/);
  assert.match(source, /\/super-admin/);
  assert.match(source, /\/admin/);
  assert.match(source, /\/dashboard/);
});

test("Gmail sender remains techtemlead while owner login uses shaonk640", () => {
  const source = read("setup/CONFIGURE_UAT_GMAIL_AND_IDENTITY_WINDOWS.ps1");
  assert.match(source, /\$SenderEmail = "techtemlead@gmail\.com"/);
  assert.match(source, /\$OwnerEmail = "shaonk640@gmail\.com"/);
});
