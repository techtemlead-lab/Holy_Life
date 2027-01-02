import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { authConfig } from "@/lib/auth/config";
import { hashSensitiveValue, verifyPassword } from "@/lib/auth/crypto";
import { isAdminSubdomainRequest, resolveRequestOrigin } from "@/lib/auth/hosts";
import { buildUserIdentifierWhere, normalizeIdentifier, normalizeUsername } from "@/lib/auth/normalize";
import { assertSameOrigin, clientIp, deviceLabelFromUserAgent, readForm, safeAdminReturnTo, userAgent } from "@/lib/auth/request";
import { createSession, setSessionCookie } from "@/lib/auth/session";
import { clearLoginThrottle, getLoginThrottle, recordLoginFailure } from "@/lib/auth/throttle";
import { blockIpAddress, getActiveIpBlock, IP_RATE_LIMITS } from "@/lib/auth/ip-guard";
import { db, withDbRetry } from "@/lib/db";

const DUMMY_PASSWORD_HASH = "scrypt$32768$8$1$QNj8VGIqGMiHL_lR0fcfLw$gA-AoPtgVGRvQIHwygwwoVxicey2dQDzAy60QDBOF0d4pqUMmWtNzqT_QSrkSoEMd9IkZ68hWm0mJ6JTfjckcQ";

function adminLoginUrl(error: string, returnTo: string, origin: string, loginPath: string): URL {
  const url = new URL(loginPath, origin);
  url.searchParams.set("error", error);
  url.searchParams.set("returnTo", returnTo);
  return url;
}

async function findAdminLoginUser(rawIdentifier: string) {
  const direct = await db.user.findFirst({
    where: buildUserIdentifierWhere(rawIdentifier),
    include: { roles: { where: { role: { status: "ACTIVE" } }, include: { role: true } } },
  });
  if (direct || rawIdentifier.includes("@")) return direct;

  const prefix = normalizeUsername(rawIdentifier);
  if (!prefix) return null;
  const emailPrefixMatches = await db.user.findMany({
    where: { email: { startsWith: `${prefix}@` } },
    take: 2,
    include: { roles: { where: { role: { status: "ACTIVE" } }, include: { role: true } } },
  });
  return emailPrefixMatches.length === 1 ? emailPrefixMatches[0]! : null;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let identifier = "";
  let returnTo = "/admin";
  const isAdminHost = isAdminSubdomainRequest(request);
  const origin = resolveRequestOrigin(request);
  const loginPath = isAdminHost ? "/login" : "/admin-login";
  try {
    assertSameOrigin(request);
    const form = await readForm(request);
    const rawIdentifier = String(form.get("identifier") ?? "").trim();
    identifier = normalizeIdentifier(rawIdentifier);
    const password = String(form.get("password") ?? "");
    returnTo = safeAdminReturnTo(form.get("returnTo"));

    if (!identifier || !password) {
      return NextResponse.redirect(adminLoginUrl("Enter your admin email or username and password.", returnTo, origin, loginPath), 303);
    }

    const ip = clientIp(request);
    const throttleKey = `admin-login:${identifier}:${ip ?? "unknown"}`;
    const ipThrottleKey = ip ? `admin-login-ip:${ip}` : null;
    const [activeBlock, throttle, ipThrottle, user] = await withDbRetry(() =>
      Promise.all([
        getActiveIpBlock(ip),
        getLoginThrottle(throttleKey),
        ipThrottleKey
          ? getLoginThrottle(ipThrottleKey)
          : Promise.resolve({ locked: false, retryAfterSeconds: 0 }),
        findAdminLoginUser(rawIdentifier),
      ]),
    );
    if (activeBlock.blocked) {
      return NextResponse.redirect(
        adminLoginUrl(`Your IP address is temporarily blocked. Try again in ${Math.max(1, Math.ceil(activeBlock.retryAfterSeconds / 60))} minute(s).`, returnTo, origin, loginPath),
        303,
      );
    }
    const effectiveThrottle = throttle.locked
      ? throttle
      : ipThrottle;
    if (effectiveThrottle.locked) {
      return NextResponse.redirect(
        adminLoginUrl(`Too many attempts. Try again in ${Math.ceil(effectiveThrottle.retryAfterSeconds / 60)} minute(s).`, returnTo, origin, loginPath),
        303,
      );
    }

    const passwordValid = await verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
    const hasAdminRole = Boolean(user?.roles.some(({ role }) => role.isAdminRole));

    if (user?.isSuperAdmin && passwordValid) {
      const target = new URL(loginPath, origin);
      target.searchParams.set("mode", "super-admin");
      target.searchParams.set("error", "Use the Super Admin tab to sign in.");
      return NextResponse.redirect(target, 303);
    }

    if (!user || !passwordValid || !hasAdminRole) {
      const [result, ipResult, autoBanResult] = await Promise.all([
        recordLoginFailure(throttleKey),
        ipThrottleKey
          ? recordLoginFailure(ipThrottleKey, authConfig.loginIpMaxAttempts)
          : Promise.resolve({ locked: false }),
        ip
          ? recordLoginFailure(`admin-login-autoban:${ip}`, IP_RATE_LIMITS.adminLoginIpAutoBlockThreshold)
          : Promise.resolve({ locked: false }),
      ]);
      const agent = userAgent(request);
      const locked = result.locked || ipResult.locked || autoBanResult.locked;
      if ((ipResult.locked || autoBanResult.locked) && ip) {
        await blockIpAddress({
          ip,
          reason: "Repeated failed admin login attempts (brute-force protection)",
          source: "AUTO",
          userAgent: agent,
        });
      }
      await writeAuditLog({
        action: "LOGIN_FAILED",
        targetType: "AdminLoginAttempt",
        targetId: hashSensitiveValue(`ADMIN:${identifier}`),
        metadata: { surface: "ADMIN", reason: "INVALID_CREDENTIALS_OR_ROLE", locked },
        ipAddress: ip,
        userAgent: agent,
      });
      if (locked) {
        await writeAuditLog({
          action: "ACCOUNT_LOCKED",
          targetType: "AdminLoginIdentifier",
          targetId: hashSensitiveValue(`ADMIN:${identifier}`),
          metadata: { surface: "ADMIN", identifierHashOnly: true, ipScopeLocked: ipResult.locked },
          ipAddress: ip,
          userAgent: agent,
        });
      }

      return NextResponse.redirect(
        adminLoginUrl("Admin credentials are incorrect or this account does not have admin access.", returnTo, origin, loginPath),
        303,
      );
    }

    if (user.status !== "ACTIVE") {
      return NextResponse.redirect(adminLoginUrl("This admin account is not active. Contact the Super Admin.", returnTo, origin, loginPath), 303);
    }

    const agent = userAgent(request);
    const session = await createSession({
      userId: user.id,
      sessionVersion: user.sessionVersion,
      ipAddress: ip,
      userAgent: agent,
      deviceLabel: deviceLabelFromUserAgent(agent),
    });

    const now = new Date();
    await Promise.all([
      clearLoginThrottle(throttleKey),
      db.user.update({
        where: { id: user.id },
        data: {
          lastLoginAt: now,
          ...(user.email && !user.emailVerifiedAt ? { emailVerifiedAt: now } : {}),
          ...(user.phone && !user.phoneVerifiedAt ? { phoneVerifiedAt: now } : {}),
        },
      }),
      writeAuditLog({
        actorId: user.id,
        action: "LOGIN",
        targetType: "Session",
        targetId: session.sessionId,
        ipAddress: ip,
        userAgent: agent,
        metadata: { surface: "ADMIN" },
      }),
    ]);
    const response = NextResponse.redirect(new URL(returnTo, origin), 303);
    setSessionCookie(response, session.rawToken, session.expiresAt);
    return response;
  } catch (error) {
    console.error("Admin login failed", error);
    return NextResponse.redirect(adminLoginUrl("Admin sign in could not be completed. Please try again.", returnTo, origin, loginPath), 303);
  }
}
