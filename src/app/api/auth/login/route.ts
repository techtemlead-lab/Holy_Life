import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { appOrigin, authConfig } from "@/lib/auth/config";
import { hashSensitiveValue, verifyPassword } from "@/lib/auth/crypto";
import {
  adminAppOrigin,
  doctorAppOrigin,
  isUserSubdomainRequest,
  userAppOrigin,
} from "@/lib/auth/hosts";
import { buildUserIdentifierWhere, normalizeIdentifier, normalizeUsername } from "@/lib/auth/normalize";
import { assertSameOrigin, clientIp, deviceLabelFromUserAgent, readForm, safeMemberReturnTo, userAgent } from "@/lib/auth/request";
import { createSession, setSessionCookie } from "@/lib/auth/session";
import { clearLoginThrottle, getLoginThrottle, recordLoginFailure } from "@/lib/auth/throttle";
import { blockIpAddress, getActiveIpBlock, IP_RATE_LIMITS } from "@/lib/auth/ip-guard";
import { claimPendingCourseEnrollmentsForUser } from "@/lib/learning/pending-enrollments";
import { db, withDbRetry } from "@/lib/db";

const DUMMY_PASSWORD_HASH = "scrypt$32768$8$1$QNj8VGIqGMiHL_lR0fcfLw$gA-AoPtgVGRvQIHwygwwoVxicey2dQDzAy60QDBOF0d4pqUMmWtNzqT_QSrkSoEMd9IkZ68hWm0mJ6JTfjckcQ";

function loginUrl(error: string, returnTo: string, useUserOrigin = false): URL {
  const url = useUserOrigin ? new URL("/login", userAppOrigin()) : new URL("/login", appOrigin());
  url.searchParams.set("error", error);
  url.searchParams.set("returnTo", returnTo);
  return url;
}

function adminLoginUrl(): URL {
  const url = new URL("/admin-login", appOrigin());
  url.searchParams.set("error", "Use the dedicated Admin sign in for staff accounts.");
  url.searchParams.set("returnTo", "/admin");
  return url;
}

async function findLoginUser(rawIdentifier: string) {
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
  let returnTo = "/dashboard";
  const isUserHost = isUserSubdomainRequest(request);
  try {
    assertSameOrigin(request);
    const form = await readForm(request);
    const rawIdentifier = String(form.get("identifier") ?? "").trim();
    identifier = normalizeIdentifier(rawIdentifier);
    const password = String(form.get("password") ?? "");
    returnTo = safeMemberReturnTo(form.get("returnTo"));
    if (!identifier || !password) return NextResponse.redirect(loginUrl("Enter your email or username and password.", returnTo, isUserHost), 303);

    const ip = clientIp(request);
    const throttleKey = `login:${identifier}:${ip ?? "unknown"}`;
    const ipThrottleKey = ip ? `login-ip:${ip}` : null;
    const [activeBlock, throttle, ipThrottle, user] = await withDbRetry(() =>
      Promise.all([
        getActiveIpBlock(ip),
        getLoginThrottle(throttleKey),
        ipThrottleKey
          ? getLoginThrottle(ipThrottleKey)
          : Promise.resolve({ locked: false, retryAfterSeconds: 0 }),
        findLoginUser(rawIdentifier),
      ]),
    );
    if (activeBlock.blocked) {
      return NextResponse.redirect(
        loginUrl(`Your IP address is temporarily blocked. Try again in ${Math.max(1, Math.ceil(activeBlock.retryAfterSeconds / 60))} minute(s).`, returnTo, isUserHost),
        303,
      );
    }
    const effectiveThrottle = throttle.locked
      ? throttle
      : ipThrottle;
    if (effectiveThrottle.locked) {
      return NextResponse.redirect(loginUrl(`Too many attempts. Try again in ${Math.ceil(effectiveThrottle.retryAfterSeconds / 60)} minute(s).`, returnTo, isUserHost), 303);
    }

    const passwordValid = await verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

    if (!user || !passwordValid) {
      const [result, ipResult, autoBanResult] = await Promise.all([
        recordLoginFailure(throttleKey),
        ipThrottleKey
          ? recordLoginFailure(ipThrottleKey, authConfig.loginIpMaxAttempts)
          : Promise.resolve({ locked: false }),
        ip
          ? recordLoginFailure(`login-autoban:${ip}`, IP_RATE_LIMITS.loginIpAutoBlockThreshold)
          : Promise.resolve({ locked: false }),
      ]);
      const agent = userAgent(request);
      const locked = result.locked || ipResult.locked || autoBanResult.locked;
      if ((ipResult.locked || autoBanResult.locked) && ip) {
        await blockIpAddress({
          ip,
          reason: "Repeated failed member login attempts (brute-force protection)",
          source: "AUTO",
          userAgent: agent,
        });
      }
      await writeAuditLog({
        action: "LOGIN_FAILED",
        targetType: "LoginAttempt",
        targetId: hashSensitiveValue(`MEMBER:${identifier}`),
        metadata: { surface: "MEMBER", reason: "INVALID_CREDENTIALS", locked },
        ipAddress: ip,
        userAgent: agent,
      });
      if (locked) {
        await writeAuditLog({
          action: "ACCOUNT_LOCKED",
          targetType: "LoginIdentifier",
          targetId: hashSensitiveValue(`MEMBER:${identifier}`),
          metadata: { surface: "MEMBER", identifierHashOnly: true, ipScopeLocked: ipResult.locked },
          ipAddress: ip,
          userAgent: agent,
        });
      }
      return NextResponse.redirect(loginUrl("Email/username or password is incorrect.", returnTo, isUserHost), 303);
    }

    if (user.status !== "ACTIVE") {
      return NextResponse.redirect(loginUrl("This account is not active. Contact support.", returnTo, isUserHost), 303);
    }

    if (user.isSuperAdmin) {
      const adminOrigin = adminAppOrigin();
      const target =
        adminOrigin !== appOrigin()
          ? new URL("/login?mode=super-admin&error=Use+the+dedicated+Super+Admin+sign-in.", adminOrigin)
          : new URL("/admin-login?mode=super-admin&error=Use+the+dedicated+Super+Admin+sign-in.", appOrigin());
      return NextResponse.redirect(target, 303);
    }

    const isDoctorOnly =
      user.roles.some(({ role }) => role.code === "DOCTOR") &&
      !user.roles.some(({ role }) => role.isMasterAdmin || role.code === "MASTER_ADMIN");
    if (isDoctorOnly) {
      const doctorOrigin = doctorAppOrigin();
      const target =
        doctorOrigin !== appOrigin()
          ? new URL("/login?error=Use+the+dedicated+Doctor+sign+in+for+doctor+accounts.", doctorOrigin)
          : new URL("/doctor-login?error=Use+the+dedicated+Doctor+sign+in+for+doctor+accounts.", appOrigin());
      return NextResponse.redirect(target, 303);
    }

    const isAdmin = user.roles.some(({ role }) => role.isAdminRole);
    if (isAdmin) {
      if (isUserHost) {
        const target = new URL("/login", adminAppOrigin());
        target.searchParams.set("error", "Use the dedicated Admin sign in for staff accounts.");
        target.searchParams.set("returnTo", "/admin");
        return NextResponse.redirect(target, 303);
      }
      return NextResponse.redirect(adminLoginUrl(), 303);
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
      user.email
        ? claimPendingCourseEnrollmentsForUser({ userId: user.id, email: user.email }).catch((err) => {
            console.error("Claim pending enrollments on login failed", err);
          })
        : Promise.resolve(undefined),
      writeAuditLog({ actorId: user.id, action: "LOGIN", targetType: "Session", targetId: session.sessionId, ipAddress: ip, userAgent: agent, metadata: { surface: "MEMBER" } }),
    ]);
    const destination = returnTo;
    const response = NextResponse.redirect(
      isUserHost ? new URL(destination, userAppOrigin()) : new URL(destination, appOrigin()),
      303,
    );
    setSessionCookie(response, session.rawToken, session.expiresAt);
    return response;
  } catch (error) {
    console.error("Login failed", error);
    return NextResponse.redirect(loginUrl("Sign in could not be completed. Please try again.", returnTo, isUserHost), 303);
  }
}
