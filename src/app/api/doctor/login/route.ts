import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { appOrigin, authConfig } from "@/lib/auth/config";
import { hashSensitiveValue, verifyPassword } from "@/lib/auth/crypto";
import {
  adminAppOrigin,
  isDoctorSubdomainRequest,
  resolveRequestOrigin,
} from "@/lib/auth/hosts";
import { normalizeIdentifier } from "@/lib/auth/normalize";
import {
  assertSameOrigin,
  clientIp,
  deviceLabelFromUserAgent,
  readForm,
  safeAdminReturnTo,
  userAgent,
} from "@/lib/auth/request";
import { createSession, setSessionCookie } from "@/lib/auth/session";
import { clearLoginThrottle, getLoginThrottle, recordLoginFailure } from "@/lib/auth/throttle";
import { blockIpAddress, getActiveIpBlock, IP_RATE_LIMITS } from "@/lib/auth/ip-guard";
import { isLiveOtpProviderConfigured } from "@/lib/messaging/provider-vault";
import { db, withDbRetry } from "@/lib/db";

const DUMMY_PASSWORD_HASH =
  "scrypt$32768$8$1$QNj8VGIqGMiHL_lR0fcfLw$gA-AoPtgVGRvQIHwygwwoVxicey2dQDzAy60QDBOF0d4pqUMmWtNzqT_QSrkSoEMd9IkZ68hWm0mJ6JTfjckcQ";

function doctorLoginUrl(error: string, returnTo: string, origin: string, loginPath: string): URL {
  const url = new URL(loginPath, origin);
  url.searchParams.set("error", error);
  url.searchParams.set("returnTo", returnTo);
  return url;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let identifier = "";
  let returnTo = "/admin";
  const isDoctorHost = isDoctorSubdomainRequest(request);
  const origin = resolveRequestOrigin(request);
  const loginPath = isDoctorHost ? "/login" : "/doctor-login";
  try {
    assertSameOrigin(request);
    const form = await readForm(request);
    identifier = normalizeIdentifier(String(form.get("identifier") ?? ""));
    const password = String(form.get("password") ?? "");
    returnTo = safeAdminReturnTo(form.get("returnTo"));

    if (!identifier || !password) {
      return NextResponse.redirect(
        doctorLoginUrl("Enter your doctor email or phone and password.", returnTo, origin, loginPath),
        303,
      );
    }

    const ip = clientIp(request);
    const throttleKey = `doctor-login:${identifier}:${ip ?? "unknown"}`;
    const ipThrottleKey = ip ? `doctor-login-ip:${ip}` : null;
    const [activeBlock, throttle, ipThrottle, user] = await withDbRetry(() =>
      Promise.all([
        getActiveIpBlock(ip),
        getLoginThrottle(throttleKey),
        ipThrottleKey
          ? getLoginThrottle(ipThrottleKey)
          : Promise.resolve({ locked: false, retryAfterSeconds: 0 }),
        db.user.findFirst({
          where: identifier.includes("@") ? { email: identifier } : { phone: identifier },
          include: { roles: { where: { role: { status: "ACTIVE" } }, include: { role: true } } },
        }),
      ]),
    );
    if (activeBlock.blocked) {
      return NextResponse.redirect(
        doctorLoginUrl(
          `Your IP address is temporarily blocked. Try again in ${Math.max(1, Math.ceil(activeBlock.retryAfterSeconds / 60))} minute(s).`,
          returnTo,
          origin,
          loginPath,
        ),
        303,
      );
    }
    const effectiveThrottle = throttle.locked ? throttle : ipThrottle;
    if (effectiveThrottle.locked) {
      return NextResponse.redirect(
        doctorLoginUrl(
          `Too many attempts. Try again in ${Math.ceil(effectiveThrottle.retryAfterSeconds / 60)} minute(s).`,
          returnTo,
          origin,
          loginPath,
        ),
        303,
      );
    }

    const passwordValid = await verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
    const hasDoctorRole = Boolean(
      user && !user.isSuperAdmin && user.roles.some(({ role }) => role.code === "DOCTOR"),
    );

    if (user?.isSuperAdmin && passwordValid) {
      return NextResponse.redirect(
        new URL("/super-admin?error=Use+the+dedicated+Super+Admin+sign-in.", appOrigin()),
        303,
      );
    }

    if (
      user &&
      passwordValid &&
      !hasDoctorRole &&
      user.roles.some(({ role }) => role.isAdminRole)
    ) {
      const targetOrigin = adminAppOrigin();
      const adminPath = targetOrigin === appOrigin() ? "/admin-login" : "/login";
      const adminUrl = new URL(adminPath, targetOrigin);
      adminUrl.searchParams.set(
        "error",
        "This portal is for Doctors only. Please sign in via the Admin portal.",
      );
      return NextResponse.redirect(adminUrl, 303);
    }

    if (!user || !passwordValid || !hasDoctorRole) {
      const [result, ipResult, autoBanResult] = await Promise.all([
        recordLoginFailure(throttleKey),
        ipThrottleKey
          ? recordLoginFailure(ipThrottleKey, authConfig.loginIpMaxAttempts)
          : Promise.resolve({ locked: false }),
        ip
          ? recordLoginFailure(
              `doctor-login-autoban:${ip}`,
              IP_RATE_LIMITS.adminLoginIpAutoBlockThreshold,
            )
          : Promise.resolve({ locked: false }),
      ]);
      const agent = userAgent(request);
      const locked = result.locked || ipResult.locked || autoBanResult.locked;
      if ((ipResult.locked || autoBanResult.locked) && ip) {
        await blockIpAddress({
          ip,
          reason: "Repeated failed doctor login attempts (brute-force protection)",
          source: "AUTO",
          userAgent: agent,
        });
      }
      await writeAuditLog({
        action: "LOGIN_FAILED",
        targetType: "DoctorLoginAttempt",
        targetId: hashSensitiveValue(`DOCTOR:${identifier}`),
        metadata: { surface: "DOCTOR", reason: "INVALID_CREDENTIALS_OR_ROLE", locked },
        ipAddress: ip,
        userAgent: agent,
      });
      if (locked) {
        await writeAuditLog({
          action: "ACCOUNT_LOCKED",
          targetType: "DoctorLoginIdentifier",
          targetId: hashSensitiveValue(`DOCTOR:${identifier}`),
          metadata: { surface: "DOCTOR", identifierHashOnly: true, ipScopeLocked: ipResult.locked },
          ipAddress: ip,
          userAgent: agent,
        });
      }

      return NextResponse.redirect(
        doctorLoginUrl(
          "Doctor credentials are incorrect or this account does not have doctor access.",
          returnTo,
          origin,
          loginPath,
        ),
        303,
      );
    }

    if (user.status !== "ACTIVE") {
      return NextResponse.redirect(
        doctorLoginUrl(
          "This doctor account is not active. Contact hospital administration.",
          returnTo,
          origin,
          loginPath,
        ),
        303,
      );
    }

    const agent = userAgent(request);
    const session = await createSession({
      userId: user.id,
      sessionVersion: user.sessionVersion,
      ipAddress: ip,
      userAgent: agent,
      deviceLabel: deviceLabelFromUserAgent(agent),
    });

    const verified = Boolean(user.emailVerifiedAt || user.phoneVerifiedAt);
    const [, , , otpActive] = await Promise.all([
      clearLoginThrottle(throttleKey),
      db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
      writeAuditLog({
        actorId: user.id,
        action: "LOGIN",
        targetType: "Session",
        targetId: session.sessionId,
        ipAddress: ip,
        userAgent: agent,
        metadata: { surface: "DOCTOR" },
      }),
      verified
        ? Promise.resolve(false)
        : isLiveOtpProviderConfigured(user.email ? "EMAIL" : "PHONE"),
    ]);
    const destination =
      authConfig.requireVerifiedContact && otpActive && !verified
        ? `/verify?returnTo=${encodeURIComponent(returnTo)}`
        : returnTo;
    const response = NextResponse.redirect(new URL(destination, origin), 303);
    setSessionCookie(response, session.rawToken, session.expiresAt);
    return response;
  } catch (error) {
    console.error("Doctor login failed", error);
    return NextResponse.redirect(
      doctorLoginUrl(
        "Doctor sign in could not be completed. Please try again.",
        returnTo,
        origin,
        loginPath,
      ),
      303,
    );
  }
}
