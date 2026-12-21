import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, safeReturnTo, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import {
  APPLICATION_SETTINGS_KEY,
  applicationRuntimeSettings,
  saveApplicationRuntimeSettings,
} from "@/lib/settings/runtime";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const fallback = "/admin/settings";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "system.settings.setting.manage")) {
      return appRedirectWithMessage(fallback, "error", "Settings permission is required.");
    }
    const form = await readForm(request);
    const rawMax = Number.parseInt(String(form.get("maxOpenSupportTicketsPerMember") ?? "5"), 10);
    if (!Number.isInteger(rawMax) || rawMax < 1 || rawMax > 50) {
      throw new Error("Maximum open support tickets must be between 1 and 50.");
    }

    const existing = await applicationRuntimeSettings();
    const settings = {
      ...existing,
      memberRegistrationEnabled: String(form.get("memberRegistrationEnabled")) === "true",
      supportTicketsEnabled: String(form.get("supportTicketsEnabled")) === "true",
      wellnessSelfEnrollmentEnabled: String(form.get("wellnessSelfEnrollmentEnabled")) === "true",
      maxOpenSupportTicketsPerMember: rawMax,
    };

    await saveApplicationRuntimeSettings(settings);
    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "SYSTEM",
      targetType: "ApplicationRuntimeSettings",
      targetId: APPLICATION_SETTINGS_KEY,
      metadata: settings,
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    for (const path of ["/admin/settings", "/super-admin/settings", "/register"]) {
      revalidatePath(path);
    }

    const requested = safeReturnTo(String(form.get("returnTo") ?? ""), fallback);
    const returnTo =
      requested.startsWith("/super-admin/settings") && session.user.isSuperAdmin
        ? requested
        : fallback;
    return appRedirectWithMessage(returnTo, "success", "Application settings updated.");
  } catch (error) {
    console.error("Application settings update failed", error);
    return appRedirectWithMessage(
      fallback,
      "error",
      error instanceof Error ? error.message : "Settings could not be updated.",
    );
  }
}
