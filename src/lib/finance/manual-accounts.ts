import { CACHE_TAGS, cachedQuery, invalidateCacheTags } from "@/lib/cache/runtime-cache";
import { db } from "@/lib/db";
import {
  DEFAULT_MANUAL_PAYMENT_ACCOUNTS,
  MANUAL_PAYMENT_ACCOUNTS_KEY,
  sanitizeManualPaymentAccounts,
  type ManualPaymentAccountConfig,
} from "@/lib/finance/manual-accounts-config";

export {
  DEFAULT_MANUAL_PAYMENT_ACCOUNTS,
  MANUAL_PAYMENT_ACCOUNTS_KEY,
  sanitizeManualPaymentAccounts,
  type ManualPaymentAccountConfig,
};

export async function getManualPaymentAccounts(): Promise<ManualPaymentAccountConfig> {
  return cachedQuery(
    "settings:manual-payment-accounts",
    { ttlMs: 60_000, tags: [CACHE_TAGS.runtimeSettings] },
    async () => {
      try {
        const record = await db.systemSetting.findUnique({
          where: { key: MANUAL_PAYMENT_ACCOUNTS_KEY },
          select: { value: true },
        });
        return sanitizeManualPaymentAccounts(record?.value);
      } catch {
        return { ...DEFAULT_MANUAL_PAYMENT_ACCOUNTS };
      }
    },
  );
}

export async function saveManualPaymentAccounts(
  input: ManualPaymentAccountConfig,
): Promise<ManualPaymentAccountConfig> {
  const sanitized = sanitizeManualPaymentAccounts(input);
  await db.systemSetting.upsert({
    where: { key: MANUAL_PAYMENT_ACCOUNTS_KEY },
    update: { value: sanitized },
    create: { key: MANUAL_PAYMENT_ACCOUNTS_KEY, value: sanitized },
  });
  invalidateCacheTags(CACHE_TAGS.runtimeSettings);
  return sanitized;
}
