import { after, NextRequest, NextResponse } from "next/server";
import { authDeliveryAvailable } from "@/lib/auth/delivery";
import { resolveRequestOrigin } from "@/lib/auth/hosts";
import { enforceIpRateLimit, IP_RATE_LIMITS } from "@/lib/auth/ip-guard";
import { normalizeIdentifier } from "@/lib/auth/normalize";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getLoginThrottle, recordLoginFailure } from "@/lib/auth/throttle";
import {
  createVerificationChallenge,
  VerificationCooldownError,
} from "@/lib/auth/verification";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/http/redirect";
import { isLiveOtpProviderConfigured } from "@/lib/messaging/provider-vault";

function recoverySurface(value: FormDataEntryValue | null): "member" | "admin" {
  return value === "admin" ? "admin" : "member";
}

function recoveryDestination(surface: "member" | "admin", identifier: string, baseOrigin: string): URL {
  const url = appUrl(surface === "admin" ? "/admin-reset-password" : "/reset-password", baseOrigin);
  if (identifier) url.searchParams.set("identifier", identifier);
  url.searchParams.set("sent", "1");
  return url;
}

async function deliverPasswordReset(input: {
  identifier: string;
  surface: "member" | "admin";
  throttleKey: string;
}): Promise<void> {
  try {
    const throttle = await getLoginThrottle(input.throttleKey);
    if (throttle.locked) return;

    await recordLoginFailure(input.throttleKey);
    const user = await db.user.findFirst({
      where: input.identifier.includes("@") ? { email: input.identifier } : { phone: input.identifier },
      select: { id: true, email: true, phone: true, status: true, isSuperAdmin: true },
    });
    if (!user || user.status !== "ACTIVE" || user.isSuperAdmin) return;

    const channel = input.identifier.includes("@") ? "EMAIL" : "PHONE";
    const target = channel === "EMAIL" ? user.email : user.phone;
    if (!target) return;

    try {
      await createVerificationChallenge({
        userId: user.id,
        target,
        channel,
        purpose: "PASSWORD_RESET",
        recoverySurface: input.surface,
      });
    } catch (error) {
      if (!(error instanceof VerificationCooldownError)) throw error;
    }
  } catch (error) {
    console.error("Deferred password reset delivery failed", error);
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let identifier = "";
  let surface: "member" | "admin" = "member";
  const origin = resolveRequestOrigin(request);

  try {
    assertSameOrigin(request);
    const ip = clientIp(request);
    const agent = userAgent(request);
    const form = await readForm(request);
    identifier = normalizeIdentifier(String(form.get("identifier") ?? ""));
    surface = recoverySurface(form.get("surface"));
    const rateLimit = await enforceIpRateLimit({
      ip,
      bucket: "recovery",
      maxAttempts: IP_RATE_LIMITS.recoveryMaxPerWindow,
      blockReason: "Excessive password recovery requests",
      userAgent: agent,
    });
    if (!rateLimit.allowed) {
      const url = appUrl(surface === "admin" ? "/admin-forgot-password" : "/forgot-password", origin);
      url.searchParams.set(
        "error",
        `Too many requests. Blocked for ${Math.max(1, Math.ceil(rateLimit.retryAfterSeconds / 60))} minute(s).`,
      );
      return NextResponse.redirect(url, 303);
    }
    const requestedChannel = identifier.includes("@") ? "EMAIL" : "PHONE";
    const channelReady = identifier
      ? (await isLiveOtpProviderConfigured(requestedChannel)) || authDeliveryAvailable(requestedChannel)
      : false;

    if (identifier && !channelReady) {
      const url = appUrl(surface === "admin" ? "/admin-forgot-password" : "/forgot-password", origin);
      url.searchParams.set(
        "error",
        requestedChannel === "PHONE"
          ? "Phone password recovery is not configured. Use your email address or contact support."
          : "Email password recovery is temporarily unavailable. Contact support.",
      );
      return NextResponse.redirect(url, 303);
    }

    if (identifier) {
      const throttleKey = `recovery:${identifier}:${clientIp(request) ?? "unknown"}`;
      after(() => deliverPasswordReset({ identifier, surface, throttleKey }));
    }
  } catch (error) {
    console.error("Password reset request failed", error);
  }

  return NextResponse.redirect(recoveryDestination(surface, identifier, origin), 303);
}
