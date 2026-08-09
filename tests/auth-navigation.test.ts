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

test("auth redirect form trusts a safe final URL instead of brittle Response.redirected metadata", () => {
  const source = read("src/components/auth/auth-redirect-form.tsx");
  assert.match(source, /sameOriginRedirectPath\(response\.url, window\.location\.origin\)/);
  assert.match(source, /if \(!response\.ok \|\| !destination\)/);
  assert.doesNotMatch(source, /response\.redirected/);
  assert.match(source, /router\.replace\(destination/);
  assert.doesNotMatch(source, /router\.refresh\(\)/);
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

test("owner email helper archives a conflicting normal account without piping bash script through SSH stdin", () => {
  const source = read("setup/UPDATE_UAT_OWNER_EMAIL_WINDOWS.ps1");
  assert.match(source, /status"='ARCHIVED'/);
  assert.match(source, /"email"=NULL/);
  assert.match(source, /scp\.exe/);
  assert.match(source, /bash '\$RemotePath'/);
  assert.doesNotMatch(source, /\$RemoteScript\s*\|\s*ssh\.exe/);
});
