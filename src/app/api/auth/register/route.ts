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
  normalizeEmail,
  normalizePhone,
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
import { createVerificationChallenge } from "@/lib/auth/verification";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/http/redirect";
import { claimPendingCourseEnrollmentsForUser } from "@/lib/learning/pending-enrollments";
import { isLiveOtpProviderConfigured } from "@/lib/messaging/provider-vault";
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
    const emailRaw = String(form.get("email") ?? "").trim();
    const phoneRaw = String(form.get("phone") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");
    const returnTo = safeMemberReturnTo(form.get("returnTo"));

    if (name.length < 2 || name.length > 100) {
      return redirectWithError(request, "Enter a valid full name.");
    }
    if (!emailRaw && !phoneRaw) {
      return redirectWithError(request, "Enter your mobile number.");
    }

    const email = emailRaw ? normalizeEmail(emailRaw) : null;
    const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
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

    const duplicateConditions: Array<{ email: string } | { phone: string }> = [];
    if (email) duplicateConditions.push({ email });
    if (phone) duplicateConditions.push({ phone });
    const duplicate = await db.user.findFirst({
      where: { OR: duplicateConditions },
      select: { id: true },
    });
    if (duplicate) {
      return redirectWithError(request, "An account already exists with that email or phone number.");
    }

    const memberRole = await db.role.findUnique({ where: { code: "MEMBER" }, select: { id: true } });
    if (!memberRole) throw new Error("MEMBER role has not been seeded.");

    const [emailOtpReady, phoneOtpReady] = await Promise.all([
      email ? isLiveOtpProviderConfigured("EMAIL") : Promise.resolve(false),
      phone ? isLiveOtpProviderConfigured("PHONE") : Promise.resolve(false),
    ]);

    const selectedOtpChannel: "EMAIL" | "PHONE" | null = emailOtpReady
      ? "EMAIL"
      : phoneOtpReady
        ? "PHONE"
        : null;
    const shouldRequireOtp = selectedOtpChannel !== null;

    const now = new Date();
    const user = await db.user.create({
      data: {
        name,
        email,
        phone,
        emailVerifiedAt: !shouldRequireOtp && email ? now : null,
        phoneVerifiedAt: !shouldRequireOtp && phone ? now : null,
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

    if (!shouldRequireOtp) {
      await writeAuditLog({
        actorId: user.id,
        action: "REGISTER",
        targetType: "User",
        targetId: user.id,
        ipAddress: ip,
        userAgent: agent,
        metadata: { autoVerified: true, reason: "NO_OTP_PROVIDER_CONFIGURED" },
      });

      const response = NextResponse.redirect(appUrl(returnTo), 303);
      setSessionCookie(response, session.rawToken, session.expiresAt);
      return response;
    }

    const target = selectedOtpChannel === "EMAIL" ? email : phone;
    if (!target) throw new Error("Verification target is missing.");

    let deliveryFailed = false;
    try {
      await createVerificationChallenge({
        userId: user.id,
        target,
        channel: selectedOtpChannel,
        purpose: selectedOtpChannel === "EMAIL" ? "EMAIL_VERIFY" : "PHONE_VERIFY",
      });
    } catch (error) {
      deliveryFailed = true;
      console.error("Initial verification delivery failed", error);
    }

    await writeAuditLog({
      actorId: user.id,
      action: "REGISTER",
      targetType: "User",
      targetId: user.id,
      ipAddress: ip,
      userAgent: agent,
      metadata: { verificationChannel: selectedOtpChannel, autoVerified: false },
    });

    const url = appUrl("/verify");
    if (deliveryFailed) {
      url.searchParams.set(
        "error",
        "Your account was created, but the verification message could not be delivered. Use resend after checking delivery settings.",
      );
    } else {
      url.searchParams.set("sent", selectedOtpChannel.toLowerCase());
    }
    url.searchParams.set("channel", selectedOtpChannel.toLowerCase());
    url.searchParams.set("returnTo", returnTo);
    const response = NextResponse.redirect(url, 303);
    setSessionCookie(response, session.rawToken, session.expiresAt);
    return response;
  } catch (error) {
    console.error("Registration failed", error);
    return redirectWithError(request, "Registration could not be completed. Please try again.");
  }
}
