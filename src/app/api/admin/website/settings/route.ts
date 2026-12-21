import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { revalidatePath } from "next/cache";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, safeReturnTo, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { cmsRedirect, formString } from "@/lib/cms/api";
import { DEFAULT_WEBSITE_BRANDING } from "@/lib/cms/defaults";
import { db } from "@/lib/db";
import { normalizeWhatsAppPhone } from "@/lib/messaging/whatsapp";

const ALLOWED_MAP_HOSTS = ["google.com", "maps.google.com", "openstreetmap.org"];

function isValidMapEmbedUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_MAP_HOSTS.some((candidate) => host === candidate || host.endsWith(`.${candidate}`));
  } catch {
    return false;
  }
}

function isValidLogoUrl(raw: string): boolean {
  if (raw.startsWith("/") && !raw.startsWith("//")) return true;
  try {
    return new URL(raw).protocol === "https:";
  } catch {
    return false;
  }
}

function resolveBrandReturnTo(raw: string, isSuperAdmin: boolean): string {
  const fallback = "/admin/website/settings";
  if (!raw) return fallback;
  const candidate = safeReturnTo(raw, fallback);
  if (isSuperAdmin && candidate.startsWith("/super-admin/settings")) return candidate;
  if (candidate.startsWith("/admin/website/settings")) return candidate;
  return fallback;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let redirectPath = "/admin/website/settings";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "website.cms.content.edit")) {
      return cmsRedirect(request, redirectPath, "error", "Website edit permission is required.");
    }
    const form = await readForm(request);
    redirectPath = resolveBrandReturnTo(String(form.get("returnTo") ?? ""), session.user.isSuperAdmin);
    const whatsappRaw = formString(form, "whatsappNumber", 40);
    if (whatsappRaw && !normalizeWhatsAppPhone(whatsappRaw)) {
      return cmsRedirect(request, redirectPath, "error", "Enter a valid WhatsApp phone number (e.g. +88017XXXXXXXX).");
    }
    const mapEmbedRaw = formString(form, "mapEmbedUrl", 600);
    if (mapEmbedRaw && !isValidMapEmbedUrl(mapEmbedRaw)) {
      return cmsRedirect(request, redirectPath, "error", "Map embed URL must be an HTTPS Google Maps or OpenStreetMap URL.");
    }
    const logoRaw = formString(form, "logoUrl", 300) || DEFAULT_WEBSITE_BRANDING.logoUrl || "/holy-life-logo-hd.png";
    if (!isValidLogoUrl(logoRaw)) {
      return cmsRedirect(request, redirectPath, "error", "Logo URL must be a relative path (/) or HTTPS URL.");
    }

    const core = {
      name: formString(form, "name", 80),
      tagline: formString(form, "tagline", 120),
      supportEmail: formString(form, "supportEmail", 160),
      supportPhone: formString(form, "supportPhone", 80),
      address: formString(form, "address", 240),
      hours: formString(form, "hours", 120),
    };
    if (Object.values(core).some((item) => !item)) {
      return cmsRedirect(request, redirectPath, "error", "Complete every required brand setting.");
    }

    const value = {
      ...core,
      whatsappNumber: whatsappRaw,
      mapEmbedUrl: mapEmbedRaw,
      logoUrl: logoRaw,
    };
    await db.systemSetting.upsert({
      where: { key: "website.branding" },
      update: { value: value as Prisma.InputJsonValue },
      create: { key: "website.branding", value: value as Prisma.InputJsonValue },
    });
    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "SYSTEM",
      targetType: "WebsiteBranding",
      targetId: "website.branding",
      metadata: {
        name: core.name,
        supportEmail: core.supportEmail,
        hasWhatsApp: Boolean(whatsappRaw),
        hasCustomMap: Boolean(mapEmbedRaw),
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    for (const path of ["/", "/contact", "/about", "/about-dr-kawsar-ahmed", "/dashboard/support", "/admin/website/settings", "/super-admin/settings"]) {
      revalidatePath(path);
    }
    return cmsRedirect(request, redirectPath, "success", "Brand settings saved.");
  } catch (error) {
    console.error("Website settings update failed", error);
    return cmsRedirect(request, redirectPath, "error", "Brand settings could not be saved.");
  }
}
