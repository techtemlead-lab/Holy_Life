import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, safeReturnTo, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import {
  APPLICATION_SETTINGS_KEY,
  applicationRuntimeSettings,
  DEFAULT_APPLICATION_SETTINGS,
  sanitizeBannerHref,
  sanitizeBannerTone,
  saveApplicationRuntimeSettings,
  type ApplicationRuntimeSettings,
} from "@/lib/settings/runtime";

function safeSettingsReturnTo(raw: string, fallback: string): string {
  const candidate = safeReturnTo(raw, fallback);
  return candidate.startsWith("/super-admin/settings") ? candidate : fallback;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const fallback = "/super-admin/settings";
  let returnTo = fallback;

  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !session.user.isSuperAdmin) {
      return appRedirectWithMessage(fallback, "error", "Super Admin access is required.");
    }

    const form = await readForm(request);
    const section = String(form.get("section") ?? "features").trim();
    const defaultTab =
      section === "banner" ? `${fallback}?tab=banner` : `${fallback}?tab=features`;
    returnTo = safeSettingsReturnTo(String(form.get("returnTo") ?? ""), defaultTab);

    const existing = await applicationRuntimeSettings();
    let next: ApplicationRuntimeSettings;
    let successMessage = "Global settings updated.";

    if (section === "reset") {
      next = { ...DEFAULT_APPLICATION_SETTINGS };
      successMessage = "All global runtime switches reset to safe defaults.";
    } else if (section === "banner") {
      const enabled = String(form.get("announcementBannerEnabled")) === "true";
      const text = String(form.get("announcementBannerText") ?? "").trim().slice(0, 240);
      const tone = sanitizeBannerTone(form.get("announcementBannerTone"));
      const ctaLabel = String(form.get("announcementBannerCtaLabel") ?? "").trim().slice(0, 40);
      const rawHref = String(form.get("announcementBannerCtaHref") ?? "").trim();
      const ctaHref = sanitizeBannerHref(rawHref);

      if (enabled && !text) {
        return appRedirectWithMessage(
          `${fallback}?tab=banner`,
          "error",
          "Enter an announcement message before enabling the public banner.",
        );
      }
      if (rawHref && !ctaHref) {
        return appRedirectWithMessage(
          `${fallback}?tab=banner`,
          "error",
          "Banner link must be a relative path starting with / (for example /appointment).",
        );
      }

      next = {
        ...existing,
        announcementBannerEnabled: enabled,
        announcementBannerText: text,
        announcementBannerTone: tone,
        announcementBannerCtaLabel: ctaLabel,
        announcementBannerCtaHref: ctaHref,
      };
      successMessage = enabled
        ? "Public announcement banner saved and published."
        : "Public announcement banner saved (currently hidden).";
    } else if (section === "features") {
      const rawMax = Number.parseInt(
        String(form.get("maxOpenSupportTicketsPerMember") ?? existing.maxOpenSupportTicketsPerMember),
        10,
      );
      if (!Number.isInteger(rawMax) || rawMax < 1 || rawMax > 50) {
        return appRedirectWithMessage(
          `${fallback}?tab=features`,
          "error",
          "Maximum open support tickets per member must be between 1 and 50.",
        );
      }

      next = {
        ...existing,
        memberRegistrationEnabled: String(form.get("memberRegistrationEnabled")) === "true",
        supportTicketsEnabled: String(form.get("supportTicketsEnabled")) === "true",
        wellnessSelfEnrollmentEnabled: String(form.get("wellnessSelfEnrollmentEnabled")) === "true",
        publicAppointmentsEnabled: String(form.get("publicAppointmentsEnabled")) === "true",
        storeCheckoutEnabled: String(form.get("storeCheckoutEnabled")) === "true",
        courseEnrollmentEnabled: String(form.get("courseEnrollmentEnabled")) === "true",
        maxOpenSupportTicketsPerMember: rawMax,
      };
      successMessage = "Global feature switches saved and enforced server-side.";
    } else {
      return appRedirectWithMessage(fallback, "error", "Unknown settings section.");
    }

    await saveApplicationRuntimeSettings(next);
    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "SYSTEM",
      targetType: "ApplicationRuntimeSettings",
      targetId: APPLICATION_SETTINGS_KEY,
      metadata: {
        section,
        memberRegistrationEnabled: next.memberRegistrationEnabled,
        supportTicketsEnabled: next.supportTicketsEnabled,
        wellnessSelfEnrollmentEnabled: next.wellnessSelfEnrollmentEnabled,
        publicAppointmentsEnabled: next.publicAppointmentsEnabled,
        storeCheckoutEnabled: next.storeCheckoutEnabled,
        courseEnrollmentEnabled: next.courseEnrollmentEnabled,
        maxOpenSupportTicketsPerMember: next.maxOpenSupportTicketsPerMember,
        announcementBannerEnabled: next.announcementBannerEnabled,
        announcementBannerTone: next.announcementBannerTone,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    for (const path of ["/", "/super-admin/settings", "/admin/settings", "/register", "/appointment", "/checkout", "/courses"]) {
      revalidatePath(path);
    }
    return appRedirectWithMessage(returnTo, "success", successMessage);
  } catch (error) {
    console.error("Super Admin settings update failed", error);
    return appRedirectWithMessage(
      returnTo,
      "error",
      error instanceof Error ? error.message : "Global settings could not be updated.",
    );
  }
}
