import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { hashPassword } from "@/lib/auth/crypto";
import { resolveRequestOrigin } from "@/lib/auth/hosts";
import { normalizeIdentifier, validatePassword } from "@/lib/auth/normalize";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { consumeChallenge } from "@/lib/auth/verification";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/http/redirect";

function recoverySurface(value: FormDataEntryValue | null): "member" | "admin" {
  return value === "admin" ? "admin" : "member";
}

function resetUrl(surface: "member" | "admin", token: string, error: string, identifier = "", baseOrigin?: string): URL {
  const url = appUrl(surface === "admin" ? "/admin-reset-password" : "/reset-password", baseOrigin);
  if (token) url.searchParams.set("token", token);
  if (identifier && !token) url.searchParams.set("identifier", identifier);
  url.searchParams.set("error", error);
  return url;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let surface: "member" | "admin" = "member";
  let token = "";
  let identifier = "";
  const origin = resolveRequestOrigin(request);
  try {
    assertSameOrigin(request);
    const form = await readForm(request);
    surface = recoverySurface(form.get("surface"));
    token = String(form.get("token") ?? "").trim();
    identifier = normalizeIdentifier(String(form.get("identifier") ?? ""));
    const code = String(form.get("code") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");

    if (!token && (!identifier || !/^\d{6}$/.test(code))) {
      return NextResponse.redirect(
        resetUrl(surface, token, "Enter your email/phone and the 6-digit reset code.", identifier, origin),
        303,
      );
    }
    const passwordError = validatePassword(password);
    if (passwordError) return NextResponse.redirect(resetUrl(surface, token, passwordError, identifier, origin), 303);
    if (password !== confirmPassword) {
      return NextResponse.redirect(resetUrl(surface, token, "Passwords do not match.", identifier, origin), 303);
    }

    let userId: string | null = null;
    if (!token) {
      const user = await db.user.findFirst({
        where: identifier.includes("@") ? { email: identifier } : { phone: identifier },
        select: { id: true },
      });
      userId = user?.id ?? null;
    }

    const consumed = await consumeChallenge({
      token: token || null,
      code: token ? null : code,
      userId,
      purpose: "PASSWORD_RESET",
    });
    if (!consumed?.userId) {
      return NextResponse.redirect(
        resetUrl(surface, token, "Reset link or code is invalid, expired, or has too many attempts.", identifier, origin),
        303,
      );
    }

    const targetUser = await db.user.findUnique({
      where: { id: consumed.userId },
      include: { roles: { where: { role: { status: "ACTIVE" } }, include: { role: true } } },
    });
    if (!targetUser || targetUser.status !== "ACTIVE") {
      return NextResponse.redirect(
        resetUrl(surface, token, "This account is not active. Contact support.", identifier, origin),
        303,
      );
    }
    if (targetUser.isSuperAdmin) {
      return NextResponse.redirect(
        resetUrl(surface, token, "Super Admin credentials are managed from the server environment.", identifier, origin),
        303,
      );
    }

    const now = new Date();
    const passwordHash = await hashPassword(password);
    await db.$transaction([
      db.user.update({
        where: { id: consumed.userId },
        data: {
          passwordHash,
          passwordChangedAt: now,
          sessionVersion: { increment: 1 },
        },
      }),
      db.session.updateMany({
        where: { userId: consumed.userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    await writeAuditLog({
      actorId: consumed.userId,
      action: "PASSWORD_CHANGE",
      targetType: "User",
      targetId: consumed.userId,
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    const hasAdminRole = targetUser.roles.some(({ role }) => role.isAdminRole);
    const destination = hasAdminRole ? "/admin-login" : "/login";
    const url = appUrl(destination, origin);
    url.searchParams.set("success", "Password updated. Sign in with your new password.");
    return NextResponse.redirect(url, 303);
  } catch (error) {
    console.error("Password reset failed", error);
    return NextResponse.redirect(
      resetUrl(surface, token, "Password reset could not be completed.", identifier, origin),
      303,
    );
  }
}
