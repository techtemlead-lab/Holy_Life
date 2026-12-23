import { revalidatePath } from "next/cache";
import { CACHE_TAGS, cachedQuery, invalidateCacheTags } from "@/lib/cache/runtime-cache";
import {
  DEFAULT_SITE_CONTENT,
  mergeSiteContent,
  SITE_CONTENT_SECTION_KEYS,
  type SiteContentConfig,
  type SiteContentSectionKey,
} from "@/lib/cms/site-content";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

export const SITE_CONTENT_SETTING_KEY = "website.content";

function isSectionKey(value: unknown): value is SiteContentSectionKey {
  return (
    typeof value === "string" &&
    (SITE_CONTENT_SECTION_KEYS as readonly string[]).includes(value)
  );
}

export async function getWebsiteContent(): Promise<SiteContentConfig> {
  return cachedQuery(
    "cms:site-content",
    { ttlMs: 60_000, tags: [CACHE_TAGS.cmsPages, CACHE_TAGS.cmsBranding] },
    async () => {
      try {
        const setting = await db.systemSetting.findUnique({
          where: { key: SITE_CONTENT_SETTING_KEY },
          select: { value: true },
        });
        return mergeSiteContent(setting?.value);
      } catch (error) {
        console.error("Website content query failed", error);
        return DEFAULT_SITE_CONTENT;
      }
    },
  );
}

function invalidateSiteContentCaches(): void {
  invalidateCacheTags(CACHE_TAGS.cmsPages, CACHE_TAGS.cmsBranding);
  try {
    revalidatePath("/", "layout");
  } catch {
    // Ignored outside Next.js request context (e.g., standalone scripts/tests)
  }
}

export async function saveWebsiteContent(input: {
  section?: string;
  data: unknown;
}): Promise<SiteContentConfig> {
  const existing = await db.systemSetting.findUnique({
    where: { key: SITE_CONTENT_SETTING_KEY },
    select: { value: true },
  });
  const current = mergeSiteContent(existing?.value);

  const nextRaw = isSectionKey(input.section)
    ? { ...current, [input.section]: input.data }
    : input.data;

  const merged = mergeSiteContent(nextRaw);

  await db.systemSetting.upsert({
    where: { key: SITE_CONTENT_SETTING_KEY },
    update: { value: merged as unknown as Prisma.InputJsonValue },
    create: {
      key: SITE_CONTENT_SETTING_KEY,
      value: merged as unknown as Prisma.InputJsonValue,
    },
  });

  invalidateSiteContentCaches();
  return merged;
}

export async function resetWebsiteContent(section?: string): Promise<SiteContentConfig> {
  if (!section || section === "all") {
    await db.systemSetting.upsert({
      where: { key: SITE_CONTENT_SETTING_KEY },
      update: { value: DEFAULT_SITE_CONTENT as unknown as Prisma.InputJsonValue },
      create: {
        key: SITE_CONTENT_SETTING_KEY,
        value: DEFAULT_SITE_CONTENT as unknown as Prisma.InputJsonValue,
      },
    });
    invalidateSiteContentCaches();
    return DEFAULT_SITE_CONTENT;
  }

  if (!isSectionKey(section)) {
    throw new Error("Unsupported content section.");
  }

  const existing = await db.systemSetting.findUnique({
    where: { key: SITE_CONTENT_SETTING_KEY },
    select: { value: true },
  });
  const current = mergeSiteContent(existing?.value);
  const merged = mergeSiteContent({
    ...current,
    [section]: DEFAULT_SITE_CONTENT[section],
  });

  await db.systemSetting.upsert({
    where: { key: SITE_CONTENT_SETTING_KEY },
    update: { value: merged as unknown as Prisma.InputJsonValue },
    create: {
      key: SITE_CONTENT_SETTING_KEY,
      value: merged as unknown as Prisma.InputJsonValue,
    },
  });

  invalidateSiteContentCaches();
  return merged;
}
