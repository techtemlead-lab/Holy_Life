import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { NextRequest } from "next/server";
import { isTransientDbError, withDbRetry } from "../src/lib/db";
import { appointmentRedirect } from "../src/lib/appointments/api";
import { clinicalRedirect } from "../src/lib/clinical/api";
import { cmsRedirect } from "../src/lib/cms/api";
import { commerceRedirect } from "../src/lib/commerce/api";
import { dashboardRedirect } from "../src/lib/dashboard/api";
import { financeRedirect } from "../src/lib/finance/api";
import { learningRedirect } from "../src/lib/learning/api";
import { messagingRedirect } from "../src/lib/messaging/api";

const read = (filePath: string) => readFileSync(filePath, "utf8");

test("isTransientDbError detects connection errors including wrapped causes", () => {
  assert.equal(isTransientDbError({ code: "ECONNRESET" }), true);
  assert.equal(isTransientDbError({ code: "57P01" }), true);
  assert.equal(isTransientDbError({ code: "P1001" }), true);
  assert.equal(isTransientDbError(new Error("Connection terminated unexpectedly")), true);
  assert.equal(
    isTransientDbError(new Error("Wrapper error", { cause: { code: "ECONNREFUSED" } })),
    true,
  );
  assert.equal(isTransientDbError(new Error("Validation failed")), false);
  assert.equal(isTransientDbError({ code: "P2002", message: "Unique constraint failed" }), false);
});

test("withDbRetry retries once on transient DB errors and fails immediately on non-transient errors", async () => {
  let transientAttempts = 0;
  const result = await withDbRetry(async () => {
    transientAttempts += 1;
    if (transientAttempts === 1) {
      const err = new Error("Connection reset") as Error & { code: string };
      err.code = "ECONNRESET";
      throw err;
    }
    return "ok";
  }, 2, 1);
  assert.equal(result, "ok");
  assert.equal(transientAttempts, 2);

  let nonTransientAttempts = 0;
  await assert.rejects(
    withDbRetry(async () => {
      nonTransientAttempts += 1;
      throw new Error("Invalid input");
    }, 2, 1),
    /Invalid input/,
  );
  assert.equal(nonTransientAttempts, 1);
});

test("all 8 module redirect helpers return relative same-host 303 Location headers", () => {
  const req = new NextRequest("https://admin.holylife.example/api/test", { method: "POST" });
  const cases = [
    appointmentRedirect(req, "/admin/healthcare/doctors", "success", "Saved", { tab: "info" }),
    clinicalRedirect(req, "/admin/healthcare/patients", "success", "Updated"),
    cmsRedirect(req, "/admin/website", "success", "Published"),
    commerceRedirect(req, "/admin/commerce/orders", "error", "Failed"),
    dashboardRedirect(req, "/dashboard", "success", "Done"),
    financeRedirect(req, "/admin/finance", "success", "Recorded"),
    learningRedirect(req, "/admin/learning/courses", "success", "Created"),
    messagingRedirect(req, "/admin/messages", "success", "Sent"),
  ];

  for (const res of cases) {
    assert.equal(res.status, 303);
    const location = res.headers.get("location") ?? "";
    assert.ok(location.startsWith("/"), `Expected relative Location header, got: ${location}`);
    assert.ok(!location.startsWith("http"), `Expected non-absolute Location header, got: ${location}`);
  }

  assert.equal(
    cases[0]?.headers.get("location"),
    "/admin/healthcare/doctors?success=Saved&tab=info",
  );
});

test("session lifecycle uses React cache and withDbRetry", () => {
  const sessionSrc = read("src/lib/auth/session.ts");
  assert.match(sessionSrc, /import \{ cache \} from "react"/);
  assert.match(sessionSrc, /withDbRetry/);
  assert.match(sessionSrc, /cache\(async \(\): Promise<AuthSession \| null>/);
});

test("all 3 login routes parallelize pre-auth and post-auth DB operations with withDbRetry", () => {
  for (const routePath of [
    "src/app/api/auth/login/route.ts",
    "src/app/api/admin/login/route.ts",
    "src/app/api/super-admin/login/route.ts",
  ]) {
    const src = read(routePath);
    assert.match(src, /withDbRetry\(\(\) =>\s*Promise\.all\(/);
    assert.match(src, /clearLoginThrottle\(throttleKey\)/);
    assert.match(src, /await Promise\.all\(\[/);
  }
});

test("login pages use AuthSubmitButton while keeping AuthRedirectForm browser-native", () => {
  const submitButton = read("src/components/auth/auth-submit-button.tsx");
  assert.match(submitButton, /"use client"/);
  assert.match(submitButton, /aria-busy=\{pending\}/);

  const form = read("src/components/auth/auth-redirect-form.tsx");
  assert.match(form, /method="post"/);
  assert.doesNotMatch(form, /onSubmit=/);
  assert.doesNotMatch(form, /fetch\(/);

  for (const pagePath of [
    "src/app/login/page.tsx",
    "src/app/admin-login/page.tsx",
    "src/app/super-admin/page.tsx",
  ]) {
    assert.match(read(pagePath), /<AuthSubmitButton/);
  }
});

test("super-admin layout, compose.production.yml, and guest chat cookie match production parity", () => {
  const superLayout = read("src/app/super-admin/layout.tsx");
  assert.match(superLayout, /ADMIN_SURFACE_HEADER/);
  assert.match(superLayout, /isAdminSubdomainHost/);
  assert.match(superLayout, /publicSiteHref=\{publicSiteHref\}/);

  const compose = read("compose.production.yml");
  assert.match(compose, /ADMIN_APP_URL:\s*\$\{ADMIN_APP_URL:-\}/);

  const chatService = read("src/lib/chat/service.ts");
  assert.match(chatService, /secure:\s*new URL\(appOrigin\(\)\)\.protocol === "https:"/);
  assert.doesNotMatch(chatService, /const isProd = process\.env\.NODE_ENV === "production"/);
});

