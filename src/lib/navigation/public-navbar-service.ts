import { CACHE_TAGS, cachedQuery, invalidateCacheTags } from "@/lib/cache/runtime-cache";
import { db } from "@/lib/db";
import {
  PUBLIC_NAVBAR_SETTING_KEY,
  parsePublicNavbarSetting,
  validatePublicNavbarItems,
  type PublicNavbarConfig,
} from "@/lib/navigation/public-navbar";

export async function getCustomPublicNavbar(): Promise<PublicNavbarConfig | null> {
  return cachedQuery(
    "cms:navigation:public-header",
    { ttlMs: 120_000, tags: [CACHE_TAGS.cmsNavigation] },
    async () => {
      try {
        const record = await db.systemSetting.findUnique({
          where: { key: PUBLIC_NAVBAR_SETTING_KEY },
          select: { value: true },
        });
        return parsePublicNavbarSetting(record?.value);
      } catch (error) {
        console.error("Custom public navbar query failed", error);
        return null;
      }
    },
  );
}

export async function saveCustomPublicNavbar(items: unknown): Promise<PublicNavbarConfig> {
  const validated = validatePublicNavbarItems(items);
  const config: PublicNavbarConfig = {
    version: 1,
    items: validated,
    updatedAt: new Date().toISOString(),
  };

  await db.systemSetting.upsert({
    where: { key: PUBLIC_NAVBAR_SETTING_KEY },
    update: { value: config },
    create: { key: PUBLIC_NAVBAR_SETTING_KEY, value: config },
  });

  invalidateCacheTags(CACHE_TAGS.cmsNavigation, CACHE_TAGS.navigationVisibility);
  return config;
}

export async function resetCustomPublicNavbar(): Promise<void> {
  await db.systemSetting.deleteMany({
    where: { key: PUBLIC_NAVBAR_SETTING_KEY },
  });
  invalidateCacheTags(CACHE_TAGS.cmsNavigation, CACHE_TAGS.navigationVisibility);
}
