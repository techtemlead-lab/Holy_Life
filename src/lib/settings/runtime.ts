import { CACHE_TAGS, cachedQuery, invalidateCacheTags } from "@/lib/cache/runtime-cache";
import { db } from "@/lib/db";

export const APPLICATION_SETTINGS_KEY = "application.runtime-settings.v1";

export type AnnouncementBannerTone = "info" | "warning" | "success";

export type ApplicationRuntimeSettings = {
  memberRegistrationEnabled: boolean;
  supportTicketsEnabled: boolean;
  wellnessSelfEnrollmentEnabled: boolean;
  maxOpenSupportTicketsPerMember: number;
  publicAppointmentsEnabled: boolean;
  storeCheckoutEnabled: boolean;
  courseEnrollmentEnabled: boolean;
  announcementBannerEnabled: boolean;
  announcementBannerText: string;
  announcementBannerTone: AnnouncementBannerTone;
  announcementBannerCtaLabel: string;
  announcementBannerCtaHref: string;
};

export const DEFAULT_APPLICATION_SETTINGS: ApplicationRuntimeSettings = {
  memberRegistrationEnabled: true,
  supportTicketsEnabled: true,
  wellnessSelfEnrollmentEnabled: true,
  maxOpenSupportTicketsPerMember: 5,
  publicAppointmentsEnabled: true,
  storeCheckoutEnabled: true,
  courseEnrollmentEnabled: true,
  announcementBannerEnabled: false,
  announcementBannerText: "",
  announcementBannerTone: "info",
  announcementBannerCtaLabel: "",
  announcementBannerCtaHref: "",
};

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function boundedInteger(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
    ? value
    : fallback;
}

function boundedText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

export function sanitizeBannerTone(value: unknown): AnnouncementBannerTone {
  return value === "warning" || value === "success" || value === "info" ? value : "info";
}

export function sanitizeBannerHref(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim().slice(0, 200);
  if (!trimmed) return "";
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "";
  return trimmed;
}

export async function applicationRuntimeSettings(): Promise<ApplicationRuntimeSettings> {
  return cachedQuery(
    "settings:runtime",
    { ttlMs: 60_000, tags: [CACHE_TAGS.runtimeSettings] },
    async () => {
      try {
        const record = await db.systemSetting.findUnique({
          where: { key: APPLICATION_SETTINGS_KEY },
          select: { value: true },
        });
        const value = record?.value;
        if (!value || typeof value !== "object" || Array.isArray(value)) {
          return DEFAULT_APPLICATION_SETTINGS;
        }
        const data = value as Record<string, unknown>;
        return {
          memberRegistrationEnabled: bool(data.memberRegistrationEnabled, true),
          supportTicketsEnabled: bool(data.supportTicketsEnabled, true),
          wellnessSelfEnrollmentEnabled: bool(data.wellnessSelfEnrollmentEnabled, true),
          maxOpenSupportTicketsPerMember: boundedInteger(data.maxOpenSupportTicketsPerMember, 5, 1, 50),
          publicAppointmentsEnabled: bool(data.publicAppointmentsEnabled, true),
          storeCheckoutEnabled: bool(data.storeCheckoutEnabled, true),
          courseEnrollmentEnabled: bool(data.courseEnrollmentEnabled, true),
          announcementBannerEnabled: bool(data.announcementBannerEnabled, false),
          announcementBannerText: boundedText(data.announcementBannerText, 240),
          announcementBannerTone: sanitizeBannerTone(data.announcementBannerTone),
          announcementBannerCtaLabel: boundedText(data.announcementBannerCtaLabel, 40),
          announcementBannerCtaHref: sanitizeBannerHref(data.announcementBannerCtaHref),
        };
      } catch {
        return DEFAULT_APPLICATION_SETTINGS;
      }
    },
  );
}

export async function saveApplicationRuntimeSettings(
  settings: ApplicationRuntimeSettings,
): Promise<void> {
  await db.systemSetting.upsert({
    where: { key: APPLICATION_SETTINGS_KEY },
    update: { value: settings },
    create: { key: APPLICATION_SETTINGS_KEY, value: settings },
  });
  invalidateCacheTags(CACHE_TAGS.runtimeSettings);
}
