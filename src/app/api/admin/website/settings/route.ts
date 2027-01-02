import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { revalidatePath } from "next/cache";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/runtime-cache";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, safeReturnTo, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { cmsRedirect, formString } from "@/lib/cms/api";
import { DEFAULT_WEBSITE_BRANDING, DEFAULT_WEBSITE_THEME } from "@/lib/cms/defaults";
import type {
  WebsiteThemeConfig,
  WebsiteThemePreset,
  WebsiteThemeRadius,
} from "@/lib/cms/types";
import { db } from "@/lib/db";
import { normalizeWhatsAppPhone } from "@/lib/messaging/whatsapp";

const ALLOWED_MAP_HOSTS = ["google.com", "maps.google.com", "openstreetmap.org"];
const DEFAULT_LOGO_URL = DEFAULT_WEBSITE_BRANDING.logoUrl || "/holy-life-logo-hd.png";
const DEFAULT_FAVICON_URL = DEFAULT_WEBSITE_BRANDING.faviconUrl || "/brand-mark.png";
const LOGO_MAX_BYTES = 2 * 1024 * 1024;
const FAVICON_MAX_BYTES = 1 * 1024 * 1024;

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

function isValidBrandAssetUrl(raw: string): boolean {
  if (raw.startsWith("/") && !raw.startsWith("//")) return true;
  try {
    return new URL(raw).protocol === "https:";
  } catch {
    return false;
  }
}

function detectBrandAssetMime(
  bytes: Uint8Array,
  allowIco: boolean,
): "image/png" | "image/jpeg" | "image/webp" | "image/x-icon" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, idx) => bytes[idx] === value)
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    return "image/webp";
  }
  if (
    allowIco &&
    bytes.length >= 4 &&
    bytes[0] === 0x00 &&
    bytes[1] === 0x00 &&
    bytes[2] === 0x01 &&
    bytes[3] === 0x00
  ) {
    return "image/x-icon";
  }
  return null;
}

function safeFileName(value: string, fallback: string): string {
  const clean = value.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "").slice(-120);
  return clean || fallback;
}

async function readBrandUploadFile(
  form: FormData,
  fieldName: string,
  options: { allowIco: boolean; maxBytes: number; keyPrefix: string },
): Promise<string | null> {
  const entry = form.get(fieldName);
  if (!entry || typeof entry === "string" || entry.size <= 0) return null;
  if (entry.size > options.maxBytes) {
    throw new Error(
      `${fieldName === "faviconFile" ? "Favicon" : "Logo"} must be ${Math.floor(options.maxBytes / (1024 * 1024))} MB or smaller.`,
    );
  }
  const bytes = new Uint8Array(await entry.arrayBuffer()) as Uint8Array<ArrayBuffer>;
  const detectedMime = detectBrandAssetMime(bytes, options.allowIco);
  if (!detectedMime) {
    throw new Error(
      options.allowIco
        ? "Favicon must be a valid PNG, JPG, WEBP, or ICO file."
        : "Logo must be a valid PNG, JPG, or WEBP file.",
    );
  }

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const existing = await db.storedMediaAsset.findFirst({
    where: { sha256, mimeType: detectedMime, isPublic: true },
    select: { key: true },
  });
  if (existing) {
    return `/api/media/${encodeURIComponent(existing.key)}`;
  }

  const key = `${options.keyPrefix}-${Date.now()}-${randomUUID().replace(/-/g, "").slice(0, 10)}`;
  await db.storedMediaAsset.create({
    data: {
      key,
      data: bytes,
      mimeType: detectedMime,
      fileName: safeFileName(entry.name, `${options.keyPrefix}.png`),
      fileSize: bytes.byteLength,
      sha256,
      isPublic: true,
    },
  });
  return `/api/media/${encodeURIComponent(key)}`;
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

    const resetLogo = String(form.get("resetLogo") ?? "") === "true";
    const resetFavicon = String(form.get("resetFavicon") ?? "") === "true";

    const uploadedLogoUrl = resetLogo
      ? null
      : await readBrandUploadFile(form, "logoFile", {
          allowIco: false,
          maxBytes: LOGO_MAX_BYTES,
          keyPrefix: "brand-logo",
        });
    const uploadedFaviconUrl = resetFavicon
      ? null
      : await readBrandUploadFile(form, "faviconFile", {
          allowIco: true,
          maxBytes: FAVICON_MAX_BYTES,
          keyPrefix: "brand-favicon",
        });

    const logoRaw = resetLogo
      ? DEFAULT_LOGO_URL
      : uploadedLogoUrl || formString(form, "logoUrl", 300) || DEFAULT_LOGO_URL;
    if (!isValidBrandAssetUrl(logoRaw)) {
      return cmsRedirect(request, redirectPath, "error", "Logo URL must be a relative path (/) or HTTPS URL.");
    }

    const faviconRaw = resetFavicon
      ? DEFAULT_FAVICON_URL
      : uploadedFaviconUrl || formString(form, "faviconUrl", 300) || DEFAULT_FAVICON_URL;
    if (!isValidBrandAssetUrl(faviconRaw)) {
      return cmsRedirect(request, redirectPath, "error", "Favicon URL must be a relative path (/) or HTTPS URL.");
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

    const existingSetting = await db.systemSetting.findUnique({
      where: { key: "website.branding" },
      select: { value: true },
    });
    const existingThemeRaw =
      existingSetting?.value &&
      typeof existingSetting.value === "object" &&
      !Array.isArray(existingSetting.value)
        ? (existingSetting.value as Record<string, unknown>).theme
        : undefined;
    const prevTheme =
      existingThemeRaw && typeof existingThemeRaw === "object" && !Array.isArray(existingThemeRaw)
        ? (existingThemeRaw as Partial<WebsiteThemeConfig>)
        : {};

    const validHexOr = (raw: string, fallback: string) =>
      /^#[0-9a-f]{6}$/i.test(raw) ? raw.toLowerCase() : fallback;
    const allowedPresets = new Set<WebsiteThemePreset>([
      "emerald",
      "ocean",
      "royal",
      "gold",
      "violet",
      "rose",
      "custom",
    ]);
    const allowedRadii = new Set<WebsiteThemeRadius>(["sharp", "rounded", "pill"]);

    const submittedPreset = formString(form, "themePreset", 32) as WebsiteThemePreset;
    const submittedRadius = formString(form, "themeRadius", 16) as WebsiteThemeRadius;
    const submittedMode = formString(form, "themeDefaultMode", 16);

    const theme: WebsiteThemeConfig = {
      preset: allowedPresets.has(submittedPreset)
        ? submittedPreset
        : prevTheme.preset && allowedPresets.has(prevTheme.preset)
          ? prevTheme.preset
          : DEFAULT_WEBSITE_THEME.preset,
      primaryColor: validHexOr(
        formString(form, "primaryColor", 16),
        prevTheme.primaryColor ?? DEFAULT_WEBSITE_THEME.primaryColor,
      ),
      primaryHoverColor: validHexOr(
        formString(form, "primaryHoverColor", 16),
        prevTheme.primaryHoverColor ?? DEFAULT_WEBSITE_THEME.primaryHoverColor,
      ),
      accentColor: validHexOr(
        formString(form, "accentColor", 16),
        prevTheme.accentColor ?? DEFAULT_WEBSITE_THEME.accentColor,
      ),
      backgroundColor: validHexOr(
        formString(form, "backgroundColor", 16),
        prevTheme.backgroundColor ?? DEFAULT_WEBSITE_THEME.backgroundColor,
      ),
      surfaceColor: validHexOr(
        formString(form, "surfaceColor", 16),
        prevTheme.surfaceColor ?? DEFAULT_WEBSITE_THEME.surfaceColor,
      ),
      radius: allowedRadii.has(submittedRadius)
        ? submittedRadius
        : prevTheme.radius && allowedRadii.has(prevTheme.radius)
          ? prevTheme.radius
          : DEFAULT_WEBSITE_THEME.radius,
      defaultMode:
        submittedMode === "dark" || submittedMode === "light"
          ? submittedMode
          : prevTheme.defaultMode === "dark"
            ? "dark"
            : "light",
    };

    const value = {
      ...core,
      whatsappNumber: whatsappRaw,
      mapEmbedUrl: mapEmbedRaw,
      logoUrl: logoRaw,
      faviconUrl: faviconRaw,
      theme,
    };
    await db.systemSetting.upsert({
      where: { key: "website.branding" },
      update: { value: value as Prisma.InputJsonValue },
      create: { key: "website.branding", value: value as Prisma.InputJsonValue },
    });
    invalidateCacheTags(CACHE_TAGS.cmsBranding);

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
        hasCustomLogo: logoRaw !== DEFAULT_LOGO_URL,
        hasCustomFavicon: faviconRaw !== DEFAULT_FAVICON_URL,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    revalidatePath("/", "layout");
    for (const path of ["/", "/contact", "/about", "/about-dr-kawsar-ahmed", "/dashboard/support", "/admin/website/settings", "/super-admin/settings", "/manifest.webmanifest"]) {
      revalidatePath(path);
    }
    return cmsRedirect(request, redirectPath, "success", "Brand settings saved.");
  } catch (error) {
    console.error("Website settings update failed", error);
    return cmsRedirect(
      request,
      redirectPath,
      "error",
      error instanceof Error ? error.message : "Brand settings could not be saved.",
    );
  }
}
