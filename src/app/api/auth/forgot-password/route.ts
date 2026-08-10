import { after, NextRequest, NextResponse } from "next/server";
import { authDeliveryAvailable } from "@/lib/auth/delivery";
import { normalizeIdentifier } from "@/lib/auth/normalize";
import { assertSameOrigin, clientIp, readForm } from "@/lib/auth/request";
import { getLoginThrottle, recordLoginFailure } from "@/lib/auth/throttle";
import {
  createVerificationChallenge,
  VerificationCooldownError,
} from "@/lib/auth/verification";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/http/redirect";

function recoverySurface(value: FormDataEntryValue | null): "member" | "admin" {
  return value === "admin" ? "admin" : "member";
}

function recoveryDestination(surface: "member" | "admin", identifier: string): URL {
  const url = appUrl(surface === "admin" ? "/admin-reset-password" : "/reset-password");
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

  try {
    assertSameOrigin(request);
    const form = await readForm(request);
    identifier = normalizeIdentifier(String(form.get("identifier") ?? ""));
    surface = recoverySurface(form.get("surface"));
    const requestedChannel = identifier.includes("@") ? "EMAIL" : "PHONE";

    if (identifier && !authDeliveryAvailable(requestedChannel)) {
      const url = appUrl(surface === "admin" ? "/admin-forgot-password" : "/forgot-password");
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

  return NextResponse.redirect(recoveryDestination(surface, identifier), 303);
}
