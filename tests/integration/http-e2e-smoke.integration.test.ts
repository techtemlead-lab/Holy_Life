import "./helpers";
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { authConfig } from "../../src/lib/auth/config";
import { hashPassword } from "../../src/lib/auth/crypto";
import { clearLoginThrottle } from "../../src/lib/auth/throttle";
import { cleanupUserResidue, disconnectLiveDb, extractCookie, getLiveDb, resolveE2eBaseUrl, uniqueTag } from "./helpers";

after(async () => {
  await disconnectLiveDb();
});

test("HTTP E2E: health, public pages, security headers, auth/CSRF gates, and full login-logout session lifecycle", async () => {
  const baseUrl = resolveE2eBaseUrl();
  const db = await getLiveDb();

  // 1. Health check & public pages + security headers
  const health = await fetch(`${baseUrl}/api/health`);
  assert.equal(health.status, 200, `Expected /api/health 200 at ${baseUrl}`);

  for (const path of ["/", "/login", "/admin-login", "/shop", "/courses", "/doctors"]) {
    const res = await fetch(`${baseUrl}${path}`);
    assert.equal(res.status, 200, `Expected 200 for GET ${path}, got ${res.status}`);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff", `Missing nosniff header on ${path}`);
  }

  // 2. Unauthenticated protected routes must redirect away
  for (const protectedPath of ["/dashboard", "/admin"]) {
    const res = await fetch(`${baseUrl}${protectedPath}`, { redirect: "manual" });
    assert.ok(
      [302, 303, 307].includes(res.status),
      `Expected unauthenticated ${protectedPath} to redirect, got ${res.status}`,
    );
  }

  // 3. Internal reconcile & bKash IPN webhook fail closed without authorization
  const reconcileRes = await fetch(`${baseUrl}/api/internal/payments/reconcile`, { method: "POST" });
  assert.equal(reconcileRes.status, 401);

  const bkashIpnRes = await fetch(`${baseUrl}/api/payments/gateway/bkash/ipn`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ paymentID: "PID-UNAUTH", transactionStatus: "Completed" }),
  });
  assert.equal(bkashIpnRes.status, 401);

  // 4. Cross-origin CSRF attack on /api/auth/login must never issue a session cookie
  const csrfForm = new URLSearchParams({
    identifier: "attacker@example.com",
    password: "NotARealPassword",
    returnTo: "/dashboard",
  });
  const csrfRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      origin: "https://evil.example",
    },
    body: csrfForm,
    redirect: "manual",
  });
  assert.equal(extractCookie(csrfRes, authConfig.cookieName), null);

  // 5. Real member login -> protected /dashboard -> logout -> revoked cookie rejected
  const tag = uniqueTag("e2e");
  const email = `${tag}@integration.test`;
  const pwd = "E2ePass#2026!";
  let userId = "";

  try {
    const user = await db.user.create({
      data: {
        name: `E2E Member ${tag}`,
        email,
        phone: `016${Math.floor(10_000_000 + Math.random() * 89_999_999)}`,
        passwordHash: await hashPassword(pwd),
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
      },
    });
    userId = user.id;

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        origin: baseUrl,
      },
      body: new URLSearchParams({
        identifier: email,
        password: pwd,
        returnTo: "/dashboard",
      }),
      redirect: "manual",
    });

    assert.equal(loginRes.status, 303);
    const loginLocation = loginRes.headers.get("location") ?? "";
    assert.match(loginLocation, /\/dashboard/);

    const sessionCookie = extractCookie(loginRes, authConfig.cookieName);
    assert.ok(sessionCookie, "Expected holy_life_session cookie on successful login.");
    assert.match(sessionCookie.raw, /\bHttpOnly\b/i);
    assert.match(sessionCookie.raw, /\bSameSite=Lax\b/i);

    const dashboardRes = await fetch(`${baseUrl}/dashboard`, {
      headers: { cookie: sessionCookie.pair },
      redirect: "manual",
    });
    assert.equal(dashboardRes.status, 200, `Expected authenticated /dashboard 200, got ${dashboardRes.status}`);

    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: {
        cookie: sessionCookie.pair,
        origin: baseUrl,
      },
      redirect: "manual",
    });
    assert.equal(logoutRes.status, 303);
    assert.match(logoutRes.headers.get("location") ?? "", /\/login\?success=signed-out/);

    const afterLogoutDashboard = await fetch(`${baseUrl}/dashboard`, {
      headers: { cookie: sessionCookie.pair },
      redirect: "manual",
    });
    assert.ok(
      [302, 303, 307].includes(afterLogoutDashboard.status),
      "Revoked session cookie must no longer allow /dashboard access.",
    );
  } finally {
    await clearLoginThrottle(`login:${email}:unknown`);
    await clearLoginThrottle(`login:${email}:127.0.0.1`);
    await clearLoginThrottle(`login:${email}:::ffff:127.0.0.1`);
    if (userId) {
      await cleanupUserResidue(db, [userId]);
      await db.user.deleteMany({ where: { id: userId } });
    }
  }
});
