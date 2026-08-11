import { db } from "@/lib/db";

export const APPLICATION_SETTINGS_KEY = "application.runtime-settings.v1";

export type ApplicationRuntimeSettings = {
  memberRegistrationEnabled: boolean;
  supportTicketsEnabled: boolean;
  wellnessSelfEnrollmentEnabled: boolean;
  maxOpenSupportTicketsPerMember: number;
};

export const DEFAULT_APPLICATION_SETTINGS: ApplicationRuntimeSettings = {
  memberRegistrationEnabled: true,
  supportTicketsEnabled: true,
  wellnessSelfEnrollmentEnabled: true,
  maxOpenSupportTicketsPerMember: 5,
};

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function boundedInteger(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

export async function applicationRuntimeSettings(): Promise<ApplicationRuntimeSettings> {
  const record = await db.systemSetting.findUnique({ where: { key: APPLICATION_SETTINGS_KEY }, select: { value: true } });
  const value = record?.value;
  if (!value || typeof value !== "object" || Array.isArray(value)) return DEFAULT_APPLICATION_SETTINGS;
  const data = value as Record<string, unknown>;
  return {
    memberRegistrationEnabled: bool(data.memberRegistrationEnabled, true),
    supportTicketsEnabled: bool(data.supportTicketsEnabled, true),
    wellnessSelfEnrollmentEnabled: bool(data.wellnessSelfEnrollmentEnabled, true),
    maxOpenSupportTicketsPerMember: boundedInteger(data.maxOpenSupportTicketsPerMember, 5, 1, 50),
  };
}

export async function saveApplicationRuntimeSettings(settings: ApplicationRuntimeSettings): Promise<void> {
  await db.systemSetting.upsert({
    where: { key: APPLICATION_SETTINGS_KEY },
    update: { value: settings },
    create: { key: APPLICATION_SETTINGS_KEY, value: settings },
  });
}
