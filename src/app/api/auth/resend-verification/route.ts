import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { authDeliveryAvailable } from "@/lib/auth/delivery";
import { enforceIpRateLimit, IP_RATE_LIMITS } from "@/lib/auth/ip-guard";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import {
  createVerificationChallenge,
  VerificationCooldownError,
} from "@/lib/auth/verification";
import { appUrl } from "@/lib/http/redirect";
import { isLiveOtpProviderConfigured } from "@/lib/messaging/provider-vault";

export async function POST(request: NextRequest): Promise<NextResponse> {
  let selectedChannel: "email" | "phone" = "email";
  try {
    assertSameOrigin(request);
    const ip = clientIp(request);
    const agent = userAgent(request);
    const rateLimit = await enforceIpRateLimit({
      ip,
      bucket: "resend",
      maxAttempts: IP_RATE_LIMITS.resendMaxPerWindow,
      blockReason: "Excessive OTP resend attempts",
      userAgent: agent,
    });
    if (!rateLimit.allowed) {
      const url = appUrl("/verify");
      url.searchParams.set(
        "error",
        `Too many resend requests. Blocked for ${Math.max(1, Math.ceil(rateLimit.retryAfterSeconds / 60))} minute(s).`,
      );
      return NextResponse.redirect(url, 303);
    }
    const form = await readForm(request);
    const requestedChannel = String(form.get("channel") ?? "");
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.redirect(
        appUrl("/login?error=Sign+in+to+request+a+new+code."),
        303,
      );
    }

    const phoneReady = (await isLiveOtpProviderConfigured("PHONE")) || authDeliveryAvailable("PHONE");
    const emailReady = (await isLiveOtpProviderConfigured("EMAIL")) || authDeliveryAvailable("EMAIL");

    const { user } = session;
    if (requestedChannel === "phone" && user.phone && !user.phoneVerifiedAt) {
      selectedChannel = "phone";
      if (!phoneReady) {
        const url = appUrl("/verify");
        url.searchParams.set("error", "Phone verification delivery is not configured. Use email verification or contact support.");
        url.searchParams.set("channel", selectedChannel);
        return NextResponse.redirect(url, 303);
      }
      await createVerificationChallenge({
        userId: user.id,
        target: user.phone,
        channel: "PHONE",
        purpose: "PHONE_VERIFY",
      });
    } else if (requestedChannel === "email" && user.email && !user.emailVerifiedAt) {
      selectedChannel = "email";
      if (!emailReady) throw new Error("Email verification delivery is not configured.");
      await createVerificationChallenge({
        userId: user.id,
        target: user.email,
        channel: "EMAIL",
        purpose: "EMAIL_VERIFY",
      });
    } else if (user.email && !user.emailVerifiedAt) {
      selectedChannel = "email";
      if (!emailReady) throw new Error("Email verification delivery is not configured.");
      await createVerificationChallenge({
        userId: user.id,
        target: user.email,
        channel: "EMAIL",
        purpose: "EMAIL_VERIFY",
      });
    } else if (user.phone && !user.phoneVerifiedAt) {
      selectedChannel = "phone";
      if (!phoneReady) throw new Error("Phone verification delivery is not configured.");
      await createVerificationChallenge({
        userId: user.id,
        target: user.phone,
        channel: "PHONE",
        purpose: "PHONE_VERIFY",
      });
    } else {
      return NextResponse.redirect(appUrl("/verify?success=Already+verified."), 303);
    }

    await writeAuditLog({
      actorId: user.id,
      action: "CREATE",
      targetType: "VerificationChallenge",
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    const url = appUrl("/verify");
    url.searchParams.set("success", "A new verification code was sent.");
    url.searchParams.set("channel", selectedChannel);
    return NextResponse.redirect(url, 303);
  } catch (error) {
    if (error instanceof VerificationCooldownError) {
      const url = appUrl("/verify");
      url.searchParams.set(
        "error",
        `Wait ${error.retryAfterSeconds} seconds before requesting another code.`,
      );
      url.searchParams.set("channel", selectedChannel);
      return NextResponse.redirect(url, 303);
    }
    console.error("Resend verification failed", error);
    const url = appUrl("/verify");
    url.searchParams.set("error", "Could not send a new code.");
    url.searchParams.set("channel", selectedChannel);
    return NextResponse.redirect(url, 303);
  }
}
