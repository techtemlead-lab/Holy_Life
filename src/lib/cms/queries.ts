import { CACHE_TAGS, cachedQuery } from "@/lib/cache/runtime-cache";
import { db } from "@/lib/db";
import { DEFAULT_WEBSITE_BRANDING, DEFAULT_WEBSITE_THEME, defaultPublicPage } from "@/lib/cms/defaults";
import type {
  PublicWebsitePage,
  WebsiteBranding,
  WebsiteThemeConfig,
  WebsiteThemePreset,
  WebsiteThemeRadius,
} from "@/lib/cms/types";
import {
  suggestedBanglaLabelForHref,
  type PublicNavbarMenuItem,
} from "@/lib/navigation/public-navbar";
import { getCustomPublicNavbar } from "@/lib/navigation/public-navbar-service";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
const VALID_THEME_PRESETS = new Set<WebsiteThemePreset>([
  "emerald",
  "ocean",
  "royal",
  "gold",
  "violet",
  "rose",
  "custom",
]);
const VALID_THEME_RADII = new Set<WebsiteThemeRadius>(["sharp", "rounded", "pill"]);

function safeHex(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

function readTheme(value: unknown): WebsiteThemeConfig {
  if (!isRecord(value)) return DEFAULT_WEBSITE_THEME;
  const preset =
    typeof value.preset === "string" && VALID_THEME_PRESETS.has(value.preset as WebsiteThemePreset)
      ? (value.preset as WebsiteThemePreset)
      : DEFAULT_WEBSITE_THEME.preset;
  const radius =
    typeof value.radius === "string" && VALID_THEME_RADII.has(value.radius as WebsiteThemeRadius)
      ? (value.radius as WebsiteThemeRadius)
      : DEFAULT_WEBSITE_THEME.radius;
  const defaultMode = value.defaultMode === "dark" ? "dark" : "light";
  return {
    preset,
    primaryColor: safeHex(value.primaryColor, DEFAULT_WEBSITE_THEME.primaryColor),
    primaryHoverColor: safeHex(value.primaryHoverColor, DEFAULT_WEBSITE_THEME.primaryHoverColor),
    accentColor: safeHex(value.accentColor, DEFAULT_WEBSITE_THEME.accentColor),
    backgroundColor: safeHex(value.backgroundColor, DEFAULT_WEBSITE_THEME.backgroundColor),
    surfaceColor: safeHex(value.surfaceColor, DEFAULT_WEBSITE_THEME.surfaceColor),
    radius,
    defaultMode,
  };
}

function readBranding(value: unknown): WebsiteBranding {
  if (!isRecord(value)) return DEFAULT_WEBSITE_BRANDING;
  return {
    name: typeof value.name === "string" ? value.name : DEFAULT_WEBSITE_BRANDING.name,
    tagline: typeof value.tagline === "string" ? value.tagline : DEFAULT_WEBSITE_BRANDING.tagline,
    supportEmail: typeof value.supportEmail === "string" ? value.supportEmail : DEFAULT_WEBSITE_BRANDING.supportEmail,
    supportPhone: typeof value.supportPhone === "string" ? value.supportPhone : DEFAULT_WEBSITE_BRANDING.supportPhone,
    address: typeof value.address === "string" ? value.address : DEFAULT_WEBSITE_BRANDING.address,
    hours: typeof value.hours === "string" ? value.hours : DEFAULT_WEBSITE_BRANDING.hours,
    whatsappNumber: typeof value.whatsappNumber === "string" ? value.whatsappNumber : DEFAULT_WEBSITE_BRANDING.whatsappNumber,
    mapEmbedUrl: typeof value.mapEmbedUrl === "string" ? value.mapEmbedUrl : DEFAULT_WEBSITE_BRANDING.mapEmbedUrl,
    logoUrl: typeof value.logoUrl === "string" && value.logoUrl.trim() ? value.logoUrl : DEFAULT_WEBSITE_BRANDING.logoUrl,
    faviconUrl: typeof value.faviconUrl === "string" && value.faviconUrl.trim() ? value.faviconUrl : DEFAULT_WEBSITE_BRANDING.faviconUrl,
    theme: readTheme(value.theme),
  };
}

export async function getWebsiteBranding(): Promise<WebsiteBranding> {
  return cachedQuery(
    "cms:branding",
    { ttlMs: 120_000, tags: [CACHE_TAGS.cmsBranding] },
    async () => {
      try {
        const setting = await db.systemSetting.findUnique({ where: { key: "website.branding" }, select: { value: true } });
        return readBranding(setting?.value);
      } catch (error) {
        console.error("Website branding query failed", error);
        return DEFAULT_WEBSITE_BRANDING;
      }
    },
  );
}

export async function getPublishedWebsitePage(slug: string): Promise<PublicWebsitePage | null> {
  return cachedQuery(
    `cms:page:${slug}`,
    { ttlMs: 60_000, tags: [CACHE_TAGS.cmsPages] },
    async () => {
      try {
        const page = await db.websitePage.findUnique({
          where: { slug },
          include: { sections: { where: { isEnabled: true }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] } },
        });
        if (!page) return defaultPublicPage(slug);
        if (page.status !== "PUBLISHED") return null;
        return {
          id: page.id,
          slug: page.slug,
          title: page.title,
          navigationLabel: page.navigationLabel,
          excerpt: page.excerpt,
          seoTitle: page.seoTitle,
          seoDescription: page.seoDescription,
          canonicalPath: page.canonicalPath,
          sections: page.sections.map((section) => ({
            id: section.id,
            key: section.key,
            type: section.type,
            title: section.title,
            position: section.position,
            isEnabled: section.isEnabled,
            content: isRecord(section.content) ? section.content : {},
          })),
        };
      } catch (error) {
        console.error(`Website page query failed for ${slug}`, error);
        return defaultPublicPage(slug);
      }
    },
  );
}

export type PublicNavigationLink = {
  id?: string;
  href: string;
  label: string;
  labelBn?: string;
  openInNewTab?: boolean;
};

const DEFAULT_PUBLIC_NAVIGATION: {
  header: PublicNavigationLink[];
  footer: PublicNavigationLink[];
} = {
  header: [
    { href: "/", label: "Home" },
    { href: "/about", label: "About" },
    { href: "/services", label: "Our Services" },
    { href: "/our-expertise", label: "Our Expertise" },
    { href: "/appointment", label: "Appointment" },
    { href: "/courses", label: "Courses" },
    { href: "/shop", label: "Shop" },
    { href: "/blog", label: "Blog" },
  ],
  footer: [
    { href: "/about", label: "About" },
    { href: "/our-expertise", label: "Our Expertise" },
    { href: "/appointment", label: "Appointment" },
    { href: "/services", label: "Services" },
    { href: "/programs", label: "Programs" },
    { href: "/packages", label: "Packages" },
    { href: "/courses", label: "Courses" },
    { href: "/shop", label: "Shop" },
    { href: "/blog", label: "Blog" },
    { href: "/contact", label: "Contact" },
    { href: "/privacy", label: "Privacy" },
    { href: "/terms", label: "Terms" },
  ],
};

function toEditorHeaderItems(items: PublicNavigationLink[]): PublicNavbarMenuItem[] {
  return items.map((item, index) => {
    const slug = item.href === "/"
      ? "home"
      : item.href
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "") || `item-${index + 1}`;
    const bn = item.labelBn ?? suggestedBanglaLabelForHref(item.href);
    return {
      id: item.id ?? slug,
      label: item.label,
      ...(bn ? { labelBn: bn } : {}),
      href: item.href,
      isVisible: true,
      openInNewTab: Boolean(item.openInNewTab || item.href.startsWith("https://")),
    };
  });
}

async function loadCmsPublicNavigation(): Promise<{
  header: PublicNavigationLink[];
  footer: PublicNavigationLink[];
}> {
  try {
    const pages = await db.websitePage.findMany({
      where: { status: "PUBLISHED", OR: [{ showInHeader: true }, { showInFooter: true }] },
      orderBy: [{ headerOrder: "asc" }, { footerOrder: "asc" }, { title: "asc" }],
      select: { slug: true, title: true, navigationLabel: true, showInHeader: true, showInFooter: true, headerOrder: true, footerOrder: true },
    });
    if (pages.length === 0) throw new Error("No published CMS navigation records are available.");
    const href = (slug: string) => (slug === "home" ? "/" : `/${slug}`);
    const header = pages
      .filter((page) => page.showInHeader)
      .sort((a, b) => a.headerOrder - b.headerOrder)
      .map((page) => ({ href: href(page.slug), label: page.navigationLabel ?? page.title }));
    if (header.length > 1 && !header.some((item) => item.href === "/services")) {
      const aboutIndex = header.findIndex((item) => item.href === "/about");
      const insertAt = aboutIndex >= 0 ? aboutIndex + 1 : Math.min(1, header.length);
      header.splice(insertAt, 0, { href: "/services", label: "Our Services" });
    }
    const footer = pages
      .filter((page) => page.showInFooter)
      .sort((a, b) => a.footerOrder - b.footerOrder)
      .map((page) => ({ href: href(page.slug), label: page.navigationLabel ?? page.title }));
    return {
      header: header.length > 1 ? header : DEFAULT_PUBLIC_NAVIGATION.header,
      footer: footer.length > 0 ? footer : DEFAULT_PUBLIC_NAVIGATION.footer,
    };
  } catch (error) {
    console.error("Website navigation query failed", error);
    return DEFAULT_PUBLIC_NAVIGATION;
  }
}

export async function getDefaultPublicHeaderItems(): Promise<PublicNavbarMenuItem[]> {
  const cmsNav = await loadCmsPublicNavigation();
  return toEditorHeaderItems(cmsNav.header);
}

export async function getWebsiteNavigation(): Promise<{
  header: PublicNavigationLink[];
  footer: PublicNavigationLink[];
}> {
  return cachedQuery(
    "cms:navigation",
    { ttlMs: 120_000, tags: [CACHE_TAGS.cmsNavigation] },
    async () => {
      const [cmsNav, customHeader] = await Promise.all([
        loadCmsPublicNavigation(),
        getCustomPublicNavbar(),
      ]);

      const visibleCustomHeader: PublicNavigationLink[] = customHeader
        ? customHeader.items
            .filter((item) => item.isVisible)
            .map((item) => ({
              id: item.id,
              href: item.href,
              label: item.label,
              ...(item.labelBn ? { labelBn: item.labelBn } : {}),
              ...(item.openInNewTab ? { openInNewTab: true } : {}),
            }))
        : [];

      return {
        header: visibleCustomHeader.length > 0 ? visibleCustomHeader : cmsNav.header,
        footer: cmsNav.footer,
      };
    },
  );
}
