import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { authConfig } from "@/lib/auth/config";
import { verifyPassword } from "@/lib/auth/crypto";
import { normalizeIdentifier } from "@/lib/auth/normalize";
import { assertSameOrigin, clientIp, deviceLabelFromUserAgent, readForm, safeReturnTo, userAgent } from "@/lib/auth/request";
import { createSession, setSessionCookie } from "@/lib/auth/session";
import { clearLoginThrottle, getLoginThrottle, recordLoginFailure } from "@/lib/auth/throttle";
import { db } from "@/lib/db";

const DUMMY_PASSWORD_HASH = "scrypt$32768$8$1$QNj8VGIqGMiHL_lR0fcfLw$gA-AoPtgVGRvQIHwygwwoVxicey2dQDzAy60QDBOF0d4pqUMmWtNzqT_QSrkSoEMd9IkZ68hWm0mJ6JTfjckcQ";

function loginUrl(request: NextRequest, error: string, returnTo: string): URL {
  const url = new URL("/login", request.url);
  url.searchParams.set("error", error);
  url.searchParams.set("returnTo", returnTo);
  return url;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let identifier = "";
  let returnTo = "/dashboard";
  try {
    assertSameOrigin(request);
    const form = await readForm(request);
    identifier = normalizeIdentifier(String(form.get("identifier") ?? ""));
    const password = String(form.get("password") ?? "");
    returnTo = safeReturnTo(form.get("returnTo"));
    if (!identifier || !password) return NextResponse.redirect(loginUrl(request, "Enter your email or phone and password.", returnTo), 303);

    const ip = clientIp(request);
    const throttleKey = `login:${identifier}:${ip ?? "unknown"}`;
    const throttle = await getLoginThrottle(throttleKey);
    if (throttle.locked) {
      return NextResponse.redirect(loginUrl(request, `Too many attempts. Try again in ${Math.ceil(throttle.retryAfterSeconds / 60)} minute(s).`, returnTo), 303);
    }

    const user = await db.user.findFirst({
      where: identifier.includes("@") ? { email: identifier } : { phone: identifier },
      include: { roles: { where: { role: { status: "ACTIVE" } }, include: { role: true } } },
    });
    const passwordValid = await verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

    if (!user || !passwordValid) {
      const result = await recordLoginFailure(throttleKey);
      if (result.locked) {
        await writeAuditLog({
          action: "ACCOUNT_LOCKED",
          targetType: "LoginIdentifier",
          metadata: { identifierHashOnly: true },
          ipAddress: clientIp(request),
          userAgent: userAgent(request),
        });
      }
      return NextResponse.redirect(loginUrl(request, "Email/phone or password is incorrect.", returnTo), 303);
    }

    if (user.status !== "ACTIVE") {
      return NextResponse.redirect(loginUrl(request, "This account is not active. Contact support.", returnTo), 303);
    }

    if (user.isSuperAdmin) {
      return NextResponse.redirect(
        new URL("/super-admin?error=Use+the+dedicated+Super+Admin+sign-in.", request.url),
        303,
      );
    }

    await clearLoginThrottle(throttleKey);
    const agent = userAgent(request);
    const session = await createSession({
      userId: user.id,
      sessionVersion: user.sessionVersion,
      ipAddress: ip,
      userAgent: agent,
      deviceLabel: deviceLabelFromUserAgent(agent),
    });
    await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await writeAuditLog({ actorId: user.id, action: "LOGIN", targetType: "Session", targetId: session.sessionId, ipAddress: ip, userAgent: agent });

    const verified = Boolean(user.emailVerifiedAt || user.phoneVerifiedAt);
    const isAdmin = user.isSuperAdmin || user.roles.some(({ role }) => role.isAdminRole);
    const destination = authConfig.requireVerifiedContact && !verified
      ? "/verify"
      : returnTo !== "/dashboard"
        ? returnTo
        : user.isSuperAdmin
          ? "/super-admin"
          : isAdmin
            ? "/admin"
            : "/dashboard";
    const response = NextResponse.redirect(new URL(destination, request.url), 303);
    setSessionCookie(response, session.rawToken, session.expiresAt);
    return response;
  } catch (error) {
    console.error("Login failed", error);
    return NextResponse.redirect(loginUrl(request, "Sign in could not be completed. Please try again.", returnTo), 303);
  }
}
