import type { NavigationItem } from "@/config/navigation";
import { CACHE_TAGS, cachedQuery, invalidateCacheTags } from "@/lib/cache/runtime-cache";
import { db } from "@/lib/db";

export type ConfigurableNavigationSurface = "PUBLIC_SITE" | "USER_DASHBOARD" | "ADMIN_PANEL";

type NavigationVisibilityValue = {
  version: 1;
  PUBLIC_SITE?: string[];
  USER_DASHBOARD?: string[];
  ADMIN_PANEL?: string[];
};

export const NAVIGATION_VISIBILITY_SETTING_KEY = "navigation.visibility.v1";
const PROTECTED_HREFS = new Set(["/", "/dashboard", "/admin"]);

function safeHref(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && value.length <= 240;
}

function normalizeHiddenList(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter(safeHref))].sort() : [];
}

export async function navigationVisibility(): Promise<NavigationVisibilityValue> {
  return cachedQuery(
    "navigation:visibility",
    { ttlMs: 120_000, tags: [CACHE_TAGS.navigationVisibility] },
    async () => {
      const record = await db.systemSetting.findUnique({ where: { key: NAVIGATION_VISIBILITY_SETTING_KEY }, select: { value: true } });
      const value = record?.value;
      if (!value || typeof value !== "object" || Array.isArray(value)) return { version: 1 };
      const data = value as Record<string, unknown>;
      return {
        version: 1,
        PUBLIC_SITE: normalizeHiddenList(data.PUBLIC_SITE),
        USER_DASHBOARD: normalizeHiddenList(data.USER_DASHBOARD),
        ADMIN_PANEL: normalizeHiddenList(data.ADMIN_PANEL),
      };
    },
  );
}

export async function hiddenNavigationHrefs(surface: ConfigurableNavigationSurface): Promise<Set<string>> {
  const config = await navigationVisibility();
  return new Set(config[surface] ?? []);
}

export function applyNavigationVisibility(items: readonly NavigationItem[], hidden: ReadonlySet<string>): NavigationItem[] {
  const output: NavigationItem[] = [];
  for (const item of items) {
    const children = item.children ? applyNavigationVisibility(item.children, hidden) : undefined;
    const selfHidden = Boolean(item.href && hidden.has(item.href));
    if (selfHidden) {
      if (children?.length) {
        const { href: _omittedHref, ...rest } = item;
        void _omittedHref;
        output.push({ ...rest, children });
      }
      continue;
    }
    if (!item.href && item.children?.length && !children?.length) continue;
    output.push({ ...item, ...(children ? { children } : {}) });
  }
  return output;
}

export async function configuredNavigation(surface: Exclude<ConfigurableNavigationSurface, "PUBLIC_SITE">, items: readonly NavigationItem[]): Promise<NavigationItem[]> {
  return applyNavigationVisibility(items, await hiddenNavigationHrefs(surface));
}

export function flattenNavigation(items: readonly NavigationItem[], depth = 0): Array<{ id: string; label: string; href: string; depth: number }> {
  const output: Array<{ id: string; label: string; href: string; depth: number }> = [];
  for (const item of items) {
    if (item.href) output.push({ id: item.id, label: item.label, href: item.href, depth });
    if (item.children) output.push(...flattenNavigation(item.children, depth + 1));
  }
  return output;
}

export async function setNavigationVisibility(surface: ConfigurableNavigationSurface, href: string, visible: boolean): Promise<void> {
  if (!safeHref(href)) throw new Error("Navigation href is invalid.");
  if (PROTECTED_HREFS.has(href) && !visible) throw new Error("The primary surface entry cannot be hidden.");
  const config = await navigationVisibility();
  const hidden = new Set(config[surface] ?? []);
  if (visible) hidden.delete(href); else hidden.add(href);
  await db.systemSetting.upsert({
    where: { key: NAVIGATION_VISIBILITY_SETTING_KEY },
    update: { value: { ...config, version: 1, [surface]: [...hidden].sort() } },
    create: { key: NAVIGATION_VISIBILITY_SETTING_KEY, value: { ...config, version: 1, [surface]: [...hidden].sort() } },
  });
  invalidateCacheTags(CACHE_TAGS.navigationVisibility);
}

export async function setManyNavigationVisibility(
  changes: Array<{ surface: ConfigurableNavigationSurface; href: string; visible: boolean }>,
): Promise<void> {
  const config = await navigationVisibility();
  const hiddenBySurface: Record<ConfigurableNavigationSurface, Set<string>> = {
    PUBLIC_SITE: new Set(config.PUBLIC_SITE ?? []),
    USER_DASHBOARD: new Set(config.USER_DASHBOARD ?? []),
    ADMIN_PANEL: new Set(config.ADMIN_PANEL ?? []),
  };
  for (const change of changes) {
    if (!safeHref(change.href)) throw new Error("Navigation href is invalid.");
    if (PROTECTED_HREFS.has(change.href) && !change.visible) continue;
    if (change.visible) hiddenBySurface[change.surface].delete(change.href);
    else hiddenBySurface[change.surface].add(change.href);
  }
  await db.systemSetting.upsert({
    where: { key: NAVIGATION_VISIBILITY_SETTING_KEY },
    update: {
      value: {
        version: 1,
        PUBLIC_SITE: [...hiddenBySurface.PUBLIC_SITE].sort(),
        USER_DASHBOARD: [...hiddenBySurface.USER_DASHBOARD].sort(),
        ADMIN_PANEL: [...hiddenBySurface.ADMIN_PANEL].sort(),
      },
    },
    create: {
      key: NAVIGATION_VISIBILITY_SETTING_KEY,
      value: {
        version: 1,
        PUBLIC_SITE: [...hiddenBySurface.PUBLIC_SITE].sort(),
        USER_DASHBOARD: [...hiddenBySurface.USER_DASHBOARD].sort(),
        ADMIN_PANEL: [...hiddenBySurface.ADMIN_PANEL].sort(),
      },
    },
  });
  invalidateCacheTags(CACHE_TAGS.navigationVisibility);
}

export async function clearNavigationVisibility(
  surface: ConfigurableNavigationSurface,
): Promise<number> {
  const config = await navigationVisibility();
  const previousCount = (config[surface] ?? []).length;
  await db.systemSetting.upsert({
    where: { key: NAVIGATION_VISIBILITY_SETTING_KEY },
    update: { value: { ...config, version: 1, [surface]: [] } },
    create: { key: NAVIGATION_VISIBILITY_SETTING_KEY, value: { ...config, version: 1, [surface]: [] } },
  });
  invalidateCacheTags(CACHE_TAGS.navigationVisibility);
  return previousCount;
}
