import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, safeReturnTo, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import {
  clearNavigationVisibility,
  setNavigationVisibility,
  type ConfigurableNavigationSurface,
} from "@/lib/navigation/runtime";

const SURFACES = ["PUBLIC_SITE", "USER_DASHBOARD", "ADMIN_PANEL"] as const;

export async function POST(request: NextRequest): Promise<NextResponse> {
  const fallback = "/super-admin/control/navigation";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session?.user.isSuperAdmin) return appRedirectWithMessage("/super-admin", "error", "Owner access is required.");
    const form = await readForm(request);
    const surfaceRaw = String(form.get("surface") ?? "");
    if (!SURFACES.includes(surfaceRaw as (typeof SURFACES)[number])) throw new Error("Navigation surface is invalid.");
    const surface = surfaceRaw as ConfigurableNavigationSurface;
    const action = String(form.get("action") ?? "toggle");
    const returnTo = safeReturnTo(String(form.get("returnTo") ?? ""), fallback);
    if (!returnTo.startsWith("/super-admin/control/")) throw new Error("Return path is invalid.");

    if (action === "show-all") {
      const restored = await clearNavigationVisibility(surface);
      await writeAuditLog({
        actorId: session.user.id,
        action: "UPDATE",
        department: "SYSTEM",
        targetType: "NavigationVisibility",
        targetId: `${surface}:*`,
        metadata: { action: "show-all", restored },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });
      revalidatePath("/", "layout");
      return appRedirectWithMessage(returnTo, "success", "All hidden navigation items restored.");
    }

    const href = String(form.get("href") ?? "").trim();
    const visible = String(form.get("visible")) === "true";
    await setNavigationVisibility(surface, href, visible);
    await writeAuditLog({ actorId: session.user.id, action: "UPDATE", department: "SYSTEM", targetType: "NavigationVisibility", targetId: `${surface}:${href}`, metadata: { visible }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    revalidatePath("/", "layout");
    return appRedirectWithMessage(returnTo, "success", `Navigation item ${visible ? "shown" : "hidden"}.`);
  } catch (error) {
    console.error("Navigation visibility update failed", error);
    return appRedirectWithMessage(fallback, "error", error instanceof Error ? error.message : "Navigation could not be updated.");
  }
}
