import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { hashPassword } from "@/lib/auth/crypto";
import {
  blockIpAddress,
  enforceIpRateLimit,
  getActiveIpBlock,
  IP_RATE_LIMITS,
  isBotHoneypotTriggered,
} from "@/lib/auth/ip-guard";
import {
  isValidBangladeshPhone,
  isValidEmail,
  isValidUsername,
  normalizeEmail,
  normalizePhone,
  normalizeUsername,
  validatePassword,
} from "@/lib/auth/normalize";
import {
  assertSameOrigin,
  clientIp,
  deviceLabelFromUserAgent,
  readForm,
  safeMemberReturnTo,
  userAgent,
} from "@/lib/auth/request";
import { createSession, setSessionCookie } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/http/redirect";
import { claimPendingCourseEnrollmentsForUser } from "@/lib/learning/pending-enrollments";
import { applicationRuntimeSettings } from "@/lib/settings/runtime";

function redirectWithError(request: NextRequest, message: string): NextResponse {
  const url = appUrl("/register");
  url.searchParams.set("error", message);
  return NextResponse.redirect(url, 303);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const ip = clientIp(request);
    const agent = userAgent(request);

    const activeBlock = await getActiveIpBlock(ip);
    if (activeBlock.blocked) {
      const minutes = Math.max(1, Math.ceil(activeBlock.retryAfterSeconds / 60));
      return redirectWithError(
        request,
        `Too many requests. Your IP address is temporarily blocked for ${minutes} minute(s).`,
      );
    }

    const runtimeSettings = await applicationRuntimeSettings();
    if (!runtimeSettings.memberRegistrationEnabled) {
      return redirectWithError(request, "New member registration is currently disabled.");
    }

    const form = await readForm(request);

    // Silent honeypot trap to block automated registration bots
    if (isBotHoneypotTriggered(form.get("website"))) {
      await blockIpAddress({
        ip,
        reason: "Bot honeypot triggered on registration",
        source: "AUTO",
        durationMinutes: 1440,
        userAgent: agent,
      });
      return redirectWithError(request, "Registration could not be completed. Please try again.");
    }

    const rateLimit = await enforceIpRateLimit({
      ip,
      bucket: "register",
      maxAttempts: IP_RATE_LIMITS.registerMaxPerWindow,
      blockReason: "Automated or excessive registration attempts",
      userAgent: agent,
    });
    if (!rateLimit.allowed) {
      const minutes = Math.max(1, Math.ceil(rateLimit.retryAfterSeconds / 60));
      return redirectWithError(
        request,
        `Too many registration attempts from your IP. Blocked for ${minutes} minute(s).`,
      );
    }

    const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
    const usernameRaw = String(form.get("username") ?? "").trim();
    const emailRaw = String(form.get("email") ?? "").trim();
    const phoneRaw = String(form.get("phone") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");
    const returnTo = safeMemberReturnTo(form.get("returnTo"));

    if (name.length < 2 || name.length > 100) {
      return redirectWithError(request, "Enter a valid full name.");
    }
    if (!emailRaw && !usernameRaw && !phoneRaw) {
      return redirectWithError(request, "Enter an email address or username.");
    }

    const username = usernameRaw ? normalizeUsername(usernameRaw) : null;
    const email = emailRaw ? normalizeEmail(emailRaw) : null;
    const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
    if (username && !isValidUsername(username)) {
      return redirectWithError(
        request,
        "Username must be 2–40 characters using letters, numbers, dots, underscores, or hyphens.",
      );
    }
    if (email && !isValidEmail(email)) {
      return redirectWithError(request, "Enter a valid email address.");
    }
    if (phone && !isValidBangladeshPhone(phone)) {
      return redirectWithError(request, "Enter a valid Bangladesh mobile number.");
    }

    const passwordError = validatePassword(password);
    if (passwordError) return redirectWithError(request, passwordError);
    if (password !== confirmPassword) {
      return redirectWithError(request, "Passwords do not match.");
    }

    const duplicateConditions: Array<{ username: string } | { email: string } | { phone: string }> = [];
    if (username) duplicateConditions.push({ username });
    if (email) duplicateConditions.push({ email });
    if (phone) duplicateConditions.push({ phone });
    const duplicate = await db.user.findFirst({
      where: { OR: duplicateConditions },
      select: { id: true },
    });
    if (duplicate) {
      return redirectWithError(request, "An account already exists with that email, username, or phone number.");
    }

    const memberRole = await db.role.findUnique({ where: { code: "MEMBER" }, select: { id: true } });
    if (!memberRole) throw new Error("MEMBER role has not been seeded.");

    const now = new Date();
    const user = await db.user.create({
      data: {
        name,
        username,
        email,
        phone,
        emailVerifiedAt: email ? now : null,
        phoneVerifiedAt: phone ? now : null,
        passwordHash: await hashPassword(password),
        passwordChangedAt: now,
        roles: { create: { roleId: memberRole.id, dataScope: "OWN" } },
      },
      select: { id: true, sessionVersion: true },
    });

    if (email) {
      await claimPendingCourseEnrollmentsForUser({ userId: user.id, email }).catch((err) => {
        console.error("Claim pending enrollments on register failed", err);
      });
    }

    const session = await createSession({
      userId: user.id,
      sessionVersion: user.sessionVersion,
      ipAddress: ip,
      userAgent: agent,
      deviceLabel: deviceLabelFromUserAgent(agent),
    });

    await writeAuditLog({
      actorId: user.id,
      action: "REGISTER",
      targetType: "User",
      targetId: user.id,
      ipAddress: ip,
      userAgent: agent,
      metadata: { autoVerified: true, reason: "DIRECT_LOGIN_ENABLED" },
    });

    const response = NextResponse.redirect(appUrl(returnTo), 303);
    setSessionCookie(response, session.rawToken, session.expiresAt);
    return response;
  } catch (error) {
    console.error("Registration failed", error);
    return redirectWithError(request, "Registration could not be completed. Please try again.");
  }
}
