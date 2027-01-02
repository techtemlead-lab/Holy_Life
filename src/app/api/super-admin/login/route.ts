import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { authConfig } from "@/lib/auth/config";
import { hashSensitiveValue } from "@/lib/auth/crypto";
import { isAdminSubdomainRequest, resolveRequestOrigin } from "@/lib/auth/hosts";
import { normalizeEmail, normalizeUsername } from "@/lib/auth/normalize";
import { assertSameOrigin, clientIp, deviceLabelFromUserAgent, readForm, userAgent } from "@/lib/auth/request";
import { createSession, setSessionCookie } from "@/lib/auth/session";
import { clearLoginThrottle, getLoginThrottle, recordLoginFailure } from "@/lib/auth/throttle";
import { blockIpAddress, getActiveIpBlock, IP_RATE_LIMITS } from "@/lib/auth/ip-guard";
import { db, withDbRetry } from "@/lib/db";

function configuredOwnerEmail(): string {
  const value = process.env.INITIAL_SUPER_ADMIN_EMAIL;
  return value ? normalizeEmail(value) : "";
}

function configuredOwnerUsername(expectedEmail: string): string {
  const explicit = process.env.INITIAL_SUPER_ADMIN_USERNAME;
  if (explicit && explicit.trim()) return normalizeUsername(explicit);
  if (expectedEmail.includes("@")) return normalizeUsername(expectedEmail.split("@")[0] ?? "");
  return expectedEmail ? normalizeUsername(expectedEmail) : "";
}

function configuredOwnerPassword(): string {
  return process.env.INITIAL_SUPER_ADMIN_PASSWORD ?? "";
}

function constantTimeEqual(left: string, right: string): boolean {
  const leftHash = createHash("sha256").update(left, "utf8").digest();
  const rightHash = createHash("sha256").update(right, "utf8").digest();
  return timingSafeEqual(leftHash, rightHash);
}

function safeSuperAdminReturnTo(value: FormDataEntryValue | null): string {
  if (typeof value !== "string") return "/super-admin";
  const trimmed = value.trim();
  if (!trimmed.startsWith("/super-admin") || trimmed.startsWith("//")) return "/super-admin";
  return trimmed;
}

function redirectToLogin(request: NextRequest, error: string, returnTo: string): NextResponse {
  const origin = resolveRequestOrigin(request);
  const loginPath = isAdminSubdomainRequest(request) ? "/login" : "/admin-login";
  const url = new URL(loginPath, origin);
  url.searchParams.set("mode", "super-admin");
  url.searchParams.set("error", error);
  if (returnTo !== "/super-admin") url.searchParams.set("returnTo", returnTo);
  return NextResponse.redirect(url, 303);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let returnTo = "/super-admin";
  try {
    assertSameOrigin(request);
    const form = await readForm(request);
    const rawIdentifier = String(form.get("email") ?? form.get("identifier") ?? "").trim();
    const identifier = rawIdentifier.includes("@")
      ? normalizeEmail(rawIdentifier)
      : normalizeUsername(rawIdentifier);
    const password = String(form.get("password") ?? "");
    returnTo = safeSuperAdminReturnTo(form.get("returnTo"));

    const expectedEmail = configuredOwnerEmail();
    const expectedUsername = configuredOwnerUsername(expectedEmail);
    const expectedPassword = configuredOwnerPassword();
    if (!expectedEmail || !expectedPassword) {
      console.error("Super Admin login is not configured in INITIAL_SUPER_ADMIN_EMAIL/PASSWORD.");
      return redirectToLogin(request, "Super Admin credentials are not configured on the server.", returnTo);
    }

    const ip = clientIp(request);
    const throttleKey = `super-admin-login:${identifier}:${ip ?? "unknown"}`;
    const ipThrottleKey = ip ? `super-admin-login-ip:${ip}` : null;
    const [activeBlock, throttle, ipThrottle, owner] = await withDbRetry(() =>
      Promise.all([
        getActiveIpBlock(ip),
        getLoginThrottle(throttleKey),
        ipThrottleKey
          ? getLoginThrottle(ipThrottleKey)
          : Promise.resolve({ locked: false, retryAfterSeconds: 0 }),
        db.user.findFirst({
          where: { isSuperAdmin: true, status: "ACTIVE" },
          select: { id: true, email: true, username: true, sessionVersion: true },
        }),
      ]),
    );
    if (activeBlock.blocked) {
      return redirectToLogin(
        request,
        `Your IP address is temporarily blocked. Try again in ${Math.max(1, Math.ceil(activeBlock.retryAfterSeconds / 60))} minute(s).`,
        returnTo,
      );
    }
    const effectiveThrottle = throttle.locked
      ? throttle
      : ipThrottle;
    if (effectiveThrottle.locked) {
      return redirectToLogin(
        request,
        `Too many attempts. Try again in ${Math.ceil(effectiveThrottle.retryAfterSeconds / 60)} minute(s).`,
        returnTo,
      );
    }

    const matchesEmail = constantTimeEqual(identifier, expectedEmail);
    const matchesUsername = Boolean(expectedUsername) && constantTimeEqual(identifier, expectedUsername);
    const matchesDbUsername = Boolean(owner?.username) && constantTimeEqual(identifier, normalizeUsername(owner?.username ?? ""));
    const identifierValid = matchesEmail || matchesUsername || matchesDbUsername;
    const credentialsValid = identifierValid && constantTimeEqual(password, expectedPassword);

    if (!credentialsValid) {
      const [result, ipResult, autoBanResult] = await Promise.all([
        recordLoginFailure(throttleKey),
        ipThrottleKey
          ? recordLoginFailure(ipThrottleKey, authConfig.loginIpMaxAttempts)
          : Promise.resolve({ locked: false }),
        ip
          ? recordLoginFailure(`super-admin-login-autoban:${ip}`, IP_RATE_LIMITS.adminLoginIpAutoBlockThreshold)
          : Promise.resolve({ locked: false }),
      ]);
      const agent = userAgent(request);
      const locked = result.locked || ipResult.locked || autoBanResult.locked;
      if ((ipResult.locked || autoBanResult.locked) && ip) {
        await blockIpAddress({
          ip,
          reason: "Repeated failed Super Admin login attempts (brute-force protection)",
          source: "AUTO",
          userAgent: agent,
        });
      }
      await writeAuditLog({
        action: "LOGIN_FAILED",
        targetType: "SuperAdminLoginAttempt",
        targetId: hashSensitiveValue(`SUPER_ADMIN:${identifier}`),
        metadata: { surface: "SUPER_ADMIN", reason: "INVALID_CREDENTIALS", locked },
        ipAddress: ip,
        userAgent: agent,
      });
      if (locked) {
        await writeAuditLog({
          action: "ACCOUNT_LOCKED",
          targetType: "SuperAdminLoginIdentifier",
          targetId: hashSensitiveValue(`SUPER_ADMIN:${identifier}`),
          metadata: { surface: "SUPER_ADMIN", identifierHashOnly: true, ipScopeLocked: ipResult.locked },
          ipAddress: ip,
          userAgent: agent,
        });
      }
      return redirectToLogin(request, "Super Admin email/username or password is incorrect.", returnTo);
    }

    if (!owner || normalizeEmail(owner.email ?? "") !== expectedEmail) {
      console.error("Super Admin database identity is not synchronized with INITIAL_SUPER_ADMIN_EMAIL.");
      return redirectToLogin(request, "Super Admin account is not synchronized with server configuration.", returnTo);
    }

    const agent = userAgent(request);
    const session = await createSession({
      userId: owner.id,
      sessionVersion: owner.sessionVersion,
      ipAddress: ip,
      userAgent: agent,
      deviceLabel: deviceLabelFromUserAgent(agent),
    });

    await Promise.all([
      clearLoginThrottle(throttleKey),
      db.user.update({ where: { id: owner.id }, data: { lastLoginAt: new Date() } }),
      writeAuditLog({
        actorId: owner.id,
        action: "LOGIN",
        targetType: "Session",
        targetId: session.sessionId,
        ipAddress: ip,
        userAgent: agent,
        metadata: { surface: "SUPER_ADMIN", credentialSource: "SERVER_ENV" },
      }),
    ]);

    const response = NextResponse.redirect(new URL(returnTo, resolveRequestOrigin(request)), 303);
    setSessionCookie(response, session.rawToken, session.expiresAt);
    return response;
  } catch (error) {
    console.error("Super Admin login failed", error);
    return redirectToLogin(request, "Super Admin sign in could not be completed.", returnTo);
  }
}
