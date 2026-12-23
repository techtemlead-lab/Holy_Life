import { db } from "@/lib/db";
import {
  AUTO_SMS_SETTINGS_KEY,
  DEFAULT_AUTO_SMS_SETTINGS,
  normalizeAutoSmsSettings,
  type AutoSmsSettings,
} from "@/lib/messaging/auto-sms-catalog";
import { messagingConfig } from "@/lib/messaging/config";

export * from "@/lib/messaging/auto-sms-catalog";

function defaultServerAutoSmsSettings(): AutoSmsSettings {
  return {
    ...DEFAULT_AUTO_SMS_SETTINGS,
    appointmentReminderHours: messagingConfig.appointmentReminderHours,
    followUpReminderDays: messagingConfig.followUpReminderDays,
  };
}

export async function getAutoSmsSettings(): Promise<AutoSmsSettings> {
  try {
    const row = await db.systemSetting.findUnique({
      where: { key: AUTO_SMS_SETTINGS_KEY },
      select: { value: true },
    });
    if (!row?.value) return defaultServerAutoSmsSettings();
    return normalizeAutoSmsSettings(row.value);
  } catch {
    return defaultServerAutoSmsSettings();
  }
}

export async function saveAutoSmsSettings(
  input: Partial<AutoSmsSettings>,
): Promise<AutoSmsSettings> {
  const current = await getAutoSmsSettings();
  const merged = normalizeAutoSmsSettings({
    ...current,
    ...input,
    triggers: {
      ...current.triggers,
      ...(input.triggers ?? {}),
    },
    updatedAt: new Date().toISOString(),
  });

  await db.systemSetting.upsert({
    where: { key: AUTO_SMS_SETTINGS_KEY },
    update: { value: merged as unknown as object, isSecret: false },
    create: { key: AUTO_SMS_SETTINGS_KEY, value: merged as unknown as object, isSecret: false },
  });

  return merged;
}
