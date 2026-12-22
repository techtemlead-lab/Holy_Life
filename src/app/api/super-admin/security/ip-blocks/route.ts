import { NextRequest, NextResponse } from "next/server";
import { appOrigin } from "@/lib/auth/config";
import {
  blockIpAddress,
  isValidIpFormat,
  normalizeIpAddress,
  unblockIpAddress,
} from "@/lib/auth/ip-guard";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";

function securityRedirect(key: "success" | "error", message: string): NextResponse {
  const url = new URL("/super-admin/security", appOrigin());
  url.searchParams.set(key, message);
  return NextResponse.redirect(url, 303);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !session.user.isSuperAdmin) {
      return securityRedirect("error", "Super Admin access required.");
    }

    const form = await readForm(request);
    const action = String(form.get("action") ?? "").trim();

    if (action === "block") {
      const rawIp = String(form.get("ipAddress") ?? "").trim();
      const reason =
        String(form.get("reason") ?? "").trim().slice(0, 300) ||
        "Manually blocked by Super Admin";
      const durationRaw = String(form.get("durationMinutes") ?? "1440").trim();
      const durationMinutes =
        durationRaw === "permanent"
          ? null
          : Number.parseInt(durationRaw, 10) > 0
            ? Number.parseInt(durationRaw, 10)
            : 1440;

      if (!isValidIpFormat(rawIp)) {
        return securityRedirect("error", "Enter a valid IPv4 or IPv6 address.");
      }

      const callerIp = normalizeIpAddress(clientIp(request));
      const targetIp = normalizeIpAddress(rawIp);
      if (callerIp && targetIp && callerIp === targetIp) {
        return securityRedirect(
          "error",
          "You cannot block your own current IP address from this panel.",
        );
      }

      await blockIpAddress({
        ip: rawIp,
        reason,
        source: "MANUAL",
        durationMinutes,
        blockedById: session.user.id,
        userAgent: userAgent(request),
      });

      return securityRedirect(
        "success",
        `IP ${targetIp ?? rawIp} blocked${durationMinutes === null ? " permanently" : ` for ${durationMinutes} minute(s)`}.`,
      );
    }

    if (action === "unblock") {
      const id = String(form.get("id") ?? "").trim();
      if (!id) return securityRedirect("error", "Blocked IP identifier is required.");
      const removed = await unblockIpAddress(id, session.user.id);
      if (!removed) return securityRedirect("error", "Blocked IP entry was not found.");
      return securityRedirect("success", "IP address unblocked and rate limits reset.");
    }

    return securityRedirect("error", "Unsupported IP security action.");
  } catch (error) {
    console.error("IP block management error", error);
    return securityRedirect(
      "error",
      error instanceof Error ? error.message : "Could not update IP block list.",
    );
  }
}
